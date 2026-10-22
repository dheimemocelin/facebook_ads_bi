# Guia Operacional - Meta BI

## 1. Visao geral

Este projeto coleta dados de anuncios Meta (e opcionalmente RD Station), transforma em camadas Bronze/Silver/Gold e publica um BI Web em `web/index.html`.

Fluxo principal:

1. Extract (Meta + RD)
2. Transform (padronizacao no Silver)
3. Build Gold (views DuckDB + exports CSV/Parquet)
4. BI Web lendo `data/gold/exports/*`

## 2. Estrutura de pastas

```text
facebook_ads/
  config/
    .env
  data/
    bronze/
      meta_campaign_daily/
      meta_campaign_age_daily/
      meta_adaccounts/
      meta_organic_daily/
      leads_raw/
      rdstation_contacts/
    silver/
      meta_campaign_metrics_daily/
      meta_campaign_age_daily/
      meta_organic_daily/
      leads/
    gold/
      exports/
  warehouse/
    warehouse.duckdb
  src/
    extract/
    transform/
    pipelines/
    utils/
  web/
    index.html
    login.html
    auth.js
    styles.css
    app.js
  scripts/
    register_daily_task.ps1
    unregister_daily_task.ps1
```

## 3. Pre-requisitos

- Windows + PowerShell
- Python 3.11+
- Internet para Meta/RD APIs
- Token Meta valido
- (Opcional) Token RD
- (Opcional) cloudflared para dominio

## 4. Configuracao (`config/.env`)

### 4.1 Meta Ads

```env
META_ACCESS_TOKEN=...
META_API_VERSION=v24.0
META_FETCH_AD_IMAGES=false
META_IMAGES_SINCE=2026-01-01
META_ORGANIC_PAGE_IDS=1234567890,0987654321
META_ORGANIC_IG_USER_IDS=1784...
META_ORGANIC_AUTODISCOVER_IDS=true
META_ORGANIC_PAGE_METRICS=page_impressions,page_reach,page_engaged_users
META_ORGANIC_IG_METRICS=impressions,reach,profile_views
```

Notas:

- `META_FETCH_AD_IMAGES=true` baixa imagens de criativos para `data/gold/exports/ad_images/`.
- `META_IMAGES_SINCE` limita desde qual data baixa imagens.
- `META_ORGANIC_PAGE_IDS` e `META_ORGANIC_IG_USER_IDS` habilitam a coleta de organico (se ambos vazios, o passo de organico e ignorado).
- `META_ORGANIC_AUTODISCOVER_IDS=true` tenta descobrir IDs em `/me/accounts` quando os IDs nao forem informados manualmente.
- Os metricos de organico podem ser ajustados por `META_ORGANIC_PAGE_METRICS` e `META_ORGANIC_IG_METRICS`.

### 4.2 RD Station (opcional)

```env
RD_ENABLED=false
RD_ACCESS_TOKEN=...
RD_API_BASE_URL=https://api.rd.services
RD_CONTACTS_ENDPOINT=/platform/contacts
RD_DAILY_LOOKBACK_DAYS=2
RD_BACKFILL_DAYS=90
RD_TIMEOUT_SEC=60
RD_PAGE_SIZE=100
RD_MAX_PAGES=300
RD_SLEEP_SEC=0.2
RD_MAX_RETRIES=4
RD_FAIL_ON_ERROR=false
```

Notas:

- Se `RD_ENABLED=false`, o pipeline ignora RD.
- Se RD falhar com 500 e `RD_FAIL_ON_ERROR=false`, pipeline segue vivo.

### 4.3 Agente IA (opcional)

```env
GROQ_API_KEY=...
GROQ_MODEL=llama-3.1-8b-instant
AGENT_DB_ENABLED=true
AGENT_DB_PATH=warehouse/warehouse.duckdb
AGENT_SQL_ENABLED=false
AGENT_ALLOWED_ORIGINS=http://127.0.0.1:5500,http://localhost:5500
AGENT_SYSTEM_PROMPT=
```

## 5. Setup inicial

```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
```

## 6. Execucao das pipelines

### 6.1 Backfill (historico 60 dias)

```powershell
.\.venv\Scripts\python.exe -m src.pipelines.backfill_60d
```

Pipeline executa:

1. `pull_meta_adaccounts`
2. `pull_meta_insights_60d`
3. `pull_meta_insights_age(days=60)`
4. `pull_meta_organic_insights(days=60)`
5. `pull_rd_contacts(mode="backfill")`
6. `transform_meta_to_silver`
7. `build_gold_views`

### 6.2 Daily job (dia anterior)

```powershell
.\.venv\Scripts\python.exe -m src.pipelines.daily_job
```

Pipeline executa:

1. `pull_meta_adaccounts`
2. `pull_meta_insights_yesterday`
3. `pull_meta_insights_age(days=1)`
4. `pull_meta_organic_insights(days=1)`
5. `pull_rd_contacts(mode="daily")`
6. `transform_meta_to_silver`
7. `build_gold_views`

## 7. Saidas geradas

### 7.1 Bronze

- `data/bronze/meta_adaccounts/*.parquet`
- `data/bronze/meta_campaign_daily/*.parquet`
- `data/bronze/meta_campaign_age_daily/*.parquet`
- `data/bronze/meta_organic_daily/*.parquet`
- `data/bronze/leads_raw/**/*.(csv|xlsx)`
- `data/bronze/rdstation_contacts/*.parquet`

### 7.2 Silver

- `data/silver/meta_campaign_metrics_daily/meta_campaign_metrics_daily.parquet`
- `data/silver/meta_campaign_age_daily/meta_campaign_age_daily.parquet`
- `data/silver/meta_organic_daily/meta_organic_daily.parquet`
- `data/silver/leads/leads.parquet`
- `data/silver/leads/leads_master.parquet`

### 7.3 Gold exports

- `fact_campaign_daily.csv|parquet`
- `fact_campaign_age_daily.csv|parquet`
- `fact_account_daily.csv|parquet`
- `agg_account_monthly.csv|parquet`
- `fact_organic_daily.csv|parquet`
- `dim_adaccounts.csv|parquet`
- `leads_events.csv|parquet`
- `leads_consorcio_enriched.csv|parquet`
- `leads_master.csv|parquet`
- `leads_contact_multiconta.csv|parquet`
- `pipeline_status.json`

## 8. Regras de KPI no BI

Principais definicoes atuais no dashboard:

- Investimento = `SUM(spend)`
- Leads (Form) = soma de `actions[action_type='onsite_conversion.lead_grouped']`
- Conversas = prioridade:
  - `onsite_conversion.total_messaging_connection`
  - fallback: `onsite_conversion.messaging_conversation_started_7d`
- Resultados = `Leads + Conversas`
- Custo por Resultado = `Investimento / Resultados`

## 9. BI Web

Subir local:

```powershell
.\.venv\Scripts\python.exe -m src.app.secure_bi_server --host 127.0.0.1 --port 5500
```

Acessos:

- BI: `http://localhost:5500/web/index.html`
- Login: `http://localhost:5500/web/login.html`

## 10. Login

Credenciais do BI ficam no backend, em `config/.env`:

```env
BI_USERNAME=admin
BI_PASSWORD_HASH=...
BI_SESSION_SECRET=...
BI_SESSION_HOURS=12
```

Gerar hash de senha:

```powershell
.\.venv\Scripts\python.exe -m src.app.secure_bi_server --hash-password "SUA_SENHA_FORTE"
```

## 11. Publicacao via Cloudflare Tunnel

Exemplo de `C:\Users\<usuario>\.cloudflared\config.yml`:

```yml
tunnel: <UUID_DO_TUNNEL>
credentials-file: C:\Users\<usuario>\.cloudflared\<UUID_DO_TUNNEL>.json

ingress:
  - hostname: bi.seudominio.com.br
    service: http://localhost:5500
  - hostname: n8n.seudominio.com.br
    service: http://localhost:5678
  - service: http_status:404
```

Rodar tunnel:

```powershell
cloudflared tunnel --config C:\Users\<usuario>\.cloudflared\config.yml run tunnel-n8n
```

## 12. Agendamento automatico (07:00)

Criar tarefa:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/register_daily_task.ps1 -Time 07:00
```

Consultar:

```powershell
schtasks /Query /TN "FacebookAdsDailyJob" /V /FO LIST
```

Remover:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/unregister_daily_task.ps1
```

## 13. Monitoramento e status

Arquivo de status:

- `data/gold/exports/pipeline_status.json`

Campos importantes:

- `status`: `ok` ou `error`
- `run_type`: `daily` ou `backfill`
- `started_at`, `finished_at`, `duration_seconds`
- `step`
- `error_message`
- `last_success_at`

No BI, esse status aparece no badge de status do topo.

## 14. SQL interno do projeto

Arquivo recomendado:

- `sql/scratch.sql`

Executar query de arquivo:

```powershell
.\.venv\Scripts\python.exe -m src.utils.run_sql --file sql/scratch.sql
```

Query inline:

```powershell
.\.venv\Scripts\python.exe -m src.utils.run_sql --query "SELECT * FROM vw_meta_campaign_metrics_daily ORDER BY date_start DESC LIMIT 50"
```

Regras do runner:

- somente `SELECT`
- uma query por execucao
- leitura (`read_only=True`)

## 15. Limpeza de arquivos bronze

```powershell
.\.venv\Scripts\python.exe -m src.utils.cleanup_bronze
```

Atualmente o script remove excedentes mantendo:

- `meta_adaccounts`: ultimos 30
- `meta_campaign_daily`: ultimos 45

## 16. Troubleshooting

### 16.1 Nao atualizou dados do dia

1. Rode manualmente:

```powershell
.\.venv\Scripts\python.exe -m src.pipelines.daily_job
```

2. Verifique status:

```powershell
Get-Content data\gold\exports\pipeline_status.json
```

### 16.2 Meta 403/401 em algumas contas

- Conta sem permissao/token expirado.
- Extrator pula conta com erro e segue nas demais.

### 16.3 RD 401

- `RD_ACCESS_TOKEN` invalido ou expirado.
- Atualize token em `config/.env`.

### 16.4 RD 500/502

- Instabilidade do lado RD.
- Com `RD_FAIL_ON_ERROR=false`, pipeline continua sem RD naquele run.

### 16.5 BI remoto nao reflete alteracoes

1. Reinicie servidor HTTP local.
2. Reinicie cloudflared.
3. Force refresh no navegador (`Ctrl+F5`).

### 16.6 Porta 5500 ocupada

Use outra porta:

```powershell
.\.venv\Scripts\python.exe -m src.app.secure_bi_server --host 127.0.0.1 --port 5501
```

## 17. Operacao recomendada

Para manter estavel:

1. Backfill quando trocar token/contas.
2. Daily job agendado 07:00.
3. Monitorar `pipeline_status.json` diariamente.
4. Limpar bronze periodicamente.
5. Revisar token Meta/RD antes de expirar.
