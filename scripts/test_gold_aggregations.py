"""Automated integrity and performance tests for DEV-05 Gold aggregations in DuckDB."""
from __future__ import annotations

import tempfile
import time
import unittest
from pathlib import Path

import duckdb

from src.transform.build_gold_views import build_gold_views
from src.utils.common import gold_dir


class TestGoldAggregations(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.temp_dir = tempfile.TemporaryDirectory()
        cls.temp_path = Path(cls.temp_dir.name)
        cls.test_db = cls.temp_path / "test_warehouse.duckdb"
        cls.test_exports = cls.temp_path / "exports"

        t0 = time.perf_counter()
        # Build views and exports in the isolated test environment
        build_gold_views(db_path=cls.test_db, exports_dir=cls.test_exports)
        cls.build_duration_sec = time.perf_counter() - t0

        cls.con = duckdb.connect(str(cls.test_db), read_only=True)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.con.close()
        cls.temp_dir.cleanup()

    def test_exports_created_successfully(self) -> None:
        """Verify that both CSV and Parquet for the new aggregated view were created."""
        csv_file = self.test_exports / "agg_campaign_summary_daily.csv"
        parquet_file = self.test_exports / "agg_campaign_summary_daily.parquet"
        self.assertTrue(csv_file.exists(), "agg_campaign_summary_daily.csv must exist")
        self.assertTrue(parquet_file.exists(), "agg_campaign_summary_daily.parquet must exist")
        self.assertGreater(csv_file.stat().st_size, 0, "CSV file must not be empty")
        self.assertGreater(parquet_file.stat().st_size, 0, "Parquet file must not be empty")

    def test_payload_reduction_meets_criteria(self) -> None:
        """Verify payload reduction is >= 60% compared to fact_campaign_daily."""
        raw_csv = gold_dir("exports", "fact_campaign_daily.csv")
        new_csv = self.test_exports / "agg_campaign_summary_daily.csv"
        if raw_csv.exists():
            raw_size = raw_csv.stat().st_size
            new_size = new_csv.stat().st_size
            reduction_pct = (1.0 - (new_size / raw_size)) * 100.0
            print(f"\n[DEV-05 Test] Payload CSV original: {raw_size/1024:.1f} KB | Novo agregado: {new_size/1024:.1f} KB | Redução: {reduction_pct:.2f}%")
            self.assertGreaterEqual(reduction_pct, 60.0, "Payload reduction must be at least 60%")

    def test_global_metric_equivalence(self) -> None:
        """Verify exact mathematical parity for spend, impressions, reach, clicks, leads, and conversations."""
        # Baseline from vw_meta_campaign_metrics_daily
        baseline_query = """
        WITH raw_extracted AS (
            SELECT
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
            ROUND(SUM(spend), 2) AS total_spend,
            SUM(impressions) AS total_impressions,
            SUM(reach) AS total_reach,
            CAST(SUM(clicks) AS BIGINT) AS total_clicks,
            CAST(SUM(leads) AS BIGINT) AS total_leads,
            CAST(SUM(conversations) AS BIGINT) AS total_conversations,
            CAST(SUM(leads) + SUM(conversations) AS BIGINT) AS total_results,
            ROUND(SUM(spend) / (SUM(leads) + SUM(conversations)), 2) AS total_cpl
        FROM raw_extracted;
        """
        raw = self.con.execute(baseline_query).fetchall()[0]

        # Aggregated view
        agg_query = """
        SELECT
            ROUND(SUM(spend), 2) AS total_spend,
            SUM(impressions) AS total_impressions,
            SUM(reach) AS total_reach,
            SUM(clicks) AS total_clicks,
            SUM(leads) AS total_leads,
            SUM(conversations) AS total_conversations,
            SUM(results) AS total_results,
            ROUND(SUM(spend) / SUM(results), 2) AS total_cpl
        FROM vw_meta_campaign_summary_daily;
        """
        agg = self.con.execute(agg_query).fetchall()[0]

        metric_names = ["Spend", "Impressions", "Reach", "Clicks", "Leads", "Conversations", "Results", "CPL"]
        for name, r_val, a_val in zip(metric_names, raw, agg):
            with self.subTest(metric=name):
                self.assertAlmostEqual(
                    float(r_val), float(a_val), places=2,
                    msg=f"Metric '{name}' mismatch: raw={r_val} vs agg={a_val}"
                )

    def test_filtered_slices_equivalence(self) -> None:
        """Verify parity across specific accounts and time windows."""
        account_ids = [row[0] for row in self.con.execute(
            "SELECT DISTINCT ad_account_id FROM vw_meta_campaign_summary_daily "
            "WHERE ad_account_id IS NOT NULL ORDER BY ad_account_id LIMIT 2"
        ).fetchall()]
        dates = self.con.execute(
            "SELECT min(date_start), max(date_start) FROM vw_meta_campaign_summary_daily"
        ).fetchone()
        start_date, end_date = (value.isoformat() if value else None for value in dates)
        slices = [
            ("Conta", f"ad_account_id = '{account_ids[0]}'") if account_ids else ("Conta", "FALSE"),
            ("Janela", f"date_start >= '{start_date}'") if start_date else ("Janela", "FALSE"),
            ("Conta e Janela", f"ad_account_id = '{account_ids[-1]}' AND date_start BETWEEN '{start_date}' AND '{end_date}'")
            if account_ids and start_date and end_date else ("Conta e Janela", "FALSE"),
        ]

        for label, predicate in slices:
            with self.subTest(slice=label):
                raw = self.con.execute(f"""
                    WITH raw_extracted AS (
                        SELECT
                            spend,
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
                        WHERE {predicate}
                    )
                    SELECT
                        ROUND(SUM(spend), 2),
                        CAST(SUM(leads) AS BIGINT),
                        CAST(SUM(conversations) AS BIGINT),
                        CAST(SUM(leads) + SUM(conversations) AS BIGINT)
                    FROM raw_extracted;
                """).fetchall()[0]

                agg = self.con.execute(f"""
                    SELECT
                        ROUND(SUM(spend), 2),
                        SUM(leads),
                        SUM(conversations),
                        SUM(results)
                    FROM vw_meta_campaign_summary_daily
                    WHERE {predicate};
                """).fetchall()[0]

                self.assertEqual(raw, agg, f"Mismatch in slice {label}: raw={raw} vs agg={agg}")

    def test_performance_sub_second(self) -> None:
        """Verify that generating the aggregation executes quickly in DuckDB."""
        t0 = time.perf_counter()
        count = self.con.execute("SELECT count(*) FROM vw_meta_campaign_summary_daily").fetchone()[0]
        query_time_ms = (time.perf_counter() - t0) * 1000.0
        print(f"\n[DEV-05 Test] Linhas agregadas: {count} | Tempo de query DuckDB: {query_time_ms:.2f} ms")
        self.assertLess(query_time_ms, 1000.0, "Querying aggregated view must take less than 1 second")


if __name__ == "__main__":
    unittest.main()
