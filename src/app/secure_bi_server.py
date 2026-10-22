from __future__ import annotations

import argparse
import base64
import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import threading
import time
import requests
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

from src.utils.common import ROOT_DIR, load_env
from src.utils.account_names import ACCOUNT_POLICY

WEB_DIR = ROOT_DIR / "web"
EXPORTS_DIR = ROOT_DIR / "data" / "gold" / "exports"
SESSION_COOKIE = "bi_session"
DEFAULT_TABS = ["overview", "campaigns", "adsets", "ads", "audiences", "conversions", "reports", "alerts", "settings"]
PUBLIC_WEB_FILES = {"login.html", "auth.js"}
ALLOWED_WEB_SUFFIXES = {".html", ".css", ".js", ".ico"}
ALLOWED_EXPORT_SUFFIXES = {".csv", ".json"}
ALLOWED_IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
USER_STORE_LOCK = threading.RLock()


def _read_users(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def _save_users(path: Path, users: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(users, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(path)


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def _b64url_decode(value: str) -> bytes:
    padding = "=" * (-len(value) % 4)
    return base64.urlsafe_b64decode((value + padding).encode("ascii"))


def hash_password(password: str, *, iterations: int = 260_000) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return f"pbkdf2_sha256${iterations}${_b64url(salt)}${_b64url(digest)}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
      scheme, iterations_raw, salt_raw, digest_raw = stored_hash.split("$", 3)
      if scheme != "pbkdf2_sha256":
          return False
      iterations = int(iterations_raw)
      salt = _b64url_decode(salt_raw)
      expected = _b64url_decode(digest_raw)
      actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
      return hmac.compare_digest(actual, expected)
    except Exception:
      return False


def _require_auth_config() -> tuple[str, str, str]:
    username = os.getenv("BI_USERNAME", "").strip()
    password_hash = os.getenv("BI_PASSWORD_HASH", "").strip()
    password_plain = os.getenv("BI_PASSWORD", "")
    secret = os.getenv("BI_SESSION_SECRET", "").strip()

    if not username:
        raise RuntimeError("Configure BI_USERNAME em config/.env.")
    if not password_hash and not password_plain:
        raise RuntimeError("Configure BI_PASSWORD_HASH ou BI_PASSWORD em config/.env.")
    if not secret:
        raise RuntimeError("Configure BI_SESSION_SECRET em config/.env.")
    return username, password_hash or hash_password(password_plain), secret


def _sign_session(username: str, secret: str, session_hours: int, version: str = "") -> str:
    exp = int(time.time()) + max(session_hours, 1) * 3600
    payload = _b64url(json.dumps({"u": username, "exp": exp, "v": version}, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(secret.encode("utf-8"), payload.encode("ascii"), hashlib.sha256).digest()
    return f"{payload}.{_b64url(sig)}"


def _verify_session(token: str, secret: str) -> str | None:
    try:
        payload_raw, sig_raw = token.split(".", 1)
        expected = hmac.new(secret.encode("utf-8"), payload_raw.encode("ascii"), hashlib.sha256).digest()
        if not hmac.compare_digest(_b64url(expected), sig_raw):
            return None
        payload = json.loads(_b64url_decode(payload_raw).decode("utf-8"))
        if int(payload.get("exp") or 0) < int(time.time()):
            return None
        return str(payload.get("u") or "") or None
    except Exception:
        return None


def _safe_resolve(base: Path, rel_path: str) -> Path | None:
    clean = unquote(rel_path).replace("\\", "/").lstrip("/")
    candidate = (base / clean).resolve()
    try:
        candidate.relative_to(base.resolve())
    except ValueError:
        return None
    return candidate


class SecureBIHandler(BaseHTTPRequestHandler):
    server_version = "SecureBIServer/1.0"

    @property
    def auth_username(self) -> str:
        return self.server.auth_username  # type: ignore[attr-defined]

    @property
    def auth_password_hash(self) -> str:
        return self.server.auth_password_hash  # type: ignore[attr-defined]

    @property
    def session_secret(self) -> str:
        return self.server.session_secret  # type: ignore[attr-defined]

    @property
    def session_hours(self) -> int:
        return self.server.session_hours  # type: ignore[attr-defined]

    def _json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _cookie_token(self) -> str:
        raw = self.headers.get("Cookie", "")
        if not raw:
            return ""
        cookie = SimpleCookie()
        cookie.load(raw)
        return cookie.get(SESSION_COOKIE).value if cookie.get(SESSION_COOKIE) else ""

    def _current_user(self) -> str | None:
        token = self._cookie_token()
        username = _verify_session(token, self.session_secret)
        record = self._user_record(username) if username else None
        if not record or not record.get("active", True):
            return None
        payload = json.loads(_b64url_decode(token.split(".", 1)[0]))
        return username if payload.get("v", "") == record.get("version", "") else None

    @property
    def user_store_path(self) -> Path:
        return getattr(self.server, "user_store_path", ROOT_DIR / "config" / "bi_users.json")

    def _user_record(self, username: str) -> dict | None:
        if username == self.auth_username:
            return {"username": username, "role": "admin", "tabs": DEFAULT_TABS, "active": True,
                    "password_hash": self.auth_password_hash, "version": "", "builtin": True}
        with USER_STORE_LOCK:
            return _read_users(self.user_store_path).get(username)

    def _is_authenticated(self) -> bool:
        return self._current_user() is not None

    def _is_admin(self) -> bool:
        username = self._current_user()
        return bool(username and self._user_record(username).get("role") == "admin")

    def _set_session_cookie(self, token: str) -> None:
        max_age = max(self.session_hours, 1) * 3600
        self.send_header(
            "Set-Cookie",
            f"{SESSION_COOKIE}={token}; Max-Age={max_age}; Path=/; HttpOnly; SameSite=Lax",
        )

    def _clear_session_cookie(self) -> None:
        self.send_header("Set-Cookie", f"{SESSION_COOKIE}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax")

    def _redirect(self, location: str) -> None:
        self.send_response(HTTPStatus.FOUND)
        self.send_header("Location", location)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

    def _send_file(self, file_path: Path) -> None:
        if not file_path.exists() or not file_path.is_file():
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        ctype = mimetypes.guess_type(str(file_path))[0] or "application/octet-stream"
        body = file_path.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length < 0 or length > 16384:
            raise ValueError("Corpo de requisição inválido.")
        raw = self.rfile.read(length).decode("utf-8") if length else "{}"
        payload = json.loads(raw or "{}")
        if not isinstance(payload, dict):
            raise ValueError("Objeto JSON obrigatório.")
        return payload

    def do_POST(self) -> None:
        path = urlparse(self.path).path.rstrip("/")
        if self.headers.get("Content-Type", "").split(";", 1)[0] != "application/json":
            self._json(415, {"ok": False, "error": "JSON obrigatório."})
            return
        if path == "/api/admin/users":
            if not self._is_admin():
                self._json(403, {"ok": False, "error": "Acesso restrito ao administrador."})
                return
            self._manage_user()
            return
        if path == "/api/auth/password":
            self._change_password()
            return
        if path == "/api/assistant/chat":
            if not self._is_authenticated():
                self._json(401, {"ok": False})
                return
            try:
                payload = self._read_json_body()
                question = str(payload.get("question", "")).strip()
                if not question or len(question) > 4000:
                    raise ValueError("Informe uma pergunta com até 4000 caracteres.")
                response = requests.post("http://127.0.0.1:8001/api/groq/chat",
                    json={"question": question, "history": payload.get("history", [])[-12:] if isinstance(payload.get("history", []), list) else []}, timeout=45)
                if response.status_code != 200:
                    self._json(503, {"ok": False, "error": "O assistente está indisponível. Verifique o serviço de IA da operação."})
                    return
                self._json(200, response.json())
            except (ValueError, UnicodeDecodeError) as exc:
                self._json(400, {"ok": False, "error": str(exc)})
            except requests.RequestException:
                self._json(503, {"ok": False, "error": "O assistente não está conectado. Verifique o serviço de IA da operação."})
            return
        if path == "/api/auth/login":
            try:
                payload = self._read_json_body()
            except (ValueError, UnicodeDecodeError):
                self._json(400, {"ok": False, "error": "json_invalido"})
                return

            username = str(payload.get("username") or "").strip()
            password = str(payload.get("password") or "")
            record = self._user_record(username)
            if not record or not record.get("active", True) or not verify_password(password, record["password_hash"]):
                self._json(401, {"ok": False, "error": "invalid_credentials"})
                return

            token = _sign_session(username, self.session_secret, self.session_hours, record.get("version", ""))
            body = json.dumps({"ok": True, "user": self._user_payload(username)}, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self._set_session_cookie(token)
            self.end_headers()
            self.wfile.write(body)
            return

        if path == "/api/auth/logout":
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self._clear_session_cookie()
            self.end_headers()
            self.wfile.write(b'{"ok":true}')
            return

        self.send_error(HTTPStatus.NOT_FOUND)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path in {"", "/"}:
            self._redirect("/web/index.html")
            return

        if path == "/api/auth/me":
            user = self._current_user()
            if user:
                self._json(200, {"ok": True, "user": self._user_payload(user)})
            else:
                self._json(401, {"ok": False})
            return

        if path == "/api/account-rules":
            if not self._is_authenticated():
                self._json(401, {"ok": False, "error": "authentication_required"})
                return
            self._json(200, ACCOUNT_POLICY)
            return

        if path == "/api/admin/users":
            if not self._is_admin():
                self._json(403, {"ok": False, "error": "Acesso restrito ao administrador."})
                return
            with USER_STORE_LOCK:
                names = [self.auth_username, *sorted(_read_users(self.user_store_path))]
            self._json(200, {"ok": True, "users": [self._user_payload(name) for name in names]})
            return

        if path.startswith("/web/"):
            rel = path.removeprefix("/web/")
            if rel == "auth-config.js":
                self.send_error(HTTPStatus.NOT_FOUND)
                return
            file_path = _safe_resolve(WEB_DIR, rel)
            if file_path is None or file_path.suffix.lower() not in ALLOWED_WEB_SUFFIXES:
                self.send_error(HTTPStatus.NOT_FOUND)
                return
            if rel not in PUBLIC_WEB_FILES and not self._is_authenticated():
                next_path = f"{path}?{parsed.query}" if parsed.query else path
                self._redirect(f"/web/login.html?next={next_path}")
                return
            if rel == "admin.html" and not self._is_admin():
                self._json(403, {"ok": False, "error": "Acesso restrito ao administrador."})
                return
            self._send_file(file_path)
            return

        if path.startswith("/data/gold/exports/"):
            if not self._is_authenticated():
                self.send_error(HTTPStatus.UNAUTHORIZED)
                return
            rel = path.removeprefix("/data/gold/exports/")
            file_path = _safe_resolve(EXPORTS_DIR, rel)
            if file_path is None:
                self.send_error(HTTPStatus.NOT_FOUND)
                return
            suffix = file_path.suffix.lower()
            is_export = file_path.parent.resolve() == EXPORTS_DIR.resolve() and suffix in ALLOWED_EXPORT_SUFFIXES
            is_image = file_path.parent.resolve() == (EXPORTS_DIR / "ad_images").resolve() and suffix in ALLOWED_IMAGE_SUFFIXES
            if not (is_export or is_image):
                self.send_error(HTTPStatus.NOT_FOUND)
                return
            self._send_file(file_path)
            return

        self.send_error(HTTPStatus.NOT_FOUND)

    def _user_payload(self, username: str) -> dict:
        record = self._user_record(username) or {}
        return {key: record.get(key) for key in ("username", "role", "tabs", "active", "createdAt", "builtin")}

    def _manage_user(self) -> None:
        try:
            payload = self._read_json_body()
            username = str(payload.get("username", "")).strip()
            if not re.fullmatch(r"[A-Za-z0-9._@-]{3,64}", username) or username == self.auth_username:
                raise ValueError("Use de 3 a 64 letras, números ou . _ @ -. O administrador principal é gerenciado no servidor.")
            action = payload.get("action", "create")
            with USER_STORE_LOCK:
                users = _read_users(self.user_store_path)
                if action == "create":
                    if username in users:
                        raise ValueError("Este usuário já existe.")
                    role = payload.get("role", "viewer")
                    if not isinstance(role, str) or role not in {"manager", "viewer"}:
                        raise ValueError("Perfil inválido.")
                    password = str(payload.get("password", ""))
                    if not 12 <= len(password) <= 1024:
                        raise ValueError("A senha precisa ter pelo menos 12 caracteres.")
                    tabs = payload.get("tabs", DEFAULT_TABS)
                    if not isinstance(tabs, list):
                        raise ValueError("Lista de abas inválida.")
                    users[username] = {"username": username, "role": role,
                        "tabs": [tab for tab in DEFAULT_TABS if tab == "overview" or tab in tabs],
                        "password_hash": hash_password(password), "version": secrets.token_hex(16),
                        "active": True, "createdAt": int(time.time()) * 1000}
                elif action in {"toggle", "reset"} and username in users:
                    if action == "toggle":
                        users[username]["active"] = not users[username].get("active", True)
                    else:
                        password = str(payload.get("password", ""))
                        if not 12 <= len(password) <= 1024:
                            raise ValueError("A senha precisa ter pelo menos 12 caracteres.")
                        users[username]["password_hash"] = hash_password(password)
                    users[username]["version"] = secrets.token_hex(16)
                else:
                    raise ValueError("Ação ou usuário inválido.")
                _save_users(self.user_store_path, users)
            self._json(200, {"ok": True})
        except (ValueError, UnicodeDecodeError) as exc:
            self._json(400, {"ok": False, "error": str(exc)})

    def _change_password(self) -> None:
        username = self._current_user()
        if not username:
            self._json(401, {"ok": False})
            return
        if username == self.auth_username:
            self._json(400, {"ok": False, "error": "A senha do administrador principal é gerenciada no servidor."})
            return
        try:
            payload = self._read_json_body()
            with USER_STORE_LOCK:
                users = _read_users(self.user_store_path)
                record = users[username]
                if not verify_password(str(payload.get("currentPassword", "")), record["password_hash"]):
                    raise ValueError("A senha atual está incorreta.")
                password = str(payload.get("password", ""))
                if not 12 <= len(password) <= 1024:
                    raise ValueError("A senha precisa ter pelo menos 12 caracteres.")
                record.update(password_hash=hash_password(password), version=secrets.token_hex(16))
                _save_users(self.user_store_path, users)
            self._json(200, {"ok": True})
        except (ValueError, UnicodeDecodeError) as exc:
            self._json(400, {"ok": False, "error": str(exc)})

    def log_message(self, fmt: str, *args) -> None:
        return


def main() -> None:
    parser = argparse.ArgumentParser(description="Servidor seguro para o BI Web.")
    parser.add_argument("--host", default=os.getenv("BI_HOST", "127.0.0.1"))
    parser.add_argument("--port", type=int, default=int(os.getenv("BI_PORT", "5500")))
    parser.add_argument("--hash-password", help="Gera hash PBKDF2 para uma senha e encerra.")
    args = parser.parse_args()

    if args.hash_password:
        print(hash_password(args.hash_password))
        return

    load_env()
    username, password_hash, secret = _require_auth_config()
    session_hours = int(os.getenv("BI_SESSION_HOURS", "12") or "12")

    server = ThreadingHTTPServer((args.host, args.port), SecureBIHandler)
    server.auth_username = username  # type: ignore[attr-defined]
    server.auth_password_hash = password_hash  # type: ignore[attr-defined]
    server.session_secret = secret  # type: ignore[attr-defined]
    server.session_hours = session_hours  # type: ignore[attr-defined]
    print(f"BI seguro em http://{args.host}:{args.port}/web/index.html")
    server.serve_forever()


if __name__ == "__main__":
    main()
