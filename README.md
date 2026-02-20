# facebook_ads

Pipeline de dados para Meta Ads com arquitetura Bronze/Silver/Gold e camada analitica em DuckDB.

## Estrutura

```text
facebook_ads/
  .venv/
  config/
    .env
  data/
    bronze/
      meta_campaign_daily/
      meta_adaccounts/
      leads_raw/
    silver/
      meta_campaign_metrics_daily/
      leads/
    gold/
      exports/                    # arquivos para BI
  warehouse/
    warehouse.duckdb
  src/
    extract/
    transform/
    pipelines/
    utils/
  web/
    index.html                   # BI em HTML/CSS/JS
    styles.css
    app.js
  requirements.txt
  README.md
```

## Variaveis em `config/.env`

```env
META_ACCESS_TOKEN=...
META_API_VERSION=v24.0
META_AD_ACCOUNT_ID=act_123
GROQ_API_KEY=...
GROQ_MODEL=llama-3.1-8b-instant
AGENT_DB_ENABLED=true
AGENT_DB_PATH=warehouse/warehouse.duckdb
```

## Execucao da pipeline

```bash
pip install -r requirements.txt
python -m src.pipelines.backfill_60d
python -m src.pipelines.daily_job
```

## Limpeza de bronze (retenção)

Para remover snapshots antigos do bronze e manter só os mais recentes:

```bash
python -m src.utils.cleanup_bronze
```

## Saidas para BI

`src/transform/build_gold_views.py` exporta em `data/gold/exports/`:

- `fact_campaign_daily.csv` / `.parquet`
- `fact_account_daily.csv` / `.parquet`
- `agg_account_monthly.csv` / `.parquet`

## BI web (JavaScript + HTML)

O dashboard web consome os CSVs de `data/gold/exports` e fica em `web/`.

```bash
python -m http.server 5500
```

Depois abra:

`http://localhost:5500/web/index.html`

## Aba IA (Groq)

Suba a API local do agente:

```bash
python -m src.app.groq_agent_server
```

A aba `IA` do dashboard envia perguntas para:

`http://localhost:8001/api/groq/chat`

O agente usa contexto do banco (DuckDB) em modo leitura para responder melhor.

Endpoint SQL leitura (opcional):

`POST http://localhost:8001/api/groq/sql`

## Agendamento automatico (Windows)

Para rodar automaticamente todo dia (coletando sempre o dia anterior):

```powershell
powershell -ExecutionPolicy Bypass -File scripts/register_daily_task.ps1 -Time 07:10
```

Comandos uteis:

```powershell
schtasks /Query /TN "FacebookAdsDailyJob" /V /FO LIST
powershell -ExecutionPolicy Bypass -File scripts/unregister_daily_task.ps1
```
