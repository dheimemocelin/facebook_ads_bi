# Operação

Na raiz da instalação, com fontes configuradas:

```powershell
# Histórico / atualização de D-1
.\.venv\Scripts\python.exe -m src.pipelines.backfill_60d
.\.venv\Scripts\python.exe -m src.pipelines.daily_job
# Reprocessamento local, sem nova extração
.\.venv\Scripts\python.exe -m src.transform.transform_meta_to_silver
.\.venv\Scripts\python.exe -m src.transform.build_gold_views
```

Etapas: contas, métricas, idade, orgânico, RD, Lead Ads, Silver e Gold. Fontes
opcionais podem registrar avisos sem interromper a execução. Os comandos gravam
dados: execute somente com autorização sobre as fontes configuradas.

## Agendamento Windows

```powershell
powershell -ExecutionPolicy Bypass -File scripts/register_daily_task.ps1 -Time 07:00
schtasks /Query /TN "FacebookAdsDailyJob" /V /FO LIST
```

O registro pode substituir tarefa com o mesmo nome. Para remover esse agendamento,
use `scripts/unregister_daily_task.ps1`. Preparar a distribuição não agenda nada.

## Verificação e manutenção

Confira `data/gold/exports/pipeline_status.json`: `status`, `step`, horários,
`last_success_at` e `details.warnings`. Verifique datas/cobertura dos exports.
Logs também podem revelar dados privados.

```powershell
python -m compileall -q src
node --check web/app.js
node --check web/auth.js
```

Esses checks são de sintaxe, não funcionais. Teste login, filtros, comparação,
ausência de dados e relatórios com fonte de teste própria.

| Problema | Verificação |
| --- | --- |
| Sem gráficos | Exports existentes, cobertura e filtros |
| Erro Meta | Token e permissões de cada conta |
| Carga incompleta | Avisos, datas e fontes opcionais |
| Sem IA | Porta 8001, chave, modelo e origem autorizada |
| Porta ocupada | Outra porta; ajuste origens do agente |
| XLSX não abre | `openpyxl` opcional ou conversão para CSV |
| Banco copiado falha | Caminhos de views e Parquet dependentes |

Faça backup privado antes da manutenção. `cleanup_bronze` remove snapshots antigos:
revise retenção e backup antes de executá-lo.
