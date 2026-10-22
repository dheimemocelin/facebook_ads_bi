import time
from pathlib import Path

from src.extract.pull_meta_adaccounts import main as pull_accounts
from src.extract.pull_meta_insights_age import main as pull_age
from src.extract.pull_meta_insights_yesterday import main as pull_yesterday
from src.extract.pull_meta_leads_account import main as pull_meta_leads
from src.extract.pull_meta_organic_insights import main as pull_organic
from src.extract.pull_rd_contacts import main as pull_rd_contacts
from src.transform.build_gold_views import main as build_gold
from src.transform.transform_meta_to_silver import main as to_silver
from src.utils.common import MetaTokenInvalidError, bronze_dir
from src.utils.pipeline_status import now_utc_iso, write_pipeline_status


def _has_adaccounts_snapshot() -> bool:
    folder: Path = bronze_dir("meta_adaccounts")
    return any(folder.glob("*.parquet"))


def _latest_campaign_daily_snapshot() -> str:
    folder: Path = bronze_dir("meta_campaign_daily")
    files = sorted(folder.glob("*.parquet"), key=lambda p: p.stat().st_mtime, reverse=True)
    return files[0].name if files else ""


def main() -> None:
    started = now_utc_iso()
    t0 = time.perf_counter()
    step = "start"
    warnings: dict[str, str] = {}
    try:
        step = "pull_meta_adaccounts"
        try:
            pull_accounts()
        except MetaTokenInvalidError:
            raise
        except Exception as exc:  # noqa: BLE001
            # Keep daily flow alive when /me/adaccounts is temporarily blocked.
            if not _has_adaccounts_snapshot():
                raise
            msg = f"Failed to refresh adaccounts snapshot, using latest local snapshot: {exc}"
            print(msg)
            warnings["pull_meta_adaccounts"] = msg
        step = "pull_meta_insights_yesterday"
        before_campaign_file = _latest_campaign_daily_snapshot()
        pull_yesterday()
        after_campaign_file = _latest_campaign_daily_snapshot()
        if not after_campaign_file or after_campaign_file == before_campaign_file:
            warnings["pull_meta_insights_yesterday"] = (
                "No new meta_campaign_daily snapshot generated in this run "
                "(possible token/session/permission issue or no delivery yesterday)."
            )
        step = "pull_meta_insights_age_yesterday"
        try:
            pull_age(days=1)
        except Exception as exc:  # noqa: BLE001
            msg = f"Age breakdown daily extraction warning (continuing): {exc}"
            print(msg)
            warnings["pull_meta_insights_age_yesterday"] = msg
        step = "pull_meta_organic_daily"
        try:
            pull_organic(days=1)
        except Exception as exc:  # noqa: BLE001
            msg = f"Organic daily extraction warning (continuing): {exc}"
            print(msg)
            warnings["pull_meta_organic_daily"] = msg
        step = "pull_rd_contacts_daily"
        try:
            pull_rd_contacts(mode="daily")
        except Exception as exc:  # noqa: BLE001
            # RD is optional for Meta delivery. Do not fail the whole daily run.
            msg = f"RD daily extraction warning (continuing): {exc}"
            print(msg)
            warnings["pull_rd_contacts_daily"] = msg
        step = "pull_meta_leads_account_daily"
        try:
            pull_meta_leads()
        except Exception as exc:  # noqa: BLE001
            msg = f"Meta Lead Ads daily extraction warning (continuing): {exc}"
            print(msg)
            warnings["pull_meta_leads_account_daily"] = msg
        step = "transform_meta_to_silver"
        to_silver()
        step = "build_gold_views"
        build_gold()
    except Exception as exc:
        finished = now_utc_iso()
        write_pipeline_status(
            run_type="daily",
            status="error",
            started_at=started,
            finished_at=finished,
            duration_seconds=time.perf_counter() - t0,
            step=step,
            error_message=str(exc),
        )
        raise

    finished = now_utc_iso()
    write_pipeline_status(
        run_type="daily",
        status="ok",
        started_at=started,
        finished_at=finished,
        duration_seconds=time.perf_counter() - t0,
        step="done",
        details={"warnings": warnings} if warnings else {},
    )


if __name__ == "__main__":
    main()
