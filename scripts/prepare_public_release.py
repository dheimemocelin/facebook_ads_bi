"""Build a code-only public distribution. This preparer stays private."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    ".gitignore", "requirements.txt", "config/.env.example", "config/account_name_rules.example.json",
    "src/__init__.py", "src/app/secure_bi_server.py", "src/app/groq_agent_server.py",
    "src/extract/__init__.py", "src/extract/pull_meta_adaccounts.py",
    "src/extract/pull_meta_insights_60d.py", "src/extract/pull_meta_insights_yesterday.py",
    "src/extract/pull_meta_insights_age.py", "src/extract/pull_meta_leads_account.py",
    "src/extract/pull_meta_organic_insights.py", "src/extract/pull_rd_contacts.py",
    "src/pipelines/__init__.py", "src/pipelines/backfill_60d.py", "src/pipelines/daily_job.py",
    "src/transform/__init__.py", "src/transform/build_gold_views.py",
    "src/transform/transform_meta_to_silver.py", "src/utils/__init__.py",
    "src/utils/common.py", "src/utils/account_names.py", "src/utils/cleanup_bronze.py",
    "src/utils/pipeline_status.py", "src/utils/preview_meta_json.py", "src/utils/run_sql.py",
    "scripts/register_daily_task.ps1", "scripts/unregister_daily_task.ps1",
    "web/index.html", "web/app.js", "web/styles.css", "web/auth.js",
    "web/monthly-creatives.js", "web/monthly-creatives.css", "web/workspace.js", "web/workspace.css",
    "web/executive-report.js", "web/login.html", "web/admin.html", "web/change-password.html",
)
DOCS = ("README.md", "INSTALACAO.md", "ARQUITETURA.md", "DADOS.md", "RELATORIOS.md", "OPERACAO.md", "SEGURANCA.md", "PUBLICACAO.md")


def sanitize(path: str, text: str) -> str:
    if path == "web/auth.js":
        if 'return "/web/bi/index.html";' in text:
            text = text.replace('return "/web/bi/index.html";', 'return "/web/index.html";')
        elif 'return "/web/index.html";' not in text:
            raise ValueError("Login destination changed; review the single-BI entry point")
    return text


def private_terms() -> tuple[str, ...]:
    """Read private account labels and IDs in memory; never copy them to the export."""
    config = ROOT / "config/account_name_rules.json"
    if not config.exists():
        return ()
    rules = json.loads(config.read_text(encoding="utf-8"))
    values: set[str] = set()
    for account in rules.get("accounts", []):
        values.update(str(v).casefold() for v in [account.get("name", ""), *account.get("aliases", []), *account.get("ids", [])] if v)
    values.update(str(v).casefold() for v in rules.get("hidden_ids", []) if v)
    for ids in rules.get("exclusive_ids_by_name", {}).values():
        values.update(str(v).casefold() for v in ids if v)
    return tuple(values)


def validate(payload: dict[str, str]) -> None:
    terms = private_terms()
    for name, content in payload.items():
        low = content.casefold()
        if any(term in low for term in terms):
            raise ValueError(f"Private reference detected in {name}; export blocked")
        patterns = (r"\b\d{12,}\b", r"[A-Z]:[\\/]+Users[\\/]", r"\b(?:gsk_|sk-proj-|EAA)[A-Za-z0-9_-]{20,}", r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----")
        if any(re.search(pattern, content, re.IGNORECASE) for pattern in patterns):
            raise ValueError(f"Potential identifier/secret detected in {name}; export blocked")
        if "/web/bi/" in content:
            raise ValueError(f"Alternative BI reference in {name}")
    env = ROOT / "config/.env"
    if env.exists():
        for line in env.read_text(encoding="utf-8-sig").splitlines():
            key, sep, value = line.partition("=")
            if not sep or key.lstrip().startswith("#"):
                continue
            value = value.strip().strip("\"'")
            if re.search(r"TOKEN|SECRET|PASSWORD|API_KEY|ACCOUNT_ID", key, re.I) and value and value not in {"...", "true", "false"}:
                if any(value in content for content in payload.values()):
                    raise ValueError("A local configuration value appears in the export; blocked")


def build_payload() -> dict[str, str]:
    payload: dict[str, str] = {}
    for name in FILES:
        source = "web/classic.html" if name == "web/index.html" and (ROOT / "web/classic.html").exists() else name
        path = ROOT / source
        if path.is_symlink() or not path.resolve().is_relative_to(ROOT):
            raise ValueError("Source must be a regular in-workspace file")
        payload[name] = sanitize(name, path.read_text(encoding="utf-8-sig"))
    for name in DOCS:
        payload[f"docs/{name}"] = (ROOT / "docs/publico" / name).read_text(encoding="utf-8")
    payload["README.md"] = "# Meta BI\n\nBusiness Intelligence com Python, DuckDB e interface web.\n\nDistribui??o de c?digo sem dados nem credenciais. Consulte a documenta??o e as instru??es de instala??o.\n"
    validate(payload)
    return payload


def prepare(output: Path) -> int:
    output = output.resolve()
    allowed = (ROOT / "public-release").resolve()
    if output == allowed or not output.is_relative_to(allowed):
        raise ValueError("Output must be a child directory inside public-release/")
    if output.exists():
        raise FileExistsError("Output already exists; choose another --output (nothing overwritten)")
    payload = build_payload()
    output.mkdir(parents=True, exist_ok=False)
    manifest = {}
    for name, content in payload.items():
        target = output / name
        target.parent.mkdir(parents=True, exist_ok=True)
        data = content.encode("utf-8")
        target.write_bytes(data)
        manifest[name] = hashlib.sha256(data).hexdigest()
    (output / "MANIFEST.json").write_text(json.dumps({"format": 1, "files": manifest}, indent=2) + "\n", encoding="utf-8")
    return len(payload)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "public-release/meta-bi")
    count = prepare(parser.parse_args().output)
    print(f"Prepared {count} code/documentation files plus manifest. No data or Git history copied.")
    print("Review manually and scan for secrets before publishing. Nothing was published.")


if __name__ == "__main__":
    main()
