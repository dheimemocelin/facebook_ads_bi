from __future__ import annotations

from pathlib import Path

from src.utils.common import bronze_dir


def cleanup_folder(folder: Path, keep_last: int, pattern: str = "*.parquet", dry_run: bool = True) -> int:
    files = sorted(folder.glob(pattern), key=lambda p: p.stat().st_mtime, reverse=True)
    if len(files) <= keep_last:
        print(f"[OK] {folder}: {len(files)} arquivo(s), nada para limpar.")
        return 0

    to_remove = files[keep_last:]
    if dry_run:
        print(f"[DRY-RUN] {folder}: removeria {len(to_remove)} arquivo(s).")
        for f in to_remove[:10]:
            print(f"  - {f.name}")
        if len(to_remove) > 10:
            print(f"  ... +{len(to_remove) - 10} arquivo(s)")
        return len(to_remove)

    removed = 0
    for f in to_remove:
        f.unlink(missing_ok=True)
        removed += 1
    print(f"[CLEAN] {folder}: removidos {removed} arquivo(s).")
    return removed


def main() -> None:
    # Ajuste estes limites conforme sua retenção desejada.
    keep_adaccounts = 30
    keep_campaign_daily = 45

    dry_run = False

    total = 0
    total += cleanup_folder(bronze_dir("meta_adaccounts"), keep_adaccounts, dry_run=dry_run)
    total += cleanup_folder(bronze_dir("meta_campaign_daily"), keep_campaign_daily, dry_run=dry_run)
    print(f"Total de arquivos removidos: {total}")


if __name__ == "__main__":
    main()

