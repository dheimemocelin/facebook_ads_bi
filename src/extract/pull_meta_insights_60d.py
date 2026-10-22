from __future__ import annotations

import json
import os
from datetime import date, timedelta
from pathlib import Path
from typing import Any

import pandas as pd
import requests

from src.utils.common import (
    actions_to_json,
    bronze_dir,
    fetch_all,
    load_env,
    now_tag,
    parse_int,
    parse_num,
    raise_if_meta_token_invalid,
    require_env,
    write_parquet,
)

FIELDS = (
    "campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,impressions,reach,frequency,spend,"
    "actions,cost_per_action_type,date_start,date_stop"
)


def _latest_adaccounts_snapshot() -> Path:
    folder = bronze_dir("meta_adaccounts")
    files = sorted(folder.glob("*.parquet"), reverse=True)
    if not files:
        raise FileNotFoundError("No ad account snapshot found in data/bronze/meta_adaccounts")
    return files[0]


def _load_accounts() -> list[str]:
    df_accounts = pd.read_parquet(_latest_adaccounts_snapshot())
    if "ad_account_id" not in df_accounts.columns:
        raise ValueError("ad_account_id column missing in ad account snapshot")
    return [str(x) for x in df_accounts["ad_account_id"].dropna().tolist()]

def _images_since_date() -> date:
    raw = os.getenv("META_IMAGES_SINCE", "2026-01-01").strip()
    try:
        return date.fromisoformat(raw)
    except ValueError:
        return date(2026, 1, 1)

def _fetch_ad_images_enabled() -> bool:
    return os.getenv("META_FETCH_AD_IMAGES", "false").strip().lower() in {"1", "true", "yes", "on"}


def _creative_image_url(creative: dict[str, Any]) -> str:
    if not creative:
        return ""
    direct = creative.get("image_url") or creative.get("thumbnail_url")
    if direct:
        return str(direct)

    story = creative.get("object_story_spec") or {}
    link_data = story.get("link_data") or {}
    video_data = story.get("video_data") or {}
    photo_data = story.get("photo_data") or {}

    nested = (
        link_data.get("picture")
        or video_data.get("image_url")
        or photo_data.get("url")
        or ""
    )
    return str(nested or "")


def _fetch_ad_image_map(ad_ids: set[str], token: str, api_version: str) -> dict[str, str]:
    image_map: dict[str, str] = {}
    for ad_id in sorted(ad_ids):
        url = f"https://graph.facebook.com/{api_version}/{ad_id}/adcreatives"
        params = {
            "access_token": token,
            "fields": "thumbnail_url,image_url,object_story_spec",
            "limit": 1,
        }
        try:
            creatives = fetch_all(url, params, sleep_sec=0.05)
        except Exception:
            image_map[ad_id] = ""
            continue

        image_url = ""
        if creatives:
            image_url = _creative_image_url(creatives[0])
        image_map[ad_id] = image_url
    return image_map


def main() -> None:
    load_env()
    env = require_env(["META_ACCESS_TOKEN"])

    token = env["META_ACCESS_TOKEN"]
    api_version = os.getenv("META_API_VERSION", "v24.0")

    until = date.today() - timedelta(days=1)
    since = until - timedelta(days=59)
    time_range = {"since": since.isoformat(), "until": until.isoformat()}

    accounts = _load_accounts()
    all_rows: list[dict] = []

    for acc in accounts:
        url = f"https://graph.facebook.com/{api_version}/{acc}/insights"
        params = {
            "access_token": token,
            "level": "ad",
            "time_increment": 1,
            "time_range": json.dumps(time_range),
            "fields": FIELDS,
            "limit": 200,
        }
        try:
            rows = fetch_all(url, params)
        except requests.HTTPError as err:
            raise_if_meta_token_invalid(err)
            status = getattr(getattr(err, "response", None), "status_code", None)
            if status in {400, 401, 403, 500, 502, 503, 504}:
                print(f"Skipping account {acc} due to Meta API error {status}.")
                continue
            raise
        for r in rows:
            all_rows.append(
                {
                    "date_start": r.get("date_start"),
                    "date_stop": r.get("date_stop"),
                    "ad_account_id": acc,
                    "campaign_id": r.get("campaign_id"),
                    "campaign_name": r.get("campaign_name"),
                    "adset_id": r.get("adset_id"),
                    "adset_name": r.get("adset_name"),
                    "ad_id": r.get("ad_id"),
                    "ad_name": r.get("ad_name"),
                    "impressions": parse_int(r.get("impressions")),
                    "reach": parse_int(r.get("reach")),
                    "frequency": parse_num(r.get("frequency")),
                    "spend": parse_num(r.get("spend")),
                    "actions": actions_to_json(r.get("actions")),
                    "cost_per_action_type": actions_to_json(r.get("cost_per_action_type")),
                    "window_since": since.isoformat(),
                    "window_until": until.isoformat(),
                    "extracted_at": pd.Timestamp.utcnow(),
                }
            )

    image_map: dict[str, str] = {}
    if _fetch_ad_images_enabled():
        images_since = _images_since_date()
        ad_ids = {
            str(r.get("ad_id"))
            for r in all_rows
            if r.get("ad_id")
            and r.get("date_start")
            and date.fromisoformat(str(r.get("date_start"))) >= images_since
        }
        print(f"Fetching creative images for {len(ad_ids)} ads (date_start >= {images_since.isoformat()})")
        image_map = _fetch_ad_image_map(ad_ids, token, api_version) if ad_ids else {}
    else:
        print("Skipping creative image fetch (META_FETCH_AD_IMAGES=false)")

    for row in all_rows:
        ad_id = str(row.get("ad_id") or "")
        row["image_url"] = image_map.get(ad_id, "") if ad_id else ""

    df = pd.DataFrame(all_rows)
    if df.empty:
        print("No ad insights returned for 60d window.")
        return

    out_file = bronze_dir("meta_campaign_daily") / f"meta_campaign_daily_60d_{now_tag()}.parquet"
    write_parquet(df, out_file)
    print(f"Saved {len(df)} ad rows to {out_file}")


if __name__ == "__main__":
    main()
