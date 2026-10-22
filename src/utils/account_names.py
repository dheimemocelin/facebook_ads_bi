from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path


ROOT_DIR = Path(__file__).resolve().parents[2]
RULES_PATH = ROOT_DIR / "config" / "account_name_rules.json"
EXAMPLE_RULES_PATH = ROOT_DIR / "config" / "account_name_rules.example.json"


def load_account_rules() -> dict:
    path = RULES_PATH if RULES_PATH.exists() else EXAMPLE_RULES_PATH
    if not path.exists():
        return {"accounts": [], "hidden_ids": [], "blocked_name_patterns": [], "exclusive_ids_by_name": {}}
    loaded = json.loads(path.read_text(encoding="utf-8"))
    return {
        "accounts": loaded.get("accounts", []),
        "hidden_ids": loaded.get("hidden_ids", []),
        "blocked_name_patterns": loaded.get("blocked_name_patterns", []),
        "exclusive_ids_by_name": loaded.get("exclusive_ids_by_name", {}),
    }


ACCOUNT_POLICY = load_account_rules()
ACCOUNT_RULES = ACCOUNT_POLICY["accounts"]


def normalize_account_text(value: str | None) -> str:
    text = unicodedata.normalize("NFD", str(value or ""))
    text = "".join(char for char in text if unicodedata.category(char) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def _sql_literal(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def canonical_account_name_sql(account_id_expr: str, source_name_expr: str) -> str:
    clauses: list[str] = []
    for rule in ACCOUNT_RULES:
        ids = rule.get("ids", [])
        if ids:
            id_list = ", ".join(_sql_literal(account_id) for account_id in ids)
            clauses.append(
                f"WHEN CAST({account_id_expr} AS VARCHAR) IN ({id_list}) "
                f"THEN {_sql_literal(rule['name'])}"
            )
    for rule in ACCOUNT_RULES:
        for alias in rule.get("aliases", []):
            pattern = "%" + alias.lower().replace("'", "''") + "%"
            clauses.append(
                f"WHEN lower(CAST({source_name_expr} AS VARCHAR)) LIKE {_sql_literal(pattern)} "
                f"THEN {_sql_literal(rule['name'])}"
            )
    if not clauses:
        return source_name_expr
    return "CASE " + " ".join(clauses) + f" ELSE {source_name_expr} END"


def canonical_account_name(
    account_id: str | None,
    *source_names: str | None,
) -> str:
    account_id = str(account_id or "").strip()
    normalized_names = [normalize_account_text(name) for name in source_names if name]

    for rule in ACCOUNT_RULES:
        if account_id and account_id in rule.get("ids", []):
            return rule["name"]

    for rule in ACCOUNT_RULES:
        aliases = [rule["name"], *rule.get("aliases", [])]
        normalized_aliases = [normalize_account_text(alias) for alias in aliases]
        if any(
            alias and (source_name == alias or f" {alias} " in f" {source_name} ")
            for alias in normalized_aliases
            for source_name in normalized_names
        ):
            return rule["name"]

    return next((str(name).strip() for name in source_names if name and str(name).strip()), account_id)


def account_is_mentioned(
    question: str,
    account_id: str | None,
    *source_names: str | None,
) -> bool:
    normalized_question = f" {normalize_account_text(question)} "
    account_id = str(account_id or "").strip()
    if account_id and re.search(rf"(?<!\d){re.escape(account_id)}(?!\d)", question):
        return True

    display_name = canonical_account_name(account_id, *source_names)
    candidates = [display_name, *[name for name in source_names if name]]
    for rule in ACCOUNT_RULES:
        if rule["name"] == display_name:
            candidates.extend(rule.get("aliases", []))
            break

    return any(
        (normalized := normalize_account_text(candidate))
        and f" {normalized} " in normalized_question
        for candidate in candidates
    )
