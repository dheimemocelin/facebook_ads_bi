from src.extract.pull_meta_adaccounts import main as pull_accounts
from src.extract.pull_meta_insights_60d import main as pull_60d
from src.transform.transform_meta_to_silver import main as to_silver
from src.transform.build_gold_views import main as build_gold


def main() -> None:
    pull_accounts()
    pull_60d()
    to_silver()
    build_gold()


if __name__ == "__main__":
    main()
