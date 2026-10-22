from __future__ import annotations

"""Retrieve Meta Lead Ads leads for one ad account.

The account scope is enforced by discovering lead forms only from ads that belong
to the selected ad account. The raw API payload is persisted separately so new
Meta fields can be recovered later without another API call.
"""

import argparse
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd
import requests

from src.utils.common import bronze_dir, ensure_dir, load_env, now_tag, require_env, write_parquet


DEFAULT_ACCOUNT_ID = ""
DEFAULT_ACCOUNT_NAME = ""
LEAD_FIELDS = ",".join(
    [
        "id",
        "created_time",
        "field_data",
        "ad_id",
        "ad_name",
        "adset_id",
        "adset_name",
        "campaign_id",
        "campaign_name",
        "form_id",
        "is_organic",
        "platform",
        "retailer_item_id",
        "partner_name",
        "custom_disclaimer_responses",
    ]
)


def _parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--account-id", default=os.getenv("META_LEADS_ACCOUNT_ID", DEFAULT_ACCOUNT_ID))
    parser.add_argument("--account-name", default=os.getenv("META_LEADS_ACCOUNT_NAME", DEFAULT_ACCOUNT_NAME))
    parser.add_argument(
        "--all-accounts",
        action="store_true",
        help="Busca as demais contas do último snapshot de contas Meta, sem expor seus nomes.",
    )
    parser.add_argument("--since", help="Optional ISO date, inclusive")
    parser.add_argument("--until", help="Optional ISO date, inclusive")
    return parser.parse_args()


def _get_all(
    session: requests.Session,
    url: str,
    params: dict[str, Any],
    token: str,
) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    next_url = url
    next_params = {**params, "access_token": token}

    while next_url:
        for attempt in range(4):
            response = session.get(next_url, params=next_params, timeout=60)
            if response.status_code != 429:
                break
            time.sleep(2**attempt)
        response.raise_for_status()

        payload = response.json()
        api_error = payload.get("error")
        if api_error:
            raise RuntimeError(
                f"Meta API error {api_error.get('code')}: {api_error.get('message')}"
            )
        rows.extend(payload.get("data", []))
        next_url = payload.get("paging", {}).get("next")
        next_params = {}

    return rows


def _field_data_to_answers(field_data: Any) -> dict[str, Any]:
    if not isinstance(field_data, list):
        return {}
    answers: dict[str, Any] = {}
    for item in field_data:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name") or "").strip()
        if not name:
            continue
        values = item.get("values")
        answers[name] = values[0] if isinstance(values, list) and len(values) == 1 else values
    return answers


def _date_matches(value: str | None, since: str | None, until: str | None) -> bool:
    if not value or not (since or until):
        return True
    day = value[:10]
    return not (since and day < since) and not (until and day > until)


def _latest_accounts() -> list[dict[str, str]]:
    files = sorted(bronze_dir("meta_adaccounts").glob("meta_adaccounts_*.parquet"))
    if not files:
        raise FileNotFoundError("Nenhum snapshot de contas Meta encontrado.")
    frame = pd.read_parquet(files[-1])
    rows: list[dict[str, str]] = []
    for row in frame.to_dict("records"):
        account_id = str(row.get("ad_account_id") or row.get("id") or "").strip()
        if account_id:
            rows.append({"id": account_id, "name": str(row.get("account_name") or account_id)})
    return rows


def _extract_account(
    session: requests.Session,
    base_url: str,
    token: str,
    account_id: str,
    account_name: str,
    since: str | None,
    until: str | None,
) -> tuple[list[dict[str, Any]], int, int]:
    """Extract one account, returning leads, ads scanned and forms found."""
    ads = _get_all(
        session,
        f"{base_url}/{account_id}/ads",
        {
            "fields": "id,name,status,campaign{id,name},adset{id,name},creative{id,name,object_story_spec}",
            "limit": 100,
        },
        token,
    )

    form_ads: dict[str, set[str]] = {}
    ad_lookup: dict[str, dict[str, Any]] = {}
    for ad in ads:
        ad_id = str(ad.get("id") or "").strip()
        if not ad_id:
            continue
        ad_lookup[ad_id] = ad
        story = ((ad.get("creative") or {}).get("object_story_spec") or {})
        for story_key in ("link_data", "video_data", "photo_data", "template_data", "carousel_data"):
            story_data = story.get(story_key) or {}
            cta_value = ((story_data.get("call_to_action") or {}).get("value") or {})
            form_id = str(cta_value.get("lead_gen_form_id") or "").strip()
            if form_id:
                form_ads.setdefault(form_id, set()).add(ad_id)

    all_leads: list[dict[str, Any]] = []
    form_metadata: dict[str, dict[str, Any]] = {}
    for form_id, linked_ads in sorted(form_ads.items()):
        try:
            form_response = session.get(
                f"{base_url}/{form_id}",
                params={"fields": "id,name,page_id,status", "access_token": token},
                timeout=60,
            )
            form_response.raise_for_status()
            form_metadata[form_id] = form_response.json()
        except requests.RequestException:
            form_metadata[form_id] = {"id": form_id}
        leads = _get_all(
            session,
            f"{base_url}/{form_id}/leads",
            {"fields": LEAD_FIELDS, "limit": 100},
            token,
        )
        for lead in leads:
            if not _date_matches(lead.get("created_time"), since, until):
                continue
            item = dict(lead)
            item["account_id"] = account_id
            item["account_name"] = account_name
            item["discovered_from_ad_ids"] = sorted(linked_ads)
            item["form_metadata"] = form_metadata[form_id]
            item["_ad_lookup"] = ad_lookup
            all_leads.append(item)

    unique: dict[str, dict[str, Any]] = {}
    for lead in all_leads:
        lead_id = str(lead.get("id") or "").strip()
        if lead_id:
            unique[lead_id] = lead
    return list(unique.values()), len(ads), len(form_ads)


def _to_normalized_rows(leads: list[dict[str, Any]], extracted_at: str) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for lead in leads:
        answers = _field_data_to_answers(lead.get("field_data"))
        ad_lookup = lead.get("_ad_lookup") or {}
        ad = ad_lookup.get(str(lead.get("ad_id") or ""), {})
        campaign = ad.get("campaign") or {}
        adset = ad.get("adset") or {}
        form = lead.get("form_metadata") or {}
        rows.append(
            {
                "id": lead.get("id"), "created_time": lead.get("created_time"),
                "ad_id": lead.get("ad_id"), "ad_name": lead.get("ad_name") or ad.get("name"),
                "adset_id": lead.get("adset_id") or adset.get("id"),
                "adset_name": lead.get("adset_name") or adset.get("name"),
                "campaign_id": lead.get("campaign_id") or campaign.get("id"),
                "campaign_name": lead.get("campaign_name") or campaign.get("name"),
                "form_id": lead.get("form_id") or form.get("id"), "form_name": form.get("name"),
                "platform": lead.get("platform"), "is_organic": lead.get("is_organic"),
                "lead_status": None, "ad_account_id": lead.get("account_id"),
                "ad_account_name": lead.get("account_name"), "page_id": form.get("page_id"),
                "answers_json": json.dumps(answers, ensure_ascii=False),
                "field_data_json": json.dumps(lead.get("field_data") or [], ensure_ascii=False),
                "custom_disclaimer_responses_json": json.dumps(
                    lead.get("custom_disclaimer_responses") or [], ensure_ascii=False
                ),
                "retailer_item_id": lead.get("retailer_item_id"), "partner_name": lead.get("partner_name"),
                "source": "meta_api", "extracted_at": extracted_at,
            }
        )
    return rows


def main() -> None:
    load_env()
    args = _parse_args()
    if not args.all_accounts and not args.account_id:
        print("Lead Ads skipped: configure META_LEADS_ACCOUNT_ID or --account-id.")
        return
    env = require_env(["META_ACCESS_TOKEN"])
    token = env["META_ACCESS_TOKEN"]
    api_version = os.getenv("META_API_VERSION", "v24.0")
    base_url = f"https://graph.facebook.com/{api_version}"

    session = requests.Session()
    session.headers.update({"User-Agent": "facebook-ads-bi/1.0"})

    extracted_at = datetime.now(timezone.utc).isoformat()
    if args.all_accounts:
        accounts = [row for row in _latest_accounts() if row["id"] != args.account_id]
        # Additional clients are intentionally represented by ID only in the BI.
        account_jobs = [(row["id"], row["id"]) for row in accounts]
        output_dir = bronze_dir("leads_raw", "meta_all_accounts")
        raw_dir = bronze_dir("meta_leads", "all_accounts")
    else:
        account_jobs = [(args.account_id, args.account_name)]
        output_dir = bronze_dir("leads_raw", "configured_account")
        raw_dir = bronze_dir("meta_leads", "configured_account")

    all_leads: list[dict[str, Any]] = []
    ads_scanned = forms_found = 0
    for account_id, account_name in account_jobs:
        try:
            leads, ads_count, forms_count = _extract_account(
                session, base_url, token, account_id, account_name, args.since, args.until
            )
            all_leads.extend(leads)
            ads_scanned += ads_count
            forms_found += forms_count
            print(f"Account scanned: {account_id} · leads: {len(leads)}")
        except requests.HTTPError as err:
            print(f"Account skipped: {account_id} · {err}")

    # A shared form can be visible from more than one account. Keep one lead ID globally.
    unique: dict[str, dict[str, Any]] = {}
    for lead in all_leads:
        lead_id = str(lead.get("id") or "").strip()
        if lead_id:
            unique[lead_id] = lead
    all_leads = list(unique.values())

    raw_rows = [
        {
            "lead_id_meta": lead.get("id"),
            "account_id": args.account_id,
            "account_name": args.account_name,
            "form_id": lead.get("form_id") or (lead.get("form_metadata") or {}).get("id"),
            "form_name": (lead.get("form_metadata") or {}).get("name"),
            "page_id": (lead.get("form_metadata") or {}).get("page_id"),
            "created_time": lead.get("created_time"),
            "ad_id": lead.get("ad_id"),
            "adset_id": lead.get("adset_id"),
            "campaign_id": lead.get("campaign_id"),
            "extracted_at": extracted_at,
            "raw_json": json.dumps(lead, ensure_ascii=False),
        }
        for lead in all_leads
    ]
    raw_df = pd.DataFrame(raw_rows)
    raw_file = raw_dir / f"meta_leads_{now_tag()}.parquet"
    write_parquet(raw_df, raw_file)

    normalized_rows = _to_normalized_rows(all_leads, extracted_at)
    normalized_df = pd.DataFrame(normalized_rows)
    ensure_dir(output_dir)
    # Keep one canonical normalized snapshot. The raw layer is timestamped above;
    # overwriting this derived CSV prevents the daily job from duplicating the same
    # lead in the existing recursive leads transform.
    normalized_file = output_dir / "meta_leads.csv"
    normalized_df.to_csv(normalized_file, index=False, encoding="utf-8-sig")

    print(f"Accounts scanned: {len(account_jobs)}")
    print(f"Ads scanned: {ads_scanned}")
    print(f"Forms found: {forms_found}")
    print(f"Unique leads saved: {len(all_leads)}")
    print(f"Raw file: {raw_file}")
    print(f"Normalized file: {normalized_file}")


if __name__ == "__main__":
    main()
