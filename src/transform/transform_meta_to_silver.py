from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
from urllib.parse import urlparse

import pandas as pd
import requests

from src.utils.common import ROOT_DIR, bronze_dir, silver_dir, write_parquet


def _pick_image_ext(url: str, content_type: str | None) -> str:
    ctype = (content_type or "").lower()
    if "png" in ctype:
        return ".png"
    if "webp" in ctype:
        return ".webp"
    if "gif" in ctype:
        return ".gif"
    if "jpeg" in ctype or "jpg" in ctype:
        return ".jpg"
    path = urlparse(url).path.lower()
    for ext in (".png", ".webp", ".gif", ".jpg", ".jpeg"):
        if path.endswith(ext):
            return ".jpg" if ext == ".jpeg" else ext
    return ".jpg"


def _cache_ad_images_local(df: pd.DataFrame) -> pd.DataFrame:
    if "image_url" not in df.columns or "ad_id" not in df.columns:
        return df

    cache_dir = ROOT_DIR / "data" / "gold" / "exports" / "ad_images"
    cache_dir.mkdir(parents=True, exist_ok=True)

    df = df.copy()
    local_map: dict[str, str] = {}
    pairs = (
        df[["ad_id", "image_url"]]
        .dropna()
        .drop_duplicates()
        .itertuples(index=False, name=None)
    )

    session = requests.Session()
    session.headers.update({"User-Agent": "facebook-ads-bi/1.0"})

    for ad_id_raw, image_url_raw in pairs:
        ad_id = str(ad_id_raw or "").strip()
        image_url = str(image_url_raw or "").strip()
        if not ad_id or not image_url or not image_url.startswith("http"):
            continue

        img_hash = hashlib.sha1(image_url.encode("utf-8")).hexdigest()[:12]
        base_name = f"{ad_id}_{img_hash}"

        existing = next(cache_dir.glob(f"{base_name}.*"), None)
        if existing:
            rel = Path("..") / "data" / "gold" / "exports" / "ad_images" / existing.name
            local_map[(ad_id, image_url)] = rel.as_posix()
            continue

        try:
            resp = session.get(image_url, timeout=25)
            if resp.status_code != 200 or not resp.content:
                continue
            ext = _pick_image_ext(image_url, resp.headers.get("Content-Type"))
            out_file = cache_dir / f"{base_name}{ext}"
            out_file.write_bytes(resp.content)
            rel = Path("..") / "data" / "gold" / "exports" / "ad_images" / out_file.name
            local_map[(ad_id, image_url)] = rel.as_posix()
        except Exception:
            continue

    if not local_map:
        return df

    def _safe_str(value: object) -> str:
        if pd.isna(value):
            return ""
        return str(value).strip()

    def map_local(row: pd.Series) -> str:
        ad_id = _safe_str(row.get("ad_id"))
        image_url = _safe_str(row.get("image_url"))
        key = (ad_id, image_url)
        return local_map.get(key, image_url)

    df["image_url"] = df.apply(map_local, axis=1)
    return df


def _build_meta_campaign_metrics_daily() -> None:
    files = sorted(bronze_dir("meta_campaign_daily").glob("*.parquet"))
    if not files:
        print("No bronze meta campaign files found.")
        return

    df = pd.concat((pd.read_parquet(f) for f in files), ignore_index=True)
    if df.empty:
        print("Bronze meta campaign files are empty.")
        return

    df["date_start"] = pd.to_datetime(df["date_start"], errors="coerce").dt.date
    df["date_stop"] = pd.to_datetime(df["date_stop"], errors="coerce").dt.date
    df["extracted_at"] = pd.to_datetime(df["extracted_at"], errors="coerce")

    for col in ["impressions", "reach"]:
        df[col] = pd.to_numeric(df[col], errors="coerce").astype("Int64")

    for col in ["frequency", "spend"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    required_key = ["date_start", "ad_account_id", "campaign_id"]
    df = df.dropna(subset=required_key)

    # Avoid spend duplication when both campaign-level and ad-level extracts coexist:
    # if ad-level exists for a given (date_start, ad_account_id, campaign_id),
    # drop campaign-level rows for that same key and keep ad-level only.
    if "ad_id" in df.columns:
        df["ad_id"] = df["ad_id"].astype("string")
        has_ad = df["ad_id"].notna() & (df["ad_id"].str.strip() != "")
        df_ad = df[has_ad].copy()
        df_campaign = df[~has_ad].copy()

        if not df_ad.empty and not df_campaign.empty:
            ad_keys = (
                df_ad[["date_start", "ad_account_id", "campaign_id"]]
                .drop_duplicates()
                .assign(_has_ad=1)
            )
            df_campaign = df_campaign.merge(
                ad_keys,
                on=["date_start", "ad_account_id", "campaign_id"],
                how="left",
            )
            df_campaign = df_campaign[df_campaign["_has_ad"].isna()].drop(columns=["_has_ad"])

        df = pd.concat([df_ad, df_campaign], ignore_index=True)
        df["_entity_id"] = df["ad_id"].fillna(df["campaign_id"].astype("string"))
    else:
        df["_entity_id"] = df["campaign_id"].astype("string")

    dedupe_key = ["date_start", "ad_account_id", "_entity_id"]
    if "image_url" not in df.columns:
        df["image_url"] = ""
    # Keep the original Meta URL separately. The local cache is useful for
    # resilience, but reports should prefer the higher-resolution source URL.
    df["image_url_meta"] = df["image_url"].astype("string").fillna("").str.strip()

    # Keep latest metrics by entity/day, but preserve a non-empty image_url if one
    # existed in any snapshot for the same dedupe key.
    df_latest = df.sort_values("extracted_at").drop_duplicates(subset=dedupe_key, keep="last")

    df_with_image = df[df["image_url"].astype("string").str.strip().ne("")].copy()
    if not df_with_image.empty:
        df_img = (
            df_with_image.sort_values("extracted_at")
            .drop_duplicates(subset=dedupe_key, keep="last")[dedupe_key + ["image_url"]]
            .rename(columns={"image_url": "_image_url_best"})
        )
        df_latest = df_latest.merge(df_img, on=dedupe_key, how="left")
        df_latest["image_url"] = (
            df_latest["image_url"]
            .astype("string")
            .str.strip()
            .where(df_latest["image_url"].astype("string").str.strip().ne(""), df_latest["_image_url_best"])
            .fillna("")
        )
        df_latest = df_latest.drop(columns=["_image_url_best"])

    df = df_latest.drop(columns=["_entity_id"])
    df = _cache_ad_images_local(df)

    out_file = silver_dir("meta_campaign_metrics_daily", "meta_campaign_metrics_daily.parquet")
    write_parquet(df, out_file)
    print(f"Silver meta metrics written: {len(df)} rows -> {out_file}")


def _build_meta_campaign_age_daily() -> None:
    files = sorted(bronze_dir("meta_campaign_age_daily").glob("*.parquet"))
    if not files:
        print("No bronze campaign age files found.")
        return

    df = pd.concat((pd.read_parquet(f) for f in files), ignore_index=True)
    if df.empty:
        print("Bronze campaign age files are empty.")
        return

    for required in [
        "date_start",
        "date_stop",
        "ad_account_id",
        "campaign_id",
        "campaign_name",
        "adset_id",
        "adset_name",
        "ad_id",
        "ad_name",
        "age",
        "impressions",
        "reach",
        "clicks",
        "spend",
        "actions",
        "cost_per_action_type",
        "window_since",
        "window_until",
        "extracted_at",
    ]:
        if required not in df.columns:
            df[required] = None

    df["date_start"] = pd.to_datetime(df["date_start"], errors="coerce").dt.date
    df["date_stop"] = pd.to_datetime(df["date_stop"], errors="coerce").dt.date
    df["extracted_at"] = pd.to_datetime(df["extracted_at"], errors="coerce")
    df["age"] = df["age"].astype("string").str.strip()
    df["impressions"] = pd.to_numeric(df["impressions"], errors="coerce").astype("Int64")
    df["reach"] = pd.to_numeric(df["reach"], errors="coerce").astype("Int64")
    df["clicks"] = pd.to_numeric(df["clicks"], errors="coerce").astype("Int64")
    df["spend"] = pd.to_numeric(df["spend"], errors="coerce")
    df["actions"] = df["actions"].astype("string")
    df["cost_per_action_type"] = df["cost_per_action_type"].astype("string")

    df = df.dropna(subset=["date_start", "ad_account_id", "campaign_id", "age"])
    if "ad_id" in df.columns:
        df["ad_id"] = df["ad_id"].astype("string")
        has_ad = df["ad_id"].notna() & (df["ad_id"].str.strip() != "")
        df_ad = df[has_ad].copy()
        df_campaign = df[~has_ad].copy()

        # Avoid duplication when older campaign-level snapshots coexist with newer ad-level snapshots.
        if not df_ad.empty and not df_campaign.empty:
            ad_keys = (
                df_ad[["date_start", "ad_account_id", "campaign_id", "age"]]
                .drop_duplicates()
                .assign(_has_ad=1)
            )
            df_campaign = df_campaign.merge(
                ad_keys,
                on=["date_start", "ad_account_id", "campaign_id", "age"],
                how="left",
            )
            df_campaign = df_campaign[df_campaign["_has_ad"].isna()].drop(columns=["_has_ad"])

        df = pd.concat([df_ad, df_campaign], ignore_index=True)

    dedupe_key = ["date_start", "ad_account_id", "campaign_id", "age", "ad_id"]
    df = df.sort_values("extracted_at").drop_duplicates(subset=dedupe_key, keep="last")

    out_file = silver_dir("meta_campaign_age_daily", "meta_campaign_age_daily.parquet")
    write_parquet(df, out_file)
    print(f"Silver campaign age metrics written: {len(df)} rows -> {out_file}")


def _build_meta_organic_daily() -> None:
    files = sorted(bronze_dir("meta_organic_daily").glob("*.parquet"))
    if not files:
        print("No bronze organic insight files found.")
        return

    df = pd.concat((pd.read_parquet(f) for f in files), ignore_index=True)
    if df.empty:
        print("Bronze organic insight files are empty.")
        return

    for required in [
        "platform",
        "asset_id",
        "metric_name",
        "period",
        "metric_date",
        "end_time",
        "metric_value_num",
        "metric_value_json",
        "window_since",
        "window_until",
        "extracted_at",
    ]:
        if required not in df.columns:
            df[required] = None

    df["metric_date"] = pd.to_datetime(df["metric_date"], errors="coerce").dt.date
    if df["metric_date"].isna().all():
        df["metric_date"] = pd.to_datetime(df["end_time"], errors="coerce").dt.date
    df["extracted_at"] = pd.to_datetime(df["extracted_at"], errors="coerce")
    df["metric_value_num"] = pd.to_numeric(df["metric_value_num"], errors="coerce")
    df["platform"] = df["platform"].astype("string").str.strip()
    df["asset_id"] = df["asset_id"].astype("string").str.strip()
    df["metric_name"] = df["metric_name"].astype("string").str.strip()
    df["period"] = df["period"].astype("string").str.strip().replace("", "day")
    df["metric_value_json"] = df["metric_value_json"].astype("string")

    df = df.dropna(subset=["platform", "asset_id", "metric_name", "metric_date"])
    dedupe_key = ["platform", "asset_id", "metric_name", "metric_date", "period"]
    df = df.sort_values("extracted_at").drop_duplicates(subset=dedupe_key, keep="last")

    out_file = silver_dir("meta_organic_daily", "meta_organic_daily.parquet")
    write_parquet(df, out_file)
    print(f"Silver organic metrics written: {len(df)} rows -> {out_file}")


def _standardize_leads() -> None:
    leads_dir = bronze_dir("leads_raw")
    files = sorted(leads_dir.rglob("*.xlsx")) + sorted(leads_dir.rglob("*.csv"))
    rd_dir = bronze_dir("rdstation_contacts")
    rd_files = sorted(rd_dir.glob("*.parquet"))
    if not files and not rd_files:
        print("No raw leads files found (manual or RD). Skipping leads transform.")
        return

    def norm_text(value: object) -> str:
        return str(value or "").strip()

    def norm_email(value: object) -> str:
        return norm_text(value).lower()

    def norm_phone(value: object) -> str:
        raw = norm_text(value)
        return re.sub(r"\D+", "", raw)

    def norm_meta_id(value: object) -> str:
        raw = norm_text(value)
        if ":" in raw:
            raw = raw.split(":", 1)[1]
        return raw

    def build_lead_uid(email_norm: str, phone_norm: str, lead_id: str, source_file: str) -> str:
        base = email_norm or phone_norm or lead_id or source_file
        return hashlib.sha1(base.encode("utf-8")).hexdigest()[:20]

    def source_tag_for_file(file_path):
        try:
            rel = file_path.relative_to(leads_dir)
            if rel.parts and len(rel.parts) > 1:
                return rel.parts[0].strip().lower()
        except ValueError:
            pass
        return "geral"

    def extract_city_value(df_raw: pd.DataFrame) -> pd.Series:
        city_candidates = []
        for col in df_raw.columns:
            c = str(col).strip().lower()
            if "cidade" in c:
                city_candidates.append(col)
        if "cidade" in df_raw.columns:
            city_candidates.insert(0, "cidade")
        if "city" in df_raw.columns:
            city_candidates.insert(0, "city")

        if not city_candidates:
            return pd.Series([None] * len(df_raw), index=df_raw.index, dtype="object")

        city_series = pd.Series([None] * len(df_raw), index=df_raw.index, dtype="object")
        for col in city_candidates:
            values = df_raw[col].astype("string").str.strip()
            missing = city_series.isna() | (city_series.astype("string").str.strip() == "")
            city_series.loc[missing] = values.loc[missing]
        return city_series

    frames: list[pd.DataFrame] = []
    for f in files:
        if f.suffix.lower() == ".xlsx":
            df = pd.read_excel(f)
        else:
            # Meta exports can be tab-separated even with .csv extension.
            read_ok = False
            last_err: Exception | None = None
            for enc in ("utf-8", "utf-8-sig", "utf-16", "latin1"):
                try:
                    df = pd.read_csv(f, sep=None, engine="python", encoding=enc)
                    read_ok = True
                    break
                except Exception as err:  # noqa: BLE001
                    last_err = err
            if not read_ok:
                raise RuntimeError(f"Failed to read CSV leads file: {f} -> {last_err}") from last_err

        # Alguns CSVs da Meta vêm com BOM no primeiro cabeçalho ("\ufeffid").
        # Remover o BOM é essencial para não perder o lead_id_meta.
        df.columns = [str(c).lstrip("\ufeff").strip().lower() for c in df.columns]

        rename_map = {
            "id": "lead_id_meta",
            "created_time": "created_time",
            "ad_id": "ad_id",
            "ad_name": "ad_name",
            "adset_id": "adset_id",
            "adset_name": "adset_name",
            "campaign_id": "campaign_id",
            "campaign_name": "campaign_name",
            "form_id": "form_id",
            "form_name": "form_name",
            "platform": "platform",
            "is_organic": "is_organic",
            "lead_status": "lead_status",
            "ad_account_id": "ad_account_id",
            "ad_account_name": "ad_account_name",
            "nome": "nome",
            "nome completo": "nome",
            "name": "nome",
            "full_name": "nome",
            "full name": "nome",
            "email": "email",
            "telefone": "telefone",
            "phone": "telefone",
            "phone_number": "telefone",
            "phone number": "telefone",
            "data": "created_time",
            "data_lead": "created_time",
            "campanha": "campaign_name",
            "campaign": "campaign_name",
        }
        cols = {c: rename_map[c] for c in df.columns if c in rename_map}
        df = df.rename(columns=cols)

        def parse_embedded_answers(value: object) -> dict[str, object]:
            if isinstance(value, dict):
                payload = value
            else:
                try:
                    payload = json.loads(str(value or "{}"))
                except (TypeError, ValueError, json.JSONDecodeError):
                    return {}
            if not isinstance(payload, dict):
                return {}
            # O snapshot da Meta pode trazer answers_json como um objeto
            # embrulhado dentro de outro answers_json, além de field_data_json.
            nested = payload.get("answers_json")
            if isinstance(nested, str):
                try:
                    nested = json.loads(nested)
                except (TypeError, ValueError, json.JSONDecodeError):
                    nested = {}
            if isinstance(nested, dict):
                payload = {**payload, **nested}
            fields = payload.get("field_data_json")
            if isinstance(fields, str):
                try:
                    fields = json.loads(fields)
                except (TypeError, ValueError, json.JSONDecodeError):
                    fields = []
            if isinstance(fields, list):
                for field in fields:
                    if not isinstance(field, dict) or not field.get("name"):
                        continue
                    values = field.get("values") or []
                    if values and not payload.get(field["name"]):
                        payload[field["name"]] = values[0]
            return payload

        embedded = df["answers_json"].map(parse_embedded_answers) if "answers_json" in df.columns else pd.Series([{}] * len(df), index=df.index)

        def first_embedded(*keys: str) -> pd.Series:
            return embedded.map(lambda item: next((item.get(key) for key in keys if item.get(key) not in (None, "")), None))

        # Preenche campos que ficam dentro de answers_json nos exports da Meta.
        for target, keys in {
            "nome": ("nome", "nome_completo", "full_name", "name"),
            "email": ("email", "e-mail"),
            "telefone": ("telefone", "phone", "phone_number", "telefone_completo"),
            "cidade_atendimento": ("cidade_atendimento", "cidade", "city", "idcity"),
        }.items():
            embedded_value = first_embedded(*keys)
            if target not in df.columns:
                df[target] = embedded_value
            else:
                current = df[target].astype("string").fillna("").str.strip()
                df[target] = df[target].where(current != "", embedded_value)

        if "answers_json" in df.columns:
            df["answers_json"] = embedded.map(lambda item: json.dumps(item, ensure_ascii=False))

        for required in [
            "lead_id_meta",
            "created_time",
            "nome",
            "email",
            "telefone",
            "campaign_id",
            "campaign_name",
            "adset_id",
            "adset_name",
            "ad_id",
            "ad_name",
            "form_id",
            "form_name",
            "platform",
            "is_organic",
            "lead_status",
            "ad_account_id",
            "ad_account_name",
        ]:
            if required not in df.columns:
                df[required] = None

        known_cols = {
            "lead_id_meta",
            "created_time",
            "nome",
            "email",
            "telefone",
            "campaign_id",
            "campaign_name",
            "adset_id",
            "adset_name",
            "ad_id",
            "ad_name",
            "form_id",
            "form_name",
            "platform",
            "is_organic",
            "lead_status",
            "ad_account_id",
            "ad_account_name",
            "cidade_atendimento",
        }
        df["cidade_atendimento"] = extract_city_value(df)
        question_cols = [c for c in df.columns if c not in known_cols]
        if question_cols:
            df["answers_json"] = df[question_cols].apply(
                lambda row: json.dumps(
                    {k: (None if pd.isna(v) else str(v)) for k, v in row.to_dict().items()},
                    ensure_ascii=False,
                ),
                axis=1,
            )
        else:
            df["answers_json"] = "{}"

        df["created_time"] = pd.to_datetime(df["created_time"], errors="coerce")
        df["date_lead"] = df["created_time"].dt.date

        df["email_norm"] = df["email"].map(norm_email)
        df["phone_norm"] = df["telefone"].map(norm_phone)
        df["lead_id_meta"] = df["lead_id_meta"].map(norm_text)
        df["campaign_id"] = df["campaign_id"].map(norm_meta_id)
        df["adset_id"] = df["adset_id"].map(norm_meta_id)
        df["ad_id"] = df["ad_id"].map(norm_meta_id)
        df["form_id"] = df["form_id"].map(norm_meta_id)

        df["source_file"] = f.name
        df["source_tag"] = source_tag_for_file(f)
        df["tag_consorcio_form"] = (
            df["source_tag"].astype("string").str.contains("consorcio", case=False, na=False)
            | df["campaign_name"].astype("string").str.contains("consor", case=False, na=False)
            | df["form_name"].astype("string").str.contains("consor", case=False, na=False)
        )

        df["lead_uid"] = df.apply(
            lambda r: build_lead_uid(
                norm_text(r.get("email_norm")),
                norm_text(r.get("phone_norm")),
                norm_text(r.get("lead_id_meta")),
                norm_text(r.get("source_file")),
            ),
            axis=1,
        )
        df["consentimento_contato"] = df["lead_status"].astype("string").str.lower().isin(["complete"])

        df = df[
            [
                "lead_uid",
                "lead_id_meta",
                "created_time",
                "date_lead",
                "nome",
                "email",
                "email_norm",
                "telefone",
                "phone_norm",
                "campaign_id",
                "campaign_name",
                "adset_id",
                "adset_name",
                "ad_id",
                "ad_name",
                "form_id",
                "form_name",
                "platform",
                "is_organic",
                "lead_status",
                "ad_account_id",
                "ad_account_name",
                "cidade_atendimento",
                "consentimento_contato",
                "tag_consorcio_form",
                "source_tag",
                "answers_json",
                "source_file",
            ]
        ]
        frames.append(df)

    for f in rd_files:
        rd = pd.read_parquet(f)
        if rd.empty:
            continue

        for required in [
            "rd_contact_id",
            "created_at",
            "name",
            "email",
            "phone",
            "mobile_phone",
            "city",
            "lifecycle_stage",
            "tags_json",
            "custom_fields_json",
        ]:
            if required not in rd.columns:
                rd[required] = None

        def parse_json_or_default(value: object, default: object) -> object:
            if value in (None, ""):
                return default
            try:
                return json.loads(str(value))
            except Exception:
                return default

        rd["lead_id_meta"] = rd["rd_contact_id"].map(norm_text)
        rd["created_time"] = pd.to_datetime(rd["created_at"], errors="coerce")
        rd["date_lead"] = rd["created_time"].dt.date
        rd["nome"] = rd["name"].map(norm_text)
        rd["email"] = rd["email"].map(norm_text)
        rd["telefone"] = rd["mobile_phone"].where(rd["mobile_phone"].notna(), rd["phone"]).map(norm_text)
        rd["email_norm"] = rd["email"].map(norm_email)
        rd["phone_norm"] = rd["telefone"].map(norm_phone)
        rd["campaign_id"] = None
        rd["campaign_name"] = None
        rd["adset_id"] = None
        rd["adset_name"] = None
        rd["ad_id"] = None
        rd["ad_name"] = None
        rd["form_id"] = None
        rd["form_name"] = "RD Station API"
        rd["platform"] = "rdstation"
        rd["is_organic"] = None
        rd["lead_status"] = rd["lifecycle_stage"].map(norm_text)
        rd["ad_account_id"] = None
        rd["ad_account_name"] = None
        rd["cidade_atendimento"] = rd["city"].map(norm_text)
        rd["consentimento_contato"] = (rd["email_norm"].astype(str).str.strip() != "") | (rd["phone_norm"].astype(str).str.strip() != "")
        rd["source_tag"] = "rdstation"
        rd["source_file"] = f.name

        tags_series = rd["tags_json"].map(lambda v: parse_json_or_default(v, []))
        custom_series = rd["custom_fields_json"].map(lambda v: parse_json_or_default(v, {}))
        rd["tag_consorcio_form"] = tags_series.map(
            lambda tags: any("consor" in str(t).lower() for t in (tags if isinstance(tags, list) else []))
        )
        rd["answers_json"] = [
            json.dumps(
                {
                    "rd_tags": tags if isinstance(tags, list) else [],
                    "rd_custom_fields": cf if isinstance(cf, dict) else {},
                },
                ensure_ascii=False,
            )
            for tags, cf in zip(tags_series, custom_series, strict=False)
        ]

        rd["lead_uid"] = rd.apply(
            lambda r: build_lead_uid(
                norm_text(r.get("email_norm")),
                norm_text(r.get("phone_norm")),
                norm_text(r.get("lead_id_meta")),
                norm_text(r.get("source_file")),
            ),
            axis=1,
        )

        rd = rd[
            [
                "lead_uid",
                "lead_id_meta",
                "created_time",
                "date_lead",
                "nome",
                "email",
                "email_norm",
                "telefone",
                "phone_norm",
                "campaign_id",
                "campaign_name",
                "adset_id",
                "adset_name",
                "ad_id",
                "ad_name",
                "form_id",
                "form_name",
                "platform",
                "is_organic",
                "lead_status",
                "ad_account_id",
                "ad_account_name",
                "cidade_atendimento",
                "consentimento_contato",
                "tag_consorcio_form",
                "source_tag",
                "answers_json",
                "source_file",
            ]
        ]
        frames.append(rd)

    if not frames:
        print("No leads rows found after parsing manual files and RD snapshots.")
        return

    leads_events = pd.concat(frames, ignore_index=True)
    leads_events = leads_events.sort_values(["created_time", "source_file"], na_position="last")

    leads_events["contact_key"] = leads_events["email_norm"]
    empty_email = leads_events["contact_key"].isna() | (leads_events["contact_key"].astype(str).str.strip() == "")
    leads_events.loc[empty_email, "contact_key"] = leads_events.loc[empty_email, "phone_norm"]
    empty_contact = leads_events["contact_key"].isna() | (leads_events["contact_key"].astype(str).str.strip() == "")
    leads_events.loc[empty_contact, "contact_key"] = leads_events.loc[empty_contact, "lead_uid"]

    leads_master = (
        leads_events.sort_values("created_time")
        .groupby("contact_key", as_index=False)
        .agg(
            lead_contact_id=("contact_key", "first"),
            email_norm=("email_norm", "max"),
            phone_norm=("phone_norm", "max"),
            nome_ultimo=("nome", "last"),
            cidade_ultima=("cidade_atendimento", "last"),
            primeiro_lead_em=("created_time", "min"),
            ultimo_lead_em=("created_time", "max"),
            total_leads=("lead_uid", "count"),
            tag_consorcio_form=("tag_consorcio_form", "max"),
            ultimo_campaign_id=("campaign_id", "last"),
            ultimo_campaign_name=("campaign_name", "last"),
            ultimo_adset_id=("adset_id", "last"),
            ultimo_adset_name=("adset_name", "last"),
            ultimo_ad_id=("ad_id", "last"),
            ultimo_ad_name=("ad_name", "last"),
            ultima_origem_arquivo=("source_file", "last"),
        )
    )

    events_file = silver_dir("leads", "leads.parquet")
    master_file = silver_dir("leads", "leads_master.parquet")
    write_parquet(leads_events, events_file)
    write_parquet(leads_master, master_file)
    print(f"Silver leads events written: {len(leads_events)} rows -> {events_file}")
    print(f"Silver leads master written: {len(leads_master)} rows -> {master_file}")


def main() -> None:
    _build_meta_campaign_metrics_daily()
    _build_meta_campaign_age_daily()
    _build_meta_organic_daily()
    _standardize_leads()


if __name__ == "__main__":
    main()
