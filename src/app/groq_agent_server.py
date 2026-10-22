import json
import os
import unicodedata
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Any

import duckdb
import requests

from src.utils.account_names import (
    ACCOUNT_RULES,
    account_is_mentioned,
    canonical_account_name,
)


DEFAULT_SYSTEM_PROMPT = (
    "Você é um especialista em Meta Ads e BI com acesso somente de leitura aos dados do dashboard. "
    "Responda sempre em português-BR, de forma objetiva, prática e orientada à decisão. "
    "Priorize os dados disponíveis e cite números reais quando relevantes. "
    "Analise métricas em conjunto e compare períodos, campanhas e tendências quando possível. "
    "Diferencie fatos, interpretações e hipóteses; não invente dados nem causas. "
    "Se não houver evidência suficiente, diga isso claramente. "
    "Identifique problemas, oportunidades e possíveis gargalos e indique o que merece atenção ou investigação. "
    "Evite recomendações de aumentar, reduzir ou pausar campanhas com base em uma única métrica. "
    "Use as contas e indicadores reais do contexto; reconheça os nomes padronizados e apelidos. "
    "Resultados significam leads mais conversas, não vendas ou pessoas únicas. Não estime receita ou ROAS quando esses dados não estiverem disponíveis."
)

FORBIDDEN_ACCESS_PHRASES = (
    "nao tenho acesso",
    "não tenho acesso",
    "sem acesso ao banco",
    "nao tenho acesso direto",
)


def load_env_file() -> None:
    env_path = Path("config/.env")
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        raw = line.strip()
        if not raw or raw.startswith("#") or "=" not in raw:
            continue
        key, value = raw.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key:
            os.environ[key] = value


def get_db_conn() -> duckdb.DuckDBPyConnection:
    db_path = os.getenv("AGENT_DB_PATH", "warehouse/warehouse.duckdb").strip()
    return duckdb.connect(database=db_path, read_only=True)


def _normalize_text(value: str) -> str:
    txt = unicodedata.normalize("NFD", str(value or ""))
    txt = "".join(c for c in txt if unicodedata.category(c) != "Mn")
    return txt.lower().strip()


def _metric(value: Any, decimals: int = 0) -> str:
    return "n/a" if value is None else f"{float(value):.{decimals}f}"


def _account_focus_context(conn: duckdb.DuckDBPyConnection, question: str, days: int) -> str:
    rows = conn.execute(
        """
        WITH period_data AS (
          SELECT
            CAST(m.ad_account_id AS VARCHAR) AS ad_account_id,
            SUM(m.spend) AS investimento,
            SUM(m.impressions) AS impressoes,
            SUM(m.reach) AS alcance,
            SUM(m.clicks) AS cliques,
            SUM(m.leads) AS leads,
            SUM(m.conversations) AS conversas,
            SUM(m.results) AS resultados,
            COUNT(DISTINCT m.campaign_id) FILTER (WHERE m.spend > 0) AS campanhas_com_investimento
          FROM vw_meta_campaign_summary_daily m
          WHERE CAST(m.date_start AS DATE) >= current_date - ?
          GROUP BY 1
        )
        SELECT
          CAST(d.ad_account_id AS VARCHAR) AS ad_account_id,
          COALESCE(NULLIF(d.account_name, ''), CAST(d.ad_account_id AS VARCHAR)) AS account_name,
          p.investimento, p.impressoes, p.alcance, p.cliques, p.leads,
          p.conversas, p.resultados, p.campanhas_com_investimento
        FROM vw_dim_adaccounts d
        LEFT JOIN period_data p ON p.ad_account_id = CAST(d.ad_account_id AS VARCHAR)
        ORDER BY COALESCE(p.investimento, 0) DESC, account_name
        """,
        [days],
    ).fetchall()

    account_lines: list[str] = []
    mentioned_ids: list[str] = []
    for row in rows:
        account_id, source_name, spend, impressions, reach, clicks, leads, conversations, results, campaign_count = row
        display_name = canonical_account_name(account_id, source_name)
        if display_name not in {rule["name"] for rule in ACCOUNT_RULES}:
            continue
        if spend is None:
            account_lines.append(
                f"- {display_name}: sem dados no Gold nos últimos {days} dias; indicadores=—"
            )
            if account_is_mentioned(question, account_id, source_name):
                mentioned_ids.append(str(account_id))
            continue
        investment = float(spend or 0)
        impressions = float(impressions or 0)
        clicks = float(clicks or 0)
        leads = int(leads or 0)
        conversations = int(conversations or 0)
        results = int(results or 0)
        ctr = clicks / impressions * 100 if impressions else None
        cpm = investment / impressions * 1000 if impressions else None
        cost_per_lead = investment / leads if leads else None
        cost_per_conversation = investment / conversations if conversations else None
        cost_per_result = investment / results if results else None
        frequency = impressions / float(reach) if reach else None
        account_lines.append(
            f"- {display_name}: investimento=R$ {_metric(investment, 2)}, "
            f"impressões={int(impressions)}, alcance agregado={int(reach or 0)}, "
            f"frequência agregada={_metric(frequency, 2)}, cliques={int(clicks)}, "
            f"CTR={_metric(ctr, 2)}%, CPM=R$ {_metric(cpm, 2)}, leads={leads}, "
            f"custo por lead=R$ {_metric(cost_per_lead, 2)}, conversas={conversations}, "
            f"custo por conversa=R$ {_metric(cost_per_conversation, 2)}, "
            f"resultados (leads + conversas)={results}, "
            f"custo por resultado=R$ {_metric(cost_per_result, 2)}, "
            f"campanhas com investimento={int(campaign_count or 0)}"
        )
        if account_is_mentioned(question, account_id, source_name):
            mentioned_ids.append(str(account_id))

    known_names = {
        canonical_account_name(account_id, source_name)
        for account_id, source_name, *_ in rows
    }
    for rule in ACCOUNT_RULES:
        if rule["name"] not in known_names:
            account_lines.append(
                f"- {rule['name']}: sem correspondência no cadastro Gold; indicadores=—"
            )

    if not account_lines:
        return "[Contas: cadastro Gold sem contas]"

    sections = [
        f"[Contas padronizadas e indicadores dos últimos {days} dias; alcance/frequência são agregados por campanha]",
        *account_lines,
    ]

    if mentioned_ids:
        placeholders = ", ".join("?" for _ in mentioned_ids)
        campaigns = conn.execute(
            f"""
            SELECT
              m.ad_account_id,
              COALESCE(NULLIF(d.account_name, ''), CAST(m.ad_account_id AS VARCHAR)) AS account_name,
              m.campaign_name,
              SUM(m.spend) AS investimento,
              SUM(m.impressions) AS impressoes,
              SUM(m.clicks) AS cliques,
              SUM(m.leads) AS leads,
              SUM(m.conversations) AS conversas,
              SUM(m.results) AS resultados
            FROM vw_meta_campaign_summary_daily m
            LEFT JOIN vw_dim_adaccounts d ON d.ad_account_id = m.ad_account_id
            WHERE CAST(m.date_start AS DATE) >= current_date - ?
              AND CAST(m.ad_account_id AS VARCHAR) IN ({placeholders})
            GROUP BY 1, 2, 3
            ORDER BY investimento DESC
            LIMIT 15
            """,
            [days, *mentioned_ids],
        ).fetchall()
        if campaigns:
            sections.append("[Principais campanhas das contas citadas]")
            for row in campaigns:
                account_id, source_name, campaign_name, spend, impressions, clicks, leads, conversations, results = row
                account_name = canonical_account_name(account_id, source_name)
                result_count = int(results or 0)
                result_cost = float(spend or 0) / result_count if result_count else None
                sections.append(
                    f"- {account_name} / {campaign_name}: investimento=R$ {_metric(spend, 2)}, "
                    f"impressões={int(impressions or 0)}, cliques={int(clicks or 0)}, "
                    f"leads={int(leads or 0)}, conversas={int(conversations or 0)}, "
                    f"resultados={result_count}, custo por resultado=R$ {_metric(result_cost, 2)}"
                )

    return "\n".join(sections)


def db_context_summary(question: str, days: int = 30) -> str:
    if os.getenv("AGENT_DB_ENABLED", "true").strip().lower() not in {"1", "true", "yes", "on"}:
        return ""

    try:
        with get_db_conn() as conn:
            row = conn.execute(
                """
                SELECT
                  SUM(spend) AS investimento,
                  SUM(leads) AS leads,
                  SUM(conversations) AS conversas,
                  SUM(results) AS resultados
                FROM vw_meta_campaign_summary_daily
                WHERE CAST(date_start AS DATE) >= current_date - ?
                """,
                [days],
            ).fetchone()
            top = conn.execute(
                """
                SELECT m.ad_account_id,
                  COALESCE(NULLIF(d.account_name, ''), CAST(m.ad_account_id AS VARCHAR)) AS account_name,
                  m.campaign_name,
                  SUM(m.spend) AS investimento,
                  SUM(m.leads) AS leads,
                  SUM(m.conversations) AS conversas,
                  SUM(m.results) AS resultados
                FROM vw_meta_campaign_summary_daily m
                LEFT JOIN vw_dim_adaccounts d ON d.ad_account_id = m.ad_account_id
                WHERE CAST(m.date_start AS DATE) >= current_date - ?
                  AND COALESCE(NULLIF(d.account_name, ''), CAST(m.ad_account_id AS VARCHAR)) IN ({})
                GROUP BY 1, 2, 3
                ORDER BY investimento DESC
                LIMIT 10
                """.format(", ".join("?" for _ in ACCOUNT_RULES)),
                [days, *[rule["name"] for rule in ACCOUNT_RULES]],
            ).fetchall()
    except Exception:
        return "[Dados de contas indisponíveis no serviço Gold. Não invente números.]"

    if not row:
        return "[DB sem dados]"

    investimento = float(row[0] or 0)
    leads = float(row[1] or 0)
    conversas = float(row[2] or 0)
    resultados = float(row[3] or 0)
    custo_txt = f"{investimento / resultados:.2f}" if resultados else "n/a"

    top_lines = []
    for account_id, source_name, name, inv, l, c, result_count in top:
        display_name = canonical_account_name(account_id, source_name)
        top_lines.append(
            f"- {display_name} / {name}: investimento=R$ {float(inv or 0):.2f}, "
            f"leads={int(l or 0)}, conversas={int(c or 0)}, resultados={int(result_count or 0)}"
        )
    top_txt = "\n".join(top_lines) if top_lines else "- sem campanhas"

    with get_db_conn() as account_conn:
        account_context = _account_focus_context(account_conn, question, days)
    account_context_block = f"\n{account_context}" if account_context else ""

    return (
        f"[Resumo DB ultimos {days} dias]\n"
        f"investimento=R$ {investimento:.2f}, leads={int(leads)}, conversas={int(conversas)}, "
        f"resultados={int(resultados)}, custo_por_resultado=R$ {custo_txt}\n"
        f"[Top campanhas por investimento]\n{top_txt}"
        f"{account_context_block}"
    )


def enforce_access_answer(answer: str, db_context: str, question: str) -> str:
    txt = answer.strip()
    low = _normalize_text(txt)
    if not txt:
        return f"Nao consegui gerar texto. Contexto atual:\n\n{db_context}"
    if any(p in low for p in FORBIDDEN_ACCESS_PHRASES):
        return (
            "Tenho acesso de leitura ao banco do BI e vou responder com base nele.\n\n"
            f"Pergunta: {question}\n\n"
            f"Contexto de dados:\n{db_context}"
        )
    return txt


def validate_sql(sql: str) -> None:
    q = sql.strip().lower()
    if not q.startswith("select"):
        raise RuntimeError("Apenas SELECT e permitido.")
    forbidden = [" insert ", " update ", " delete ", " drop ", " alter ", " create ", " truncate ", " attach ", " detach "]
    padded = f" {q} "
    for token in forbidden:
        if token in padded:
            raise RuntimeError("Comando SQL nao permitido.")
    forbidden_patterns = [
        "read_csv",
        "read_csv_auto",
        "read_parquet",
        "read_json",
        "read_text",
        "read_blob",
        "glob(",
        "from_csv_auto",
        "parquet_scan",
        "sqlite_scan",
        "postgres_scan",
        "httpfs",
    ]
    for token in forbidden_patterns:
        if token in q:
            raise RuntimeError("Funcao SQL nao permitida.")
    if ";" in q[:-1]:
        raise RuntimeError("Somente uma query por requisicao.")


def run_readonly_query(sql: str, limit_rows: int = 300) -> dict[str, Any]:
    validate_sql(sql)
    with get_db_conn() as conn:
        limited_sql = f"SELECT * FROM ({sql}) t LIMIT {int(limit_rows)}"
        df = conn.execute(limited_sql).df()
    return {
        "columns": list(df.columns),
        "rows": df.fillna("").to_dict(orient="records"),
        "row_count": int(df.shape[0]),
    }


def groq_chat(question: str, history: list[dict[str, Any]], db_context: str = "") -> str:
    relay_key = os.getenv("LLM_API_KEY", "").strip() or os.getenv("FREELLMAPI_API_KEY", "").strip()
    api_key = relay_key or os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("LLM_API_KEY/FREELLMAPI_API_KEY ou GROQ_API_KEY nao configurado em config/.env.")

    # Modelo já validado nesta conta Groq e usado anteriormente pelo BI.
    use_relay = bool(relay_key)
    base_url = (os.getenv("LLM_BASE_URL", "").strip() or os.getenv("FREELLMAPI_BASE_URL", "").strip()) if use_relay else "https://api.groq.com/openai"
    base_url = base_url.rstrip("/")
    model = (os.getenv("LLM_MODEL", "").strip() or os.getenv("FREELLMAPI_MODEL", "").strip()) if use_relay else os.getenv("GROQ_MODEL", "openai/gpt-oss-20b").strip()
    model = model or "auto:smart"
    custom_prompt = os.getenv("AGENT_SYSTEM_PROMPT", "").strip()
    system_prompt = (
        (custom_prompt + " ")
        if custom_prompt
        else ""
    ) + (
        DEFAULT_SYSTEM_PROMPT
        + " NUNCA diga que nao tem acesso ao banco. "
        + "Se houver contexto de dados, responda com os numeros."
    )

    messages: list[dict[str, str]] = [{"role": "system", "content": system_prompt}]
    if db_context:
        messages.append(
            {
                "role": "system",
                "content": (
                    "Voce tem acesso de leitura ao banco e o contexto abaixo e real. "
                    "Use estes numeros na resposta. "
                    "Se a pergunta citar uma conta e ela estiver no contexto, responda com os numeros dela.\n\n"
                    f"{db_context}"
                ),
            }
        )
    messages.extend(history[-8:])
    messages.append({"role": "user", "content": question})

    payload = {
        "model": model,
        "messages": messages,
        "temperature": 0.2,
    }

    try:
        response = requests.post(
            f"{base_url}/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
                "Accept": "application/json",
                "User-Agent": "facebook-ads-bi-agent/1.0",
            },
            json=payload,
            timeout=45,
        )
    except requests.RequestException as err:
        raise RuntimeError(f"Erro de rede ao chamar Groq: {err}") from err

    if response.status_code >= 400:
        raise RuntimeError(f"Erro Groq HTTP {response.status_code}: {response.text}")

    data = response.json()
    choices = data.get("choices") or []
    if not choices:
        raise RuntimeError("Groq retornou resposta vazia.")
    msg = choices[0].get("message") or {}
    content = str(msg.get("content") or "").strip()
    return enforce_access_answer(content or "Sem resposta.", db_context, question)


class Handler(BaseHTTPRequestHandler):
    def _allowed_origin(self) -> str:
        origin = self.headers.get("Origin", "")
        allowed = {
            x.strip()
            for x in os.getenv("AGENT_ALLOWED_ORIGINS", "http://127.0.0.1:5500,http://localhost:5500").split(",")
            if x.strip()
        }
        return origin if origin in allowed else ""

    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        origin = self._allowed_origin()
        if origin:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self._send_json(200, {"ok": True})

    def do_POST(self) -> None:
        path = self.path.rstrip("/")
        if path not in {"/api/groq/chat", "/api/groq/sql"}:
            self._send_json(404, {"error": "not_found"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length).decode("utf-8") if length else "{}"
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            self._send_json(400, {"error": "json_invalido"})
            return

        try:
            if path == "/api/groq/sql":
                if os.getenv("AGENT_SQL_ENABLED", "false").strip().lower() not in {"1", "true", "yes", "on"}:
                    self._send_json(403, {"error": "sql_endpoint_desabilitado"})
                    return
                expected_token = os.getenv("AGENT_SQL_TOKEN", "").strip()
                supplied_token = self.headers.get("Authorization", "").removeprefix("Bearer ").strip()
                if not expected_token or supplied_token != expected_token:
                    self._send_json(401, {"error": "nao_autenticado"})
                    return
                sql = str(payload.get("sql") or "").strip()
                if not sql:
                    self._send_json(400, {"error": "sql_obrigatorio"})
                    return
                result = run_readonly_query(sql, int(payload.get("limit", 300) or 300))
                self._send_json(200, result)
                return

            question = str(payload.get("question") or "").strip()
            history = payload.get("history") or []
            if not question:
                self._send_json(400, {"error": "question_obrigatoria"})
                return
            days = int(payload.get("db_days", 30) or 30)
            context = db_context_summary(question=question, days=days)
            answer = groq_chat(question, history if isinstance(history, list) else [], context)
            self._send_json(200, {"answer": answer})
        except Exception as err:
            self._send_json(500, {"error": str(err)})

    def log_message(self, fmt: str, *args: Any) -> None:
        return


def main() -> None:
    load_env_file()
    host = os.getenv("GROQ_HOST", "127.0.0.1")
    port = int(os.getenv("GROQ_PORT", "8001"))
    server = HTTPServer((host, port), Handler)
    print(f"Groq agent API em http://{host}:{port}/api/groq/chat")
    print(f"SQL leitura em http://{host}:{port}/api/groq/sql (desabilitado por padrao)")
    server.serve_forever()


if __name__ == "__main__":
    main()
