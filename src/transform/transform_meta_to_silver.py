from __future__ import annotations

import hashlib
import json
import re

import pandas as pd

from src.utils.common import bronze_dir, silver_dir, write_parquet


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
    df = df.sort_values("extracted_at").drop_duplicates(subset=dedupe_key, keep="last")
    df = df.drop(columns=["_entity_id"])

    out_file = silver_dir("meta_campaign_metrics_daily", "meta_campaign_metrics_daily.parquet")
    write_parquet(df, out_file)
    print(f"Silver meta metrics written: {len(df)} rows -> {out_file}")


def _standardize_leads() -> None:
    leads_dir = bronze_dir("leads_raw")
    files = sorted(leads_dir.rglob("*.xlsx")) + sorted(leads_dir.rglob("*.csv"))
    if not files:
        print("No raw leads files found. Skipping leads transform.")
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

        df.columns = [str(c).strip().lower() for c in df.columns]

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
                "cidade_atendimento",
                "consentimento_contato",
                "tag_consorcio_form",
                "source_tag",
                "answers_json",
                "source_file",
            ]
        ]
        frames.append(df)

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
    _standardize_leads()


if __name__ == "__main__":
    main()
