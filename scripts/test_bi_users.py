"""Authentication integration checks with an isolated user store and fake credentials."""
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest

import requests

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from src.app.secure_bi_server import SecureBIHandler, ThreadingHTTPServer, hash_password


class UserAccessTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="meta-bi-users-test-")
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), SecureBIHandler)
        self.server.auth_username = "test-admin"
        self.server.auth_password_hash = hash_password("synthetic-admin-password")
        self.server.session_secret = ("unit-" + "test")
        self.server.session_hours = 1
        self.server.user_store_path = Path(self.temporary.name) / "users.json"
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.base = f"http://127.0.0.1:{self.server.server_port}"
        self.admin = requests.Session()
        self.addCleanup(self.admin.close)
        self.assertEqual(self.login(self.admin, "test-admin", "synthetic-admin-password").status_code, 200)

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        self.temporary.cleanup()

    def login(self, session, username, password):
        return session.post(self.base + "/api/auth/login", json={"username": username, "password": password}, timeout=3)

    def create(self, **extra):
        return self.admin.post(self.base + "/api/admin/users", json={"username": "traffic.user", "password": "synthetic-user-password", "role": "manager", **extra}, timeout=3)

    def test_create_login_and_no_hash_in_api(self):
        self.assertEqual(self.create().status_code, 200)
        with requests.Session() as user:
            self.assertEqual(self.login(user, "traffic.user", "synthetic-user-password").status_code, 200)
            payload = user.get(self.base + "/api/auth/me", timeout=3).json()
            self.assertEqual(payload["user"]["role"], "manager")
            self.assertEqual(user.get(self.base + "/api/admin/users", timeout=3).status_code, 403)
            self.assertEqual(user.get(self.base + "/web/admin.html", timeout=3).status_code, 403)
        result = self.admin.get(self.base + "/api/admin/users", timeout=3)
        for public_user in result.json()["users"]:
            self.assertNotIn("password_hash", public_user)
            self.assertNotIn("version", public_user)
        stored = self.server.user_store_path.read_text()
        self.assertNotIn("synthetic-user-password", stored)
        self.assertTrue(json.loads(stored)["traffic.user"]["password_hash"].startswith("pbkdf2_sha256$"))

    def test_reset_and_disable_revoke_existing_sessions(self):
        self.create()
        with requests.Session() as user:
            self.login(user, "traffic.user", "synthetic-user-password")
            result = self.admin.post(self.base + "/api/admin/users", json={"action": "reset", "username": "traffic.user", "password": "synthetic-new-password"}, timeout=3)
            self.assertEqual(result.status_code, 200)
            self.assertEqual(user.get(self.base + "/api/auth/me", timeout=3).status_code, 401)
            self.assertEqual(self.login(user, "traffic.user", "synthetic-user-password").status_code, 401)
            self.assertEqual(self.login(user, "traffic.user", "synthetic-new-password").status_code, 200)
            self.admin.post(self.base + "/api/admin/users", json={"action": "toggle", "username": "traffic.user"}, timeout=3)
            self.assertEqual(user.get(self.base + "/api/auth/me", timeout=3).status_code, 401)
            self.assertEqual(self.login(user, "traffic.user", "synthetic-new-password").status_code, 401)

    def test_validation_and_administrator_preserved(self):
        self.assertEqual(self.create(username="<script>").status_code, 400)
        self.assertEqual(self.create(password="short").status_code, 400)
        self.assertEqual(self.create(role="admin").status_code, 400)
        self.assertEqual(self.create(role=[]).status_code, 400)
        self.assertEqual(self.create(username="test-admin").status_code, 400)
        self.assertEqual(self.create().status_code, 200)
        self.assertEqual(self.create().status_code, 400)
        self.assertEqual(requests.post(self.base + "/api/admin/users", json={}, timeout=3).status_code, 403)
        self.assertEqual(self.admin.post(self.base + "/api/admin/users", data="{}", timeout=3).status_code, 415)

    def test_password_change_needs_current_password(self):
        self.create()
        with requests.Session() as user:
            self.login(user, "traffic.user", "synthetic-user-password")
            url = self.base + "/api/auth/password"
            self.assertEqual(user.post(url, json={"currentPassword": "wrong", "password": "synthetic-new-password"}, timeout=3).status_code, 400)
            self.assertEqual(user.post(url, json={"currentPassword": "synthetic-user-password", "password": "synthetic-new-password"}, timeout=3).status_code, 200)
            self.assertEqual(user.get(self.base + "/api/auth/me", timeout=3).status_code, 401)
            self.assertEqual(self.login(user, "traffic.user", "synthetic-new-password").status_code, 200)


if __name__ == "__main__":
    unittest.main()
