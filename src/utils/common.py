from __future__ import annotations

import json
import os
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Iterable

import pandas as pd
import requests
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parents[2]
ENV_PATH = ROOT_DIR / "config" / ".env"


def load_env() -> None:
    load_dotenv(ENV_PATH)


def now_tag() -> str:
    return datetime.now().strftime("%Y%m%d_%H%M%S")


def ensure_dir(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)


def bronze_dir(*parts: str) -> Path:
    return ROOT_DIR / "data" / "bronze" / Path(*parts)


def silver_dir(*parts: str) -> Path:
    return ROOT_DIR / "data" / "silver" / Path(*parts)


def gold_dir(*parts: str) -> Path:
    return ROOT_DIR / "data" / "gold" / Path(*parts)


def warehouse_db_path() -> Path:
    return ROOT_DIR / "warehouse" / "warehouse.duckdb"


def write_parquet(df: pd.DataFrame, out_path: Path) -> Path:
    ensure_dir(out_path.parent)
    df.to_parquet(out_path, index=False)
    return out_path


def parse_num(value: Any) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def parse_int(value: Any) -> int | None:
    num = parse_num(value)
    if num is None:
        return None
    return int(num)


def fetch_all(url: str, params: dict[str, Any], sleep_sec: float = 0.2) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    next_url = url
    next_params = params.copy()

    while next_url:
        response = requests.get(next_url, params=next_params, timeout=60)
        if response.status_code == 429:
            time.sleep(5)
            continue
        response.raise_for_status()

        payload = response.json()
        items.extend(payload.get("data", []))
        next_url = payload.get("paging", {}).get("next")
        next_params = {}
        time.sleep(sleep_sec)

    return items


def require_env(keys: Iterable[str]) -> dict[str, str]:
    values: dict[str, str] = {}
    missing: list[str] = []

    for key in keys:
        value = os.getenv(key)
        if value:
            values[key] = value
        else:
            missing.append(key)

    if missing:
        raise RuntimeError(f"Missing environment variables in config/.env: {', '.join(missing)}")

    return values


def actions_to_json(value: Any) -> str:
    if not value:
        return "[]"
    return json.dumps(value, ensure_ascii=False)
