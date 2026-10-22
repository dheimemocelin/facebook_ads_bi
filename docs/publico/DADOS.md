# Dados e métricas

Nenhum arquivo de dados é distribuído. Os caminhos descrevem saídas geradas localmente.

| Arquivo em `data/gold/exports/` | Papel |
| --- | --- |
| `fact_account_daily.csv` | Entrega e investimento por conta/dia |
| `fact_campaign_daily.csv` | Detalhamento usado nos recortes de campanhas/anúncios |
| `fact_campaign_age_daily.csv` | Faixa etária, quando disponível |
| `dim_adaccounts.csv` | IDs, nomes e status das contas |
| `leads_consorcio_enriched.csv` | Contatos enriquecidos; pode conter dados pessoais |
| `pipeline_status.json` | Resultado, duração, etapa e avisos da carga |

Outras saídas incluem agregados mensais, orgânico, eventos, leads consolidados e
contatos multiconta, em CSV e/ou Parquet. O contrato completo de colunas está nas
consultas de `src/transform/build_gold_views.py` e nas normalizações Silver.

| Indicador | Base |
| --- | --- |
| Investimento | Soma de `spend` |
| Leads | Ação `onsite_conversion.lead_grouped` |
| Conversas | `onsite_conversion.total_messaging_connection`, com fallback para `onsite_conversion.messaging_conversation_started_7d` |
| Resultados | Leads + conversas |
| Custo por resultado | Investimento / resultados |
| CTR | Cliques / impressões × 100 |
| CPC | Investimento / cliques |

Algumas telas chamam custo por resultado de **CPL**: não é necessariamente custo por
lead puro. O contexto do agente tem cálculos próprios; confira denominadores antes
de comparar chat e relatório. Ausência de base não significa custo zero.

Resultados não equivalem a pessoas únicas ou vendas. Leads e conversas podem contar
ações da mesma pessoa. Alcance somado entre dias/anúncios não é alcance único do
período; frequência derivada exige cautela.

A seta indica direção numérica, enquanto a cor indica interpretação: custo subir
costuma ser desfavorável. Compare períodos equivalentes e confira dados faltantes.
O relatório usa referência interna de CPL (mediana de campanhas elegíveis), não
benchmark de mercado nem meta aprovada. R$ 11,02 isoladamente não prova custo alto.
Objetivo e volume precisam acompanhar a leitura; outros painéis podem usar regras diferentes.

O funil mostra volumes e razões agregadas, não uma jornada individual comprovada.
