from __future__ import annotations

from pathlib import Path

import duckdb

from src.utils.common import gold_dir, silver_dir, warehouse_db_path
from src.utils.account_names import canonical_account_name_sql


def build_gold_views(db_path: Path | None = None, exports_dir: Path | None = None) -> None:
    if db_path is None:
        db_path = warehouse_db_path()
    if exports_dir is None:
        exports_dir = gold_dir("exports")

    db_path.parent.mkdir(parents=True, exist_ok=True)
    exports_dir.mkdir(parents=True, exist_ok=True)

    metrics_file = silver_dir("meta_campaign_metrics_daily", "meta_campaign_metrics_daily.parquet")
    age_metrics_file = silver_dir("meta_campaign_age_daily", "meta_campaign_age_daily.parquet")
    organic_file = silver_dir("meta_organic_daily", "meta_organic_daily.parquet")
    leads_file = silver_dir("leads", "leads.parquet")
    leads_master_file = silver_dir("leads", "leads_master.parquet")
    adaccounts_dir = Path(__file__).resolve().parents[2] / "data" / "bronze" / "meta_adaccounts"
    adaccounts_files = sorted(adaccounts_dir.glob("*.parquet"), reverse=True)
    has_adaccounts = bool(adaccounts_files)
    adaccounts_glob = (adaccounts_dir / "*.parquet").as_posix()

    with duckdb.connect(str(db_path)) as con:
        con.execute(
            f"""
            CREATE OR REPLACE VIEW vw_meta_campaign_metrics_daily AS
            SELECT *
            FROM read_parquet('{metrics_file.as_posix()}');
            """
        )

        con.execute(
            """
            CREATE OR REPLACE VIEW vw_meta_account_daily AS
            SELECT
              CAST(date_start AS DATE) AS date,
              ad_account_id,
              SUM(spend) AS spend,
              SUM(impressions) AS impressions,
              SUM(reach) AS reach,
              CASE WHEN SUM(reach) > 0 THEN SUM(impressions) * 1.0 / SUM(reach) ELSE NULL END AS frequency
            FROM vw_meta_campaign_metrics_daily
            GROUP BY 1,2;
            """
        )

        con.execute(
            """
            CREATE OR REPLACE VIEW vw_meta_monthly AS
            SELECT
              date_trunc('month', CAST(date_start AS DATE)) AS month,
              ad_account_id,
              SUM(spend) AS spend,
              SUM(impressions) AS impressions,
              SUM(reach) AS reach,
              CASE WHEN SUM(reach) > 0 THEN SUM(impressions) * 1.0 / SUM(reach) ELSE NULL END AS frequency
            FROM vw_meta_campaign_metrics_daily
            GROUP BY 1,2;
            """
        )

        # DEV-05: Visão agregada diária por campanha para aceleração da Visão Geral e Campanhas Web
        con.execute(
            """
            CREATE OR REPLACE VIEW vw_meta_campaign_summary_daily AS
            WITH extracted AS (
              SELECT
                CAST(date_start AS DATE) AS date_start,
                date_stop,
                ad_account_id,
                campaign_id,
                campaign_name,
                spend,
                impressions,
                reach,
                COALESCE(
                  (SELECT sum(CAST(json_extract_string(x, '$.value') AS DOUBLE))
                   FROM (SELECT unnest(CAST(json(actions) AS JSON[])) AS x)
                   WHERE json_extract_string(x, '$.action_type') = 'link_click'),
                  0.0
                ) AS clicks,
                COALESCE(
                  (SELECT sum(CAST(json_extract_string(x, '$.value') AS DOUBLE))
                   FROM (SELECT unnest(CAST(json(actions) AS JSON[])) AS x)
                   WHERE json_extract_string(x, '$.action_type') = 'onsite_conversion.lead_grouped'),
                  0.0
                ) AS leads,
                COALESCE(
                  CASE
                    WHEN (SELECT sum(CAST(json_extract_string(x, '$.value') AS DOUBLE))
                          FROM (SELECT unnest(CAST(json(actions) AS JSON[])) AS x)
                          WHERE json_extract_string(x, '$.action_type') = 'onsite_conversion.total_messaging_connection') > 0
                    THEN (SELECT sum(CAST(json_extract_string(x, '$.value') AS DOUBLE))
                          FROM (SELECT unnest(CAST(json(actions) AS JSON[])) AS x)
                          WHERE json_extract_string(x, '$.action_type') = 'onsite_conversion.total_messaging_connection')
                    ELSE (SELECT sum(CAST(json_extract_string(x, '$.value') AS DOUBLE))
                          FROM (SELECT unnest(CAST(json(actions) AS JSON[])) AS x)
                          WHERE json_extract_string(x, '$.action_type') = 'onsite_conversion.messaging_conversation_started_7d')
                  END,
                  0.0
                ) AS conversations
              FROM vw_meta_campaign_metrics_daily
            )
            SELECT
              date_start,
              date_start AS date,
              ad_account_id,
              campaign_id,
              any_value(campaign_name) AS campaign_name,
              ROUND(SUM(spend), 2) AS spend,
              SUM(impressions) AS impressions,
              SUM(reach) AS reach,
              CASE WHEN SUM(reach) > 0 THEN ROUND(SUM(impressions) * 1.0 / SUM(reach), 2) ELSE NULL END AS frequency,
              CAST(SUM(clicks) AS BIGINT) AS clicks,
              CAST(SUM(leads) AS BIGINT) AS leads,
              CAST(SUM(conversations) AS BIGINT) AS conversations,
              CAST(SUM(leads) + SUM(conversations) AS BIGINT) AS results,
              CASE WHEN (SUM(leads) + SUM(conversations)) > 0
                   THEN ROUND(SUM(spend) / (SUM(leads) + SUM(conversations)), 2)
                   ELSE NULL END AS cpl
            FROM extracted
            GROUP BY date_start, ad_account_id, campaign_id;
            """
        )

        if age_metrics_file.exists():
            con.execute(
                f"""
                CREATE OR REPLACE VIEW vw_meta_campaign_age_daily AS
                SELECT *
                FROM read_parquet('{age_metrics_file.as_posix()}');
                """
            )

        if organic_file.exists():
            con.execute(
                f"""
                CREATE OR REPLACE VIEW vw_meta_organic_daily AS
                SELECT *
                FROM read_parquet('{organic_file.as_posix()}');
                """
            )

        if has_adaccounts:
            con.execute(
                f"""
                CREATE OR REPLACE VIEW vw_dim_adaccounts AS
                WITH src AS (
                  SELECT
                    ad_account_id,
                    COALESCE(NULLIF(account_name, ''), ad_account_id) AS account_name,
                    COALESCE(NULLIF(business_name, ''), '') AS business_name,
                    account_status,
                    extracted_at,
                    ROW_NUMBER() OVER (
                      PARTITION BY ad_account_id
                      ORDER BY extracted_at DESC NULLS LAST
                    ) AS rn
                  FROM read_parquet('{adaccounts_glob}')
                )
                SELECT
                  ad_account_id,
                  {canonical_account_name_sql('ad_account_id', 'account_name')} AS account_name,
                  business_name,
                  account_status
                FROM src
                WHERE rn = 1;
                """
            )

        if leads_file.exists():
            account_name_expr = (
                "COALESCE(NULLIF(l.ad_account_name, ''), d.account_name, "
                "COALESCE(l.ad_account_id, m.ad_account_id)) AS ad_account_name,"
                if has_adaccounts
                else "COALESCE(NULLIF(l.ad_account_name, ''), l.ad_account_id, m.ad_account_id) AS ad_account_name,"
            )
            account_join = (
                "LEFT JOIN vw_dim_adaccounts d ON d.ad_account_id = COALESCE(l.ad_account_id, m.ad_account_id)"
                if has_adaccounts
                else ""
            )
            con.execute(
                f"""
                CREATE OR REPLACE VIEW vw_leads_events AS
                SELECT *
                FROM read_parquet('{leads_file.as_posix()}');
                """
            )

            con.execute(
                f"""
                CREATE OR REPLACE VIEW vw_leads_consorcio_enriched AS
                SELECT
                  l.lead_uid,
                  l.contact_key,
                  l.lead_id_meta,
                  l.created_time,
                  CAST(l.created_time AS DATE) AS lead_date,
                  l.nome,
                  l.email,
                  l.email_norm,
                  l.telefone,
                  l.phone_norm,
                  l.campaign_id,
                  l.campaign_name,
                  l.adset_id,
                  l.adset_name,
                  l.ad_id,
                  l.ad_name,
                  l.form_id,
                  l.form_name,
                  l.platform,
                  l.is_organic,
                  l.lead_status,
                  l.cidade_atendimento,
                  l.consentimento_contato,
                  l.tag_consorcio_form,
                  l.source_tag,
                  l.source_file,
                  l.answers_json,
                  COALESCE(l.ad_account_id, m.ad_account_id) AS ad_account_id,
                  {account_name_expr}
                  m.spend AS spend_campaign_day,
                  m.impressions AS impressions_campaign_day,
                  m.reach AS reach_campaign_day,
                  m.frequency AS frequency_campaign_day,
                  m.actions,
                  m.cost_per_action_type
                FROM vw_leads_events l
                LEFT JOIN vw_meta_campaign_metrics_daily m
                  ON CAST(m.date_start AS DATE) = CAST(l.created_time AS DATE)
                 AND CAST(m.campaign_id AS VARCHAR) = CAST(l.campaign_id AS VARCHAR)
                 AND (
                      (l.adset_id IS NULL OR l.adset_id = '' OR CAST(m.adset_id AS VARCHAR) = CAST(l.adset_id AS VARCHAR))
                  AND (l.ad_id IS NULL OR l.ad_id = '' OR CAST(m.ad_id AS VARCHAR) = CAST(l.ad_id AS VARCHAR))
                )
                {account_join};
                """
            )

        if leads_master_file.exists():
            con.execute(
                f"""
                CREATE OR REPLACE VIEW vw_leads_master AS
                SELECT *
                FROM read_parquet('{leads_master_file.as_posix()}');
                """
            )

            con.execute(
                """
                CREATE OR REPLACE VIEW vw_leads_contact_multiconta AS
                SELECT
                  m.lead_contact_id,
                  m.email_norm,
                  m.phone_norm,
                  m.nome_ultimo,
                  m.cidade_ultima,
                  m.total_leads,
                  m.tag_consorcio_form,
                  COUNT(DISTINCT e.ad_account_id) FILTER (WHERE e.ad_account_id IS NOT NULL AND e.ad_account_id <> '') AS empresas_distintas,
                  string_agg(DISTINCT e.ad_account_name, ' | ') FILTER (WHERE e.ad_account_name IS NOT NULL AND e.ad_account_name <> '') AS empresas_lista,
                  string_agg(DISTINCT e.cidade_atendimento, ' | ') FILTER (WHERE e.cidade_atendimento IS NOT NULL AND e.cidade_atendimento <> '') AS cidades_atendimento,
                  MAX(e.created_time) AS ultimo_evento_em
                FROM vw_leads_master m
                LEFT JOIN vw_leads_consorcio_enriched e
                  ON e.contact_key = m.lead_contact_id
                GROUP BY
                  m.lead_contact_id,
                  m.email_norm,
                  m.phone_norm,
                  m.nome_ultimo,
                  m.cidade_ultima,
                  m.total_leads,
                  m.tag_consorcio_form;
                """
            )

        con.execute(
            f"""
            COPY (
              SELECT * FROM vw_meta_campaign_metrics_daily
            ) TO '{(exports_dir / 'fact_campaign_daily.csv').as_posix()}'
            WITH (FORMAT CSV, HEADER TRUE);
            """
        )

        con.execute(
            f"""
            COPY (
              SELECT * FROM vw_meta_account_daily
            ) TO '{(exports_dir / 'fact_account_daily.csv').as_posix()}'
            WITH (FORMAT CSV, HEADER TRUE);
            """
        )

        con.execute(
            f"""
            COPY (
              SELECT * FROM vw_meta_monthly
            ) TO '{(exports_dir / 'agg_account_monthly.csv').as_posix()}'
            WITH (FORMAT CSV, HEADER TRUE);
            """
        )

        con.execute(
            f"""
            COPY (
              SELECT * FROM vw_meta_campaign_metrics_daily
            ) TO '{(exports_dir / 'fact_campaign_daily.parquet').as_posix()}'
            WITH (FORMAT PARQUET, COMPRESSION ZSTD);
            """
        )

        con.execute(
            f"""
            COPY (
              SELECT * FROM vw_meta_account_daily
            ) TO '{(exports_dir / 'fact_account_daily.parquet').as_posix()}'
            WITH (FORMAT PARQUET, COMPRESSION ZSTD);
            """
        )

        con.execute(
            f"""
            COPY (
              SELECT * FROM vw_meta_monthly
            ) TO '{(exports_dir / 'agg_account_monthly.parquet').as_posix()}'
            WITH (FORMAT PARQUET, COMPRESSION ZSTD);
            """
        )

        # DEV-05: Exportações da visão agregada diária por campanha
        con.execute(
            f"""
            COPY (
              SELECT * FROM vw_meta_campaign_summary_daily
            ) TO '{(exports_dir / 'agg_campaign_summary_daily.csv').as_posix()}'
            WITH (FORMAT CSV, HEADER TRUE);
            """
        )

        con.execute(
            f"""
            COPY (
              SELECT * FROM vw_meta_campaign_summary_daily
            ) TO '{(exports_dir / 'agg_campaign_summary_daily.parquet').as_posix()}'
            WITH (FORMAT PARQUET, COMPRESSION ZSTD);
            """
        )

        if age_metrics_file.exists():
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_meta_campaign_age_daily
                ) TO '{(exports_dir / 'fact_campaign_age_daily.csv').as_posix()}'
                WITH (FORMAT CSV, HEADER TRUE);
                """
            )
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_meta_campaign_age_daily
                ) TO '{(exports_dir / 'fact_campaign_age_daily.parquet').as_posix()}'
                WITH (FORMAT PARQUET, COMPRESSION ZSTD);
                """
            )

        if organic_file.exists():
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_meta_organic_daily
                ) TO '{(exports_dir / 'fact_organic_daily.csv').as_posix()}'
                WITH (FORMAT CSV, HEADER TRUE);
                """
            )
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_meta_organic_daily
                ) TO '{(exports_dir / 'fact_organic_daily.parquet').as_posix()}'
                WITH (FORMAT PARQUET, COMPRESSION ZSTD);
                """
            )

        if has_adaccounts:
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_dim_adaccounts
                ) TO '{(exports_dir / 'dim_adaccounts.csv').as_posix()}'
                WITH (FORMAT CSV, HEADER TRUE);
                """
            )

            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_dim_adaccounts
                ) TO '{(exports_dir / 'dim_adaccounts.parquet').as_posix()}'
                WITH (FORMAT PARQUET, COMPRESSION ZSTD);
                """
            )

        if leads_file.exists():
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_leads_events
                ) TO '{(exports_dir / 'leads_events.csv').as_posix()}'
                WITH (FORMAT CSV, HEADER TRUE);
                """
            )
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_leads_events
                ) TO '{(exports_dir / 'leads_events.parquet').as_posix()}'
                WITH (FORMAT PARQUET, COMPRESSION ZSTD);
                """
            )
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_leads_consorcio_enriched
                ) TO '{(exports_dir / 'leads_consorcio_enriched.csv').as_posix()}'
                WITH (FORMAT CSV, HEADER TRUE);
                """
            )
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_leads_consorcio_enriched
                ) TO '{(exports_dir / 'leads_consorcio_enriched.parquet').as_posix()}'
                WITH (FORMAT PARQUET, COMPRESSION ZSTD);
                """
            )

        if leads_master_file.exists():
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_leads_master
                ) TO '{(exports_dir / 'leads_master.csv').as_posix()}'
                WITH (FORMAT CSV, HEADER TRUE);
                """
            )
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_leads_master
                ) TO '{(exports_dir / 'leads_master.parquet').as_posix()}'
                WITH (FORMAT PARQUET, COMPRESSION ZSTD);
                """
            )
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_leads_contact_multiconta
                ) TO '{(exports_dir / 'leads_contact_multiconta.csv').as_posix()}'
                WITH (FORMAT CSV, HEADER TRUE);
                """
            )
            con.execute(
                f"""
                COPY (
                  SELECT * FROM vw_leads_contact_multiconta
                ) TO '{(exports_dir / 'leads_contact_multiconta.parquet').as_posix()}'
                WITH (FORMAT PARQUET, COMPRESSION ZSTD);
                """
            )

    print(f"DuckDB views and BI exports refreshed at {db_path}")


def main() -> None:
    build_gold_views()


if __name__ == "__main__":
    main()
