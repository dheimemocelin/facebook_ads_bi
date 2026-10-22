from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from src.utils.common import ensure_dir, gold_dir


def _now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def status_file_path() -> Path:
    return gold_dir("exports") / "pipeline_status.json"


_TOKEN_RE = re.compile(r"(access_token=)([^&]+)", flags=re.IGNORECASE)


def _sanitize_text(value: str) -> str:
    txt = str(value or "")
    return _TOKEN_RE.sub(r"\1***", txt)


def _sanitize_value(value: Any) -> Any:
    if isinstance(value, str):
        return _sanitize_text(value)
    if isinstance(value, dict):
        return {k: _sanitize_value(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_sanitize_value(v) for v in value]
    return value


def write_pipeline_status(
    *,
    run_type: str,
    status: str,
    started_at: str,
    finished_at: str,
    duration_seconds: float,
    step: str | None = None,
    error_message: str | None = None,
    details: dict[str, Any] | None = None,
) -> Path:
    out = status_file_path()
    ensure_dir(out.parent)

    payload: dict[str, Any] = {
        "run_type": run_type,
        "status": status,  # ok | error
        "started_at": started_at,
        "finished_at": finished_at,
        "duration_seconds": round(duration_seconds, 3),
        "last_run_at": finished_at,
        "step": step or "",
        "error_message": _sanitize_text(error_message or ""),
        "details": _sanitize_value(details or {}),
    }

    if status == "ok":
        payload["last_success_at"] = finished_at
    else:
        try:
            prev = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
        except Exception:
            prev = {}
        payload["last_success_at"] = prev.get("last_success_at", "")

    out.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return out


def now_utc_iso() -> str:
    return _now_iso()
