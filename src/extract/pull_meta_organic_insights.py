from __future__ import annotations

import json
import os
from datetime import date, timedelta
from typing import Any

import pandas as pd
import requests

from src.utils.common import bronze_dir, fetch_all, load_env, now_tag, parse_num, require_env, write_parquet

DEFAULT_PAGE_METRICS = "page_impressions,page_reach,page_engaged_users"
DEFAULT_IG_METRICS = "impressions,reach,profile_views"
RETRIABLE_STATUS = {400, 401, 403, 500, 502, 503, 504}


def _split_csv(raw: str) -> list[str]:
    return [x.strip() for x in str(raw or "").split(",") if x.strip()]


def _date_window(days: int) -> tuple[date, date]:
    clean_days = max(int(days or 1), 1)
    until = date.today() - timedelta(days=1)
    since = until - timedelta(days=clean_days - 1)
    return since, until


def _safe_json(value: Any) -> str:
    try:
        return json.dumps(value, ensure_ascii=False)
    except Exception:
        return json.dumps(str(value), ensure_ascii=False)


def _to_day(value: object) -> date | None:
    if value is None:
        return None
    text = str(value).strip()
    if not text:
        return None
    text = text.replace("Z", "+00:00")
    try:
        return pd.to_datetime(text, errors="coerce").date()
    except Exception:
        return None


def _http_error_detail(err: requests.HTTPError) -> str:
    response = getattr(err, "response", None)
    if response is None:
        return ""
    try:
        payload = response.json()
    except Exception:
        payload = {}
    error_obj = payload.get("error") if isinstance(payload, dict) else {}
    if isinstance(error_obj, dict):
        message = str(error_obj.get("message") or "").strip()
        code = error_obj.get("code")
        subcode = error_obj.get("error_subcode")
        parts = [p for p in [f"code={code}" if code is not None else "", f"subcode={subcode}" if subcode is not None else "", message] if p]
        return " | ".join(parts)
    return ""


def _fetch_insights_rows(
    *,
    asset_id: str,
    platform: str,
    metrics: list[str],
    token: str,
    api_version: str,
    since: date,
    until: date,
) -> tuple[list[dict[str, Any]], list[str]]:
    if not metrics:
        return [], []

    url = f"https://graph.facebook.com/{api_version}/{asset_id}/insights"
    base_params = {
        "access_token": token,
        "period": "day",
        "since": since.isoformat(),
        "until": until.isoformat(),
        "limit": 200,
    }

    def fetch_for_metrics(metric_list: list[str]) -> list[dict[str, Any]]:
        params = {**base_params, "metric": ",".join(metric_list)}
        return fetch_all(url, params, sleep_sec=0.05)

    warnings: list[str] = []
    payload_rows: list[dict[str, Any]] = []

    try:
        payload_rows = fetch_for_metrics(metrics)
    except requests.HTTPError as err:
        status = getattr(getattr(err, "response", None), "status_code", None)
        detail = _http_error_detail(err)
        if status not in RETRIABLE_STATUS:
            raise
        if len(metrics) == 1:
            msg = f"Skipping {platform} {asset_id}, metric {metrics[0]} returned Meta API {status}. {detail}"
            warnings.append(msg)
            print(msg)
            return [], warnings

        for metric in metrics:
            try:
                payload_rows.extend(fetch_for_metrics([metric]))
            except requests.HTTPError as metric_err:
                metric_status = getattr(getattr(metric_err, "response", None), "status_code", None)
                metric_detail = _http_error_detail(metric_err)
                if metric_status in RETRIABLE_STATUS:
                    msg = (
                        f"Skipping metric {metric} for {platform} {asset_id} "
                        f"due to Meta API {metric_status}. {metric_detail}"
                    )
                    warnings.append(msg)
                    print(msg)
                    continue
                raise

    rows: list[dict[str, Any]] = []
    now_ts = pd.Timestamp.utcnow()
    for item in payload_rows:
        metric_name = str(item.get("name") or "").strip()
        period = str(item.get("period") or "day").strip() or "day"
        values = item.get("values") or []
        for value_item in values:
            raw_value = value_item.get("value")
            end_time = value_item.get("end_time")
            metric_date = _to_day(end_time)
            rows.append(
                {
                    "platform": platform,
                    "asset_id": asset_id,
                    "metric_name": metric_name,
                    "period": period,
                    "metric_date": metric_date,
                    "end_time": end_time,
                    "metric_value_num": parse_num(raw_value) if isinstance(raw_value, (int, float, str)) else None,
                    "metric_value_json": _safe_json(raw_value),
                    "window_since": since.isoformat(),
                    "window_until": until.isoformat(),
                    "extracted_at": now_ts,
                }
            )

    return rows, warnings


def _autodiscover_page_and_ig_ids(token: str, api_version: str) -> tuple[list[str], list[str]]:
    url = f"https://graph.facebook.com/{api_version}/me/accounts"
    params = {
        "access_token": token,
        "fields": "id,name,instagram_business_account{id,username}",
        "limit": 200,
    }
    try:
        rows = fetch_all(url, params, sleep_sec=0.05)
    except requests.HTTPError as err:
        status = getattr(getattr(err, "response", None), "status_code", None)
        detail = _http_error_detail(err)
        if status in RETRIABLE_STATUS:
            print(f"Organic autodiscovery skipped due to Meta API {status} on /me/accounts. {detail}")
            return [], []
        raise

    page_ids: list[str] = []
    ig_ids: list[str] = []
    for row in rows:
        page_id = str(row.get("id") or "").strip()
        if page_id:
            page_ids.append(page_id)

        ig_info = row.get("instagram_business_account") or {}
        ig_id = str(ig_info.get("id") or "").strip()
        if ig_id:
            ig_ids.append(ig_id)

    # Keep order but remove duplicates.
    page_ids = list(dict.fromkeys(page_ids))
    ig_ids = list(dict.fromkeys(ig_ids))
    return page_ids, ig_ids


def main(days: int = 1) -> None:
    load_env()
    env = require_env(["META_ACCESS_TOKEN"])
    token = env["META_ACCESS_TOKEN"]
    api_version = os.getenv("META_API_VERSION", "v24.0")

    page_ids = _split_csv(os.getenv("META_ORGANIC_PAGE_IDS", ""))
    ig_user_ids = _split_csv(os.getenv("META_ORGANIC_IG_USER_IDS", ""))
    autodiscover_enabled = os.getenv("META_ORGANIC_AUTODISCOVER_IDS", "true").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }

    if autodiscover_enabled and not page_ids and not ig_user_ids:
        discovered_pages, discovered_igs = _autodiscover_page_and_ig_ids(token, api_version)
        page_ids = discovered_pages
        ig_user_ids = discovered_igs
        if page_ids or ig_user_ids:
            print(
                "Organic IDs autodiscovered from /me/accounts: "
                f"{len(page_ids)} pages, {len(ig_user_ids)} IG accounts."
            )

    if not page_ids and not ig_user_ids:
        print(
            "Skipping organic extraction: no Page/IG IDs configured or discovered. "
            "Set META_ORGANIC_PAGE_IDS / META_ORGANIC_IG_USER_IDS (or enable autodiscovery)."
        )
        return

    page_metrics = _split_csv(os.getenv("META_ORGANIC_PAGE_METRICS", DEFAULT_PAGE_METRICS))
    ig_metrics = _split_csv(os.getenv("META_ORGANIC_IG_METRICS", DEFAULT_IG_METRICS))
    since, until = _date_window(days)

    all_rows: list[dict[str, Any]] = []
    all_warnings: list[str] = []

    for page_id in page_ids:
        rows, warns = _fetch_insights_rows(
            asset_id=page_id,
            platform="facebook_page",
            metrics=page_metrics,
            token=token,
            api_version=api_version,
            since=since,
            until=until,
        )
        all_rows.extend(rows)
        all_warnings.extend(warns)

    for ig_user_id in ig_user_ids:
        rows, warns = _fetch_insights_rows(
            asset_id=ig_user_id,
            platform="instagram_account",
            metrics=ig_metrics,
            token=token,
            api_version=api_version,
            since=since,
            until=until,
        )
        all_rows.extend(rows)
        all_warnings.extend(warns)

    if not all_rows:
        print(
            "No organic insights rows returned for the requested window "
            f"({since.isoformat()}..{until.isoformat()})."
        )
        return

    df = pd.DataFrame(all_rows)
    out_file = bronze_dir("meta_organic_daily") / f"meta_organic_daily_{since.isoformat()}_{until.isoformat()}_{now_tag()}.parquet"
    write_parquet(df, out_file)
    print(
        f"Saved {len(df)} organic insight rows to {out_file} "
        f"(window {since.isoformat()}..{until.isoformat()})."
    )
    if all_warnings:
        print(f"Organic extraction warnings: {len(all_warnings)}")


if __name__ == "__main__":
    main()
