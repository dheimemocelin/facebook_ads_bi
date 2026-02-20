from __future__ import annotations

from pathlib import Path

import duckdb

from src.utils.common import gold_dir, silver_dir, warehouse_db_path


def main() -> None:
    db_path = warehouse_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)

    metrics_file = silver_dir("meta_campaign_metrics_daily", "meta_campaign_metrics_daily.parquet")
    leads_file = silver_dir("leads", "leads.parquet")
    leads_master_file = silver_dir("leads", "leads_master.parquet")
    adaccounts_dir = Path(__file__).resolve().parents[2] / "data" / "bronze" / "meta_adaccounts"
    adaccounts_files = sorted(adaccounts_dir.glob("*.parquet"), reverse=True)
    adaccounts_latest = adaccounts_files[0] if adaccounts_files else None

    exports_dir = gold_dir("exports")
    exports_dir.mkdir(parents=True, exist_ok=True)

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

        if adaccounts_latest:
            con.execute(
                f"""
                CREATE OR REPLACE VIEW vw_dim_adaccounts AS
                SELECT
                  ad_account_id,
                  COALESCE(NULLIF(account_name, ''), ad_account_id) AS account_name,
                  COALESCE(NULLIF(business_name, ''), '') AS business_name,
                  account_status
                FROM read_parquet('{adaccounts_latest.as_posix()}');
                """
            )

        if leads_file.exists():
            account_name_expr = "d.account_name AS ad_account_name," if adaccounts_latest else "CAST(NULL AS VARCHAR) AS ad_account_name,"
            account_join = "LEFT JOIN vw_dim_adaccounts d ON d.ad_account_id = m.ad_account_id" if adaccounts_latest else ""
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
                  m.ad_account_id,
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

        if adaccounts_latest:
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


if __name__ == "__main__":
    main()
