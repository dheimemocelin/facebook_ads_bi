from __future__ import annotations

import argparse
from pathlib import Path

import duckdb
import pandas as pd


def validate_sql(sql: str) -> None:
    q = sql.strip().lower()
    if not q.startswith("select"):
        raise RuntimeError("Somente SELECT e permitido.")
    forbidden = [" insert ", " update ", " delete ", " drop ", " alter ", " create ", " truncate ", " attach ", " detach "]
    padded = f" {q} "
    for token in forbidden:
        if token in padded:
            raise RuntimeError("Comando SQL nao permitido.")
    if ";" in q[:-1]:
        raise RuntimeError("Somente uma query por execucao.")


def normalize_sql(raw: str) -> str:
    lines = []
    for line in str(raw or "").splitlines():
        striped = line.strip()
        if not striped or striped.startswith("--"):
            continue
        lines.append(line)
    sql = "\n".join(lines).strip()
    if sql.endswith(";"):
        sql = sql[:-1].rstrip()
    return sql


def load_sql(args: argparse.Namespace) -> str:
    if args.query:
        return normalize_sql(args.query)
    if not args.file:
        raise RuntimeError("Informe --query ou --file.")
    file_path = Path(args.file)
    if not file_path.exists():
        raise RuntimeError(f"Arquivo SQL nao encontrado: {file_path}")
    return normalize_sql(file_path.read_text(encoding="utf-8"))


def main() -> None:
    parser = argparse.ArgumentParser(description="Executa SQL de leitura no DuckDB do projeto.")
    parser.add_argument("--file", help="Caminho do arquivo .sql")
    parser.add_argument("--query", help="Query SQL inline")
    parser.add_argument("--db", default="warehouse/warehouse.duckdb", help="Banco DuckDB (padrao: warehouse/warehouse.duckdb)")
    parser.add_argument("--limit", type=int, default=300, help="Limite maximo de linhas exibidas")
    args = parser.parse_args()

    sql = load_sql(args)
    validate_sql(sql)

    db_path = Path(args.db)
    if not db_path.exists():
        raise RuntimeError(f"Banco nao encontrado: {db_path}")

    with duckdb.connect(str(db_path), read_only=True) as con:
        df = con.execute(f"SELECT * FROM ({sql}) t LIMIT {int(args.limit)}").df()

    if df.empty:
        print("Sem dados para a consulta.")
        return

    with pd.option_context("display.max_columns", None, "display.width", 220):
        print(df.to_string(index=False))
    print(f"\nLinhas: {len(df)}")


if __name__ == "__main__":
    main()
