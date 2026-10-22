"""Account alias and assistant context tests with synthetic names and DuckDB."""
from __future__ import annotations

import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

import duckdb

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from src.app import groq_agent_server
from src.utils import account_names


RULES = [
    {"name": "Demo Motors North", "ids": ["demo-001"], "aliases": ["Demo North Raw"]},
    {"name": "Demo Finance", "ids": ["demo-002"], "aliases": ["Finance Demo Raw"]},
    {"name": "Demo Autos", "ids": ["demo-003"], "aliases": ["Autos Demo Raw"]},
]


class AccountAndAssistantTests(unittest.TestCase):
    def test_alias_and_id_matching(self) -> None:
        with patch.object(account_names, "ACCOUNT_RULES", RULES):
            self.assertEqual(account_names.canonical_account_name("", "Demo North Raw"), "Demo Motors North")
            self.assertEqual(account_names.canonical_account_name("demo-002", "Unknown"), "Demo Finance")
            self.assertTrue(account_names.account_is_mentioned("details for Demo Motors North", "", "Demo North Raw"))
            self.assertFalse(account_names.account_is_mentioned("details for Demo Autos", "demo-001", "Demo North Raw"))

    def test_gold_sql_applies_canonical_names(self) -> None:
        with patch.object(account_names, "ACCOUNT_RULES", RULES):
            expression = account_names.canonical_account_name_sql("account_id", "account_name")
        con = duckdb.connect(":memory:")
        rows = con.execute(
            f"""SELECT {expression} FROM (VALUES
              ('demo-001', 'Unknown'), ('unknown', 'Finance Demo Raw')
            ) AS source(account_id, account_name)"""
        ).fetchall()
        con.close()
        self.assertEqual([row[0] for row in rows], ["Demo Motors North", "Demo Finance"])

    def test_assistant_uses_account_and_campaign_gold_details(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            db_path = Path(temp) / "synthetic.duckdb"
            con = duckdb.connect(str(db_path))
            con.execute("""
                CREATE TABLE vw_meta_campaign_summary_daily (
                  date_start DATE, ad_account_id VARCHAR, campaign_id VARCHAR,
                  campaign_name VARCHAR, spend DOUBLE, impressions BIGINT,
                  reach BIGINT, clicks BIGINT, leads BIGINT, conversations BIGINT,
                  results BIGINT
                )
            """)
            con.execute("CREATE TABLE vw_dim_adaccounts (ad_account_id VARCHAR, account_name VARCHAR)")
            con.execute("INSERT INTO vw_dim_adaccounts VALUES ('demo-001', 'Demo North Raw'), ('demo-002', 'Finance Demo Raw'), ('demo-003', 'Autos Demo Raw')")
            today = date.today().isoformat()
            con.execute("""
                INSERT INTO vw_meta_campaign_summary_daily VALUES
                  (?, 'demo-001', 'campaign-1', 'Demo campaign', 200, 20000, 10000, 100, 2, 1, 3),
                  (?, 'demo-002', 'campaign-2', 'Finance campaign', 90, 9000, 6000, 45, 1, 2, 3)
            """, [today, today])
            con.close()

            with patch.object(account_names, "ACCOUNT_RULES", RULES), \
                 patch.object(groq_agent_server, "ACCOUNT_RULES", RULES), \
                 patch.object(groq_agent_server, "get_db_conn", side_effect=lambda: duckdb.connect(str(db_path), read_only=True)):
                context = groq_agent_server.db_context_summary("Details for Demo Motors North", days=30)

        self.assertIn("Demo Motors North", context)
        self.assertIn("Demo Finance", context)
        self.assertIn("Demo Autos: sem dados no Gold", context)
        self.assertIn("CTR=0.50%", context)
        self.assertIn("Demo Motors North / Demo campaign", context)
        details = context.split("[Principais campanhas das contas citadas]\n", 1)[1]
        self.assertNotIn("Finance campaign", details)
        self.assertNotIn("demo-001", context)


if __name__ == "__main__":
    unittest.main()
