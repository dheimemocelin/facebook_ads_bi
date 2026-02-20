from __future__ import annotations

import json
import os
from datetime import date, timedelta

import requests

from src.utils.common import load_env, require_env


def main() -> None:
    load_env()
    env = require_env(["META_ACCESS_TOKEN", "META_AD_ACCOUNT_ID"])

    token = env["META_ACCESS_TOKEN"]
    ad_account_id = env["META_AD_ACCOUNT_ID"]
    api_version = os.getenv("META_API_VERSION", "v24.0")

    until = date.today()
    since = until - timedelta(days=7)

    url = f"https://graph.facebook.com/{api_version}/{ad_account_id}/insights"
    params = {
        "access_token": token,
        "level": "ad",
        "time_increment": 1,
        "time_range": json.dumps({"since": since.isoformat(), "until": until.isoformat()}),
        "fields": "date_start,ad_id,ad_name,spend,impressions,clicks,actions,cost_per_action_type",
        "limit": 5,
    }

    resp = requests.get(url, params=params, timeout=60)
    resp.raise_for_status()
    print(json.dumps(resp.json(), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
