from __future__ import annotations

import argparse
import json
import os
import time
from datetime import datetime, timedelta, timezone
from typing import Any

import pandas as pd
import requests

from src.utils.common import bronze_dir, load_env, now_tag, require_env, write_parquet


def _to_iso_utc(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _pick(obj: dict[str, Any], paths: list[str]) -> Any:
    for path in paths:
        cur: Any = obj
        ok = True
        for part in path.split("."):
            if isinstance(cur, dict) and part in cur:
                cur = cur[part]
            else:
                ok = False
                break
        if ok and cur not in (None, ""):
            return cur
    return None


def _norm_tags(raw: Any) -> list[str]:
    if raw is None:
        return []
    if isinstance(raw, list):
        out: list[str] = []
        for item in raw:
            if isinstance(item, str):
                val = item.strip()
            elif isinstance(item, dict):
                val = str(item.get("name") or item.get("tag") or item.get("value") or "").strip()
            else:
                val = str(item).strip()
            if val:
                out.append(val)
        return out
    if isinstance(raw, str):
        val = raw.strip()
        return [val] if val else []
    return []


def _norm_custom_fields(raw: Any) -> dict[str, Any]:
    if raw is None:
        return {}
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, list):
        out: dict[str, Any] = {}
        for item in raw:
            if not isinstance(item, dict):
                continue
            key = str(item.get("name") or item.get("key") or item.get("id") or "").strip()
            if not key:
                continue
            out[key] = item.get("value")
        return out
    return {}


def _contact_row(contact: dict[str, Any]) -> dict[str, Any]:
    tags = _norm_tags(_pick(contact, ["tags", "taggings", "metadata.tags"]))
    custom_fields = _norm_custom_fields(_pick(contact, ["custom_fields", "cf", "metadata.custom_fields"]))
    return {
        "rd_contact_id": _pick(contact, ["id", "uuid", "contact.id"]),
        "name": _pick(contact, ["name", "full_name"]),
        "email": _pick(contact, ["email", "contact.email"]),
        "phone": _pick(contact, ["phone", "phones.main", "phones.phone"]),
        "mobile_phone": _pick(contact, ["mobile_phone", "mobile", "phones.mobile"]),
        "city": _pick(contact, ["city", "address.city"]),
        "state": _pick(contact, ["state", "address.state"]),
        "country": _pick(contact, ["country", "address.country"]),
        "company": _pick(contact, ["company", "organization.name"]),
        "job_title": _pick(contact, ["job_title", "title"]),
        "lifecycle_stage": _pick(contact, ["lifecycle_stage", "stage", "funnel_stage"]),
        "created_at": _pick(contact, ["created_at", "created"]),
        "updated_at": _pick(contact, ["updated_at", "updated"]),
        "tags_json": json.dumps(tags, ensure_ascii=False),
        "custom_fields_json": json.dumps(custom_fields, ensure_ascii=False),
        "raw_json": json.dumps(contact, ensure_ascii=False),
    }


def _extract_items(payload: dict[str, Any]) -> list[dict[str, Any]]:
    data = payload.get("data")
    if isinstance(data, list):
        return [x for x in data if isinstance(x, dict)]
    if isinstance(data, dict):
        contacts = data.get("contacts")
        if isinstance(contacts, list):
            return [x for x in contacts if isinstance(x, dict)]
    for key in ("results", "contacts", "items"):
        val = payload.get(key)
        if isinstance(val, list):
            return [x for x in val if isinstance(x, dict)]
    return []


def _next_url(payload: dict[str, Any]) -> str | None:
    links = payload.get("links")
    if isinstance(links, dict):
        nxt = links.get("next")
        if nxt:
            return str(nxt)
    paging = payload.get("paging")
    if isinstance(paging, dict):
        nxt = paging.get("next")
        if nxt:
            return str(nxt)
    nxt = payload.get("next")
    if nxt:
        return str(nxt)
    return None


def fetch_contacts(mode: str, days: int | None = None) -> pd.DataFrame:
    load_env()
    enabled = os.getenv("RD_ENABLED", "false").strip().lower() in {"1", "true", "yes", "on"}
    if not enabled:
        print("RD extraction disabled (set RD_ENABLED=true in config/.env).")
        return pd.DataFrame()

    env = require_env(["RD_ACCESS_TOKEN"])

    token = env["RD_ACCESS_TOKEN"]
    base_url = os.getenv("RD_API_BASE_URL", "https://api.rd.services").rstrip("/")
    endpoint = os.getenv("RD_CONTACTS_ENDPOINT", "/platform/contacts").strip()
    if not endpoint.startswith("/"):
        endpoint = f"/{endpoint}"
    url = f"{base_url}{endpoint}"

    timeout = int(os.getenv("RD_TIMEOUT_SEC", "60") or "60")
    page_size = int(os.getenv("RD_PAGE_SIZE", "100") or "100")
    max_pages = int(os.getenv("RD_MAX_PAGES", "300") or "300")
    sleep_sec = float(os.getenv("RD_SLEEP_SEC", "0.2") or "0.2")
    max_retries = int(os.getenv("RD_MAX_RETRIES", "4") or "4")
    fail_on_error = os.getenv("RD_FAIL_ON_ERROR", "false").strip().lower() in {"1", "true", "yes", "on"}

    if days is None:
        if mode == "daily":
            days = int(os.getenv("RD_DAILY_LOOKBACK_DAYS", "2") or "2")
        else:
            days = int(os.getenv("RD_BACKFILL_DAYS", "90") or "90")

    updated_after = _to_iso_utc(datetime.now(timezone.utc) - timedelta(days=days))
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/json",
        "Content-Type": "application/json",
    }

    params: dict[str, Any] = {
        "limit": page_size,
        "page": 1,
        "updated_after": updated_after,
    }

    all_rows: list[dict[str, Any]] = []
    next_link: str | None = None
    page = 0

    while page < max_pages:
        page += 1
        target = next_link or url
        target_params = {} if next_link else params

        response = None
        for attempt in range(1, max_retries + 1):
            response = requests.get(target, headers=headers, params=target_params, timeout=timeout)

            if response.status_code == 429:
                wait = min(30, 2 * attempt)
                print(f"RD rate-limit (429). Retry {attempt}/{max_retries} in {wait}s...")
                time.sleep(wait)
                continue

            if response.status_code >= 500:
                wait = min(30, 2 * attempt)
                print(f"RD server error ({response.status_code}). Retry {attempt}/{max_retries} in {wait}s...")
                time.sleep(wait)
                continue

            break

        if response is None:
            if fail_on_error:
                raise RuntimeError("RD request did not produce a response.")
            print("RD request failed without response. Skipping RD extraction for this run.")
            return pd.DataFrame()

        if response.status_code == 401:
            raise RuntimeError(
                "RD unauthorized (401). Check RD_ACCESS_TOKEN/refresh flow in config/.env."
            )

        if response.status_code >= 500:
            msg = f"RD unavailable after retries ({response.status_code}): {(response.text or '')[:240]}"
            if fail_on_error:
                raise RuntimeError(msg)
            print(msg)
            print("Skipping RD extraction for this run and keeping pipeline alive.")
            return pd.DataFrame()

        response.raise_for_status()
        payload = response.json()

        items = _extract_items(payload)
        if not items:
            break

        all_rows.extend(_contact_row(x) for x in items)

        next_link = _next_url(payload)
        if next_link:
            time.sleep(sleep_sec)
            continue

        if len(items) < page_size:
            break
        params["page"] = int(params.get("page", 1)) + 1
        time.sleep(sleep_sec)

    df = pd.DataFrame(all_rows)
    if df.empty:
        return df
    df["extracted_at"] = pd.Timestamp.utcnow()
    df["extract_mode"] = mode
    df["updated_after"] = updated_after
    return df


def main(mode: str = "daily", days: int | None = None) -> None:
    if mode not in {"daily", "backfill"}:
        raise RuntimeError("mode invalido: use 'daily' ou 'backfill'")

    df = fetch_contacts(mode=mode, days=days)
    if df.empty:
        print(f"No RD contacts returned (mode={mode}).")
        return

    out_file = bronze_dir("rdstation_contacts") / f"rdstation_contacts_{mode}_{now_tag()}.parquet"
    write_parquet(df, out_file)
    print(f"Saved {len(df)} RD contacts to {out_file}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Extract RD Station contacts to bronze parquet.")
    parser.add_argument("--mode", choices=["daily", "backfill"], default="daily")
    parser.add_argument("--days", type=int, default=None, help="Lookback window in days (override env).")
    args = parser.parse_args()
    main(mode=args.mode, days=args.days)
