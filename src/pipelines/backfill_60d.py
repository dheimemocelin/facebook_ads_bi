import time
from pathlib import Path

from src.extract.pull_meta_adaccounts import main as pull_accounts
from src.extract.pull_meta_insights_age import main as pull_age
from src.extract.pull_meta_insights_60d import main as pull_60d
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
            if not _has_adaccounts_snapshot():
                raise
            msg = f"Failed to refresh adaccounts snapshot, using latest local snapshot: {exc}"
            print(msg)
            warnings["pull_meta_adaccounts"] = msg
        step = "pull_meta_insights_60d"
        pull_60d()
        step = "pull_meta_insights_age_60d"
        try:
            pull_age(days=60)
        except Exception as exc:  # noqa: BLE001
            msg = f"Age breakdown 60d extraction warning (continuing): {exc}"
            print(msg)
            warnings["pull_meta_insights_age_60d"] = msg
        step = "pull_meta_organic_60d"
        try:
            pull_organic(days=60)
        except Exception as exc:  # noqa: BLE001
            msg = f"Organic 60d extraction warning (continuing): {exc}"
            print(msg)
            warnings["pull_meta_organic_60d"] = msg
        step = "pull_rd_contacts_backfill"
        try:
            pull_rd_contacts(mode="backfill")
        except Exception as exc:  # noqa: BLE001
            msg = f"RD backfill extraction warning (continuing): {exc}"
            print(msg)
            warnings["pull_rd_contacts_backfill"] = msg
        step = "pull_meta_leads_account_backfill"
        try:
            pull_meta_leads()
        except Exception as exc:  # noqa: BLE001
            msg = f"Meta Lead Ads backfill extraction warning (continuing): {exc}"
            print(msg)
            warnings["pull_meta_leads_account_backfill"] = msg
        step = "transform_meta_to_silver"
        to_silver()
        step = "build_gold_views"
        build_gold()
    except Exception as exc:
        finished = now_utc_iso()
        write_pipeline_status(
            run_type="backfill",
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
        run_type="backfill",
        status="ok",
        started_at=started,
        finished_at=finished,
        duration_seconds=time.perf_counter() - t0,
        step="done",
        details={"warnings": warnings} if warnings else {},
    )


if __name__ == "__main__":
    main()
