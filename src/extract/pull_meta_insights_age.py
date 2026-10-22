from __future__ import annotations

import json
import os
from datetime import date, timedelta
from pathlib import Path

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
    "campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,"
    "impressions,reach,clicks,spend,actions,cost_per_action_type,date_start,date_stop"
)
RETRIABLE_STATUS = {400, 401, 403, 500, 502, 503, 504}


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


def main(days: int = 1) -> None:
    load_env()
    env = require_env(["META_ACCESS_TOKEN"])
    token = env["META_ACCESS_TOKEN"]
    api_version = os.getenv("META_API_VERSION", "v24.0")

    clean_days = max(int(days or 1), 1)
    until = date.today() - timedelta(days=1)
    since = until - timedelta(days=clean_days - 1)
    time_range = {"since": since.isoformat(), "until": until.isoformat()}

    all_rows: list[dict] = []
    accounts = _load_accounts()
    for acc in accounts:
        url = f"https://graph.facebook.com/{api_version}/{acc}/insights"
        params = {
            "access_token": token,
            "level": "ad",
            "breakdowns": "age",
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
            if status in RETRIABLE_STATUS:
                print(f"Skipping account {acc} age breakdown due to Meta API error {status}.")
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
                    "age": r.get("age"),
                    "impressions": parse_int(r.get("impressions")),
                    "reach": parse_int(r.get("reach")),
                    "clicks": parse_int(r.get("clicks")),
                    "spend": parse_num(r.get("spend")),
                    "actions": actions_to_json(r.get("actions")),
                    "cost_per_action_type": actions_to_json(r.get("cost_per_action_type")),
                    "window_since": since.isoformat(),
                    "window_until": until.isoformat(),
                    "extracted_at": pd.Timestamp.utcnow(),
                }
            )

    df = pd.DataFrame(all_rows)
    if df.empty:
        print(f"No age-breakdown insights returned for {since.isoformat()}..{until.isoformat()}.")
        return

    tag = "yday" if clean_days == 1 else f"{clean_days}d"
    out_file = bronze_dir("meta_campaign_age_daily") / f"meta_campaign_age_daily_{tag}_{now_tag()}.parquet"
    write_parquet(df, out_file)
    print(f"Saved {len(df)} age-breakdown rows to {out_file}")


if __name__ == "__main__":
    main()
