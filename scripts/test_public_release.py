"""Offline checks for the private publication preparer and generated artifact."""
import ast
import hashlib
import json
import re
import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch

import prepare_public_release as release


class PublicReleaseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload = release.build_payload()
        publication_root = (release.ROOT / "public-release").resolve()
        publication_root.mkdir(exist_ok=True)
        temporary = tempfile.TemporaryDirectory(prefix="test-release-", dir=publication_root)
        cls.addClassCleanup(temporary.cleanup)
        cls.output = Path(temporary.name) / "meta-bi"
        if not cls.output.resolve().is_relative_to(publication_root):
            raise ValueError("Test output escaped the publication directory")
        release.prepare(cls.output)

    def test_only_explicit_files_and_no_private_trees(self):
        expected = set(release.FILES) | {f"docs/{name}" for name in release.DOCS} | {"README.md"}
        self.assertEqual(set(self.payload), expected)
        for name in self.payload:
            self.assertNotIn(Path(name).parts[0], {"data", "warehouse", "logs", ".git"})
            self.assertFalse(name.startswith("web/bi/"))
            self.assertNotEqual(name, "config/.env")
        self.assertIn('return "/web/index.html";', self.payload["web/auth.js"])

    def test_python_syntax(self):
        for name, content in self.payload.items():
            if name.endswith(".py"):
                compile(content, name, "exec")

    def test_private_values_and_long_identifiers_blocked(self):
        for marker in (*release.private_terms(), "1234567" + "89012345", "gsk_" + "a" * 32):
            with self.subTest(marker_type="private"), self.assertRaises(ValueError):
                release.validate({"fixture.txt": marker})

    def test_changed_source_fails_closed(self):
        with self.assertRaises(ValueError):
            release.sanitize("web/auth.js", "unexpected source")

    def test_unconfigured_leads_skip_before_api_access(self):
        tree = ast.parse(self.payload["src/extract/pull_meta_leads_account.py"])
        main = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "main")
        calls = []
        class Args:
            all_accounts = False
            account_id = ""
        namespace = {
            "load_env": lambda: calls.append("env"),
            "_parse_args": lambda: Args(),
            "print": lambda *args: None,
        }
        # No API functions provided: reaching one is a test failure.
        exec(compile(ast.Module(body=[main], type_ignores=[]), "lead-main", "exec"), namespace)
        namespace["main"]()
        self.assertEqual(calls, ["env"])

    def test_package_exactly_matches_manifest_and_sources(self):
        manifest = json.loads((self.output / "MANIFEST.json").read_text(encoding="utf-8"))["files"]
        actual = {p.relative_to(self.output).as_posix() for p in self.output.rglob("*") if p.is_file()}
        self.assertEqual(actual, set(self.payload) | {"MANIFEST.json"})
        self.assertEqual(set(manifest), set(self.payload))
        for name, content in self.payload.items():
            data = (self.output / name).read_bytes()
            self.assertEqual(data, content.encode("utf-8"))
            self.assertEqual(hashlib.sha256(data).hexdigest(), manifest[name])

    def test_markdown_links_resolve(self):
        for name, content in self.payload.items():
            if not name.endswith(".md"):
                continue
            for target in re.findall(r"\]\(([^)]+)\)", content):
                if "://" not in target and not target.startswith("#"):
                    path = (self.output / name).parent / target.split("#")[0]
                    self.assertTrue(path.exists(), f"Broken link in {name}: {target}")

    def test_refuses_overwrite_and_outside_destination(self):
        with self.assertRaises(FileExistsError):
            release.prepare(self.output)
        for path in (release.ROOT, release.ROOT / "public-release", release.ROOT.parent):
            with self.assertRaises(ValueError):
                release.prepare(path)

    def test_validation_failure_writes_nothing(self):
        output = release.ROOT / "public-release/blocked-test"
        self.assertFalse(output.exists())
        with patch.object(release, "build_payload", side_effect=ValueError("blocked")):
            with self.assertRaises(ValueError):
                release.prepare(output)
        self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
