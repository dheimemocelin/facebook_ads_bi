from __future__ import annotations

import os
from pathlib import Path

import pandas as pd
import requests

from src.utils.common import bronze_dir, fetch_all, load_env, now_tag, raise_if_meta_token_invalid, require_env, write_parquet


def main() -> None:
    load_env()
    env = require_env(["META_ACCESS_TOKEN"])

    token = env["META_ACCESS_TOKEN"]
    api_version = os.getenv("META_API_VERSION", "v24.0")

    url = f"https://graph.facebook.com/{api_version}/me/adaccounts"
    params = {
        "access_token": token,
        "fields": "id,account_id,name,currency,timezone_name,account_status,business_name",
        "limit": 200,
    }

    try:
        rows = fetch_all(url, params)
    except requests.HTTPError as err:
        raise_if_meta_token_invalid(err)
        raise
    df = pd.DataFrame(rows)

    if df.empty:
        print("No ad accounts returned by Meta API.")
        return

    df = df.rename(columns={"id": "ad_account_id", "name": "account_name"})
    df["extracted_at"] = pd.Timestamp.utcnow()

    out_file = bronze_dir("meta_adaccounts") / f"meta_adaccounts_{now_tag()}.parquet"
    write_parquet(df, out_file)
    print(f"Saved {len(df)} ad accounts to {out_file}")


if __name__ == "__main__":
    main()
