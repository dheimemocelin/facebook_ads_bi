import json
import os
import re
import unicodedata
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Any

import duckdb
import requests


DEFAULT_SYSTEM_PROMPT = (
    "Voce e um especialista em Meta Ads e BI com acesso de leitura ao banco de dados do dashboard. "
    "Responda sempre em portugues-BR, objetivo e pratico. "
    "Quando houver contexto do banco, use os numeros na resposta."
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


def _extract_terms(question: str) -> list[str]:
    q = _normalize_text(question)
    tokens = re.findall(r"[a-z0-9]{4,}", q)
    stop = {
        "conta",
        "dados",
        "sobre",
        "para",
        "como",
        "quero",
        "pode",
        "passar",
        "tenho",
        "meta",
        "campanha",
        "campanhas",
        "resultado",
        "resultados",
        "custo",
        "leads",
        "conversas",
    }
    out: list[str] = []
    seen = set()
    for token in tokens:
        if token in stop or token in seen:
            continue
        out.append(token)
        seen.add(token)
    return out


def _account_focus_context(question: str, days: int) -> str:
    terms = _extract_terms(question)
    if not terms:
        return ""
    try:
        with get_db_conn() as conn:
            rows = conn.execute(
                """
                SELECT
                  ad_account_id,
                  ad_account_name,
                  SUM(spend) AS investimento,
                  SUM(leads_form) AS leads_form,
                  SUM(conversas_iniciadas) AS conversas,
                  CASE
                    WHEN SUM(leads_form) > 0 THEN SUM(spend) / SUM(leads_form)
                    WHEN SUM(conversas_iniciadas) > 0 THEN SUM(spend) / SUM(conversas_iniciadas)
                    ELSE NULL
                  END AS custo_resultado
                FROM fact_account_daily
                WHERE date >= current_date - ?
                GROUP BY 1,2
                ORDER BY investimento DESC
                """,
                [days],
            ).fetchall()
    except Exception:
        return ""

    matched: list[tuple[Any, ...]] = []
    for row in rows:
        name_norm = _normalize_text(row[1] or "")
        if any(term in name_norm for term in terms):
            matched.append(row)

    if not matched:
        return ""

    lines = []
    for account_id, account_name, inv, leads, convs, cpr in matched[:5]:
        cpr_txt = f"{float(cpr):.2f}" if cpr is not None else "n/a"
        lines.append(
            f"- {account_name} ({account_id}): investimento={float(inv or 0):.2f}, "
            f"leads_form={int(leads or 0)}, conversas={int(convs or 0)}, custo_resultado={cpr_txt}"
        )
    return "[Conta(s) relacionada(s) a pergunta]\n" + "\n".join(lines)


def db_context_summary(question: str, days: int = 30) -> str:
    if os.getenv("AGENT_DB_ENABLED", "true").strip().lower() not in {"1", "true", "yes", "on"}:
        return ""

    try:
        with get_db_conn() as conn:
            row = conn.execute(
                """
                SELECT
                  SUM(spend) AS investimento,
                  SUM(leads_form) AS leads_form,
                  SUM(conversas_iniciadas) AS conversas,
                  CASE
                    WHEN SUM(leads_form) > 0 THEN SUM(spend) / SUM(leads_form)
                    WHEN SUM(conversas_iniciadas) > 0 THEN SUM(spend) / SUM(conversas_iniciadas)
                    ELSE NULL
                  END AS custo_resultado
                FROM fact_campaign_daily
                WHERE date_start >= current_date - ?
                """,
                [days],
            ).fetchone()
            top = conn.execute(
                """
                SELECT
                  campaign_name,
                  SUM(spend) AS investimento,
                  SUM(leads_form) AS leads_form,
                  SUM(conversas_iniciadas) AS conversas
                FROM fact_campaign_daily
                WHERE date_start >= current_date - ?
                GROUP BY 1
                ORDER BY investimento DESC
                LIMIT 5
                """,
                [days],
            ).fetchall()
    except Exception as err:
        return f"[DB indisponivel: {err}]"

    if not row:
        return "[DB sem dados]"

    investimento = float(row[0] or 0)
    leads = float(row[1] or 0)
    conversas = float(row[2] or 0)
    custo = row[3]
    custo_txt = f"{float(custo):.2f}" if custo is not None else "n/a"

    top_lines = []
    for name, inv, l, c in top:
        top_lines.append(
            f"- {name}: investimento={float(inv or 0):.2f}, leads={int(l or 0)}, conversas={int(c or 0)}"
        )
    top_txt = "\n".join(top_lines) if top_lines else "- sem campanhas"

    account_focus = _account_focus_context(question, days)
    account_focus_block = f"\n{account_focus}" if account_focus else ""

    return (
        f"[Resumo DB ultimos {days} dias]\n"
        f"investimento={investimento:.2f}, leads_form={int(leads)}, conversas={int(conversas)}, custo_resultado={custo_txt}\n"
        f"[Top campanhas por investimento]\n{top_txt}"
        f"{account_focus_block}"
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
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GROQ_API_KEY nao configurado em config/.env.")

    model = os.getenv("GROQ_MODEL", "llama-3.1-8b-instant").strip()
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
            "https://api.groq.com/openai/v1/chat/completions",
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
    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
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
    host = os.getenv("GROQ_HOST", "0.0.0.0")
    port = int(os.getenv("GROQ_PORT", "8001"))
    server = HTTPServer((host, port), Handler)
    print(f"Groq agent API em http://{host}:{port}/api/groq/chat")
    print(f"SQL leitura em http://{host}:{port}/api/groq/sql")
    server.serve_forever()


if __name__ == "__main__":
    main()
