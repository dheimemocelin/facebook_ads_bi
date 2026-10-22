import { dailySeries } from "../domain/metrics.js";
import { comparePeriods } from "../domain/comparisons.js";
import { buildPeriodSummary } from "../domain/periodSummary.js";
import { evaluateAccount } from "../diagnostics/evaluateAccount.js";
import { evaluateCampaign } from "../diagnostics/evaluateCampaign.js";
import { getMetricDeltaSemantic } from "../domain/metricSemantics.js";
import { MetricCard } from "../components/MetricCard.js";
import { PerformanceChart } from "../components/PerformanceChart.js";
import { AttentionPanel } from "../components/AttentionPanel.js";
import { CampaignTable } from "../components/CampaignTable.js";
import { formatCurrency, formatNumber, formatPercent } from "../utils/formatters.js";
import { el } from "../utils/dom.js";
import { accountIsSelected } from "../app/state.js";

export function OverviewPage({ state, data, onChange }) {
  const page = el("section", { className: "overview-layout" });
  if (data.loadingCampaigns) { page.append(el("div", { className: "data-loading-panel", children: [el("span", { className: "loading-dot" }), el("strong", { text: "Carregando campanhas e indicadores..." }), el("p", { text: "A tela será atualizada assim que os dados reais terminarem de carregar." })] })); return page; }
  const accounts = data.accounts.filter((row) => accountIsSelected(row, state));
  const baseRows = data.campaigns.filter((row) => accountIsSelected(row, state));
  const current = baseRows.filter((row) => row.date >= state.startDate && row.date <= state.endDate);
  const previous = state.previousStart ? baseRows.filter((row) => row.date >= state.previousStart && row.date <= state.previousEnd) : [];
  const comparison = comparePeriods(current, previous, accounts, accounts);
  const evaluation = evaluateAccount(current, comparison.previous);
  const campaigns = evaluation.campaigns.map((row) => ({ ...row, diagnostic: evaluateCampaign(row, evaluation.referenceCpl, evaluation.referenceResults) }));
  const totals = comparison.current;
  const hasCurrentData = current.length > 0;
  const display = (value, formatter) => hasCurrentData ? formatter(value) : "—";
  const primary = el("div", { className: "metric-grid", attrs: { "aria-label": "Indicadores principais" } });
  [["Investimento", display(totals.spend, formatCurrency), "spend"], ["Resultados / Leads", display(totals.results, formatNumber), "results"], ["Custo por resultado / CPL", display(totals.cpl, formatCurrency), "cpl"], ["CTR", display(totals.ctr, formatPercent), "ctr"], ["CPC", display(totals.cpc, formatCurrency), "cpc"], ["Frequência", hasCurrentData && totals.frequency ? totals.frequency.toFixed(2).replace(".", ",") : "—", "frequency"]].forEach(([label, value, metric], index) => primary.append(MetricCard({ label, value, change: hasCurrentData ? comparison.deltas[metric] : null, semantic: getMetricDeltaSemantic(metric, hasCurrentData ? comparison.deltas[metric] : null), primary: index < 3 })));
  const summary = buildPeriodSummary(totals, comparison.previous, campaigns);
  const emptySummary = { ...summary, status: "Sem dados no período", headline: "Período sem dados", explanation: "Não há registros disponíveis para este recorte. Selecione outro período para acompanhar a performance." };
  const analytics = el("div", { className: "analytics-grid", children: [PerformanceChart({ series: dailySeries(current), initialMetric: state.metric, onMetricChange: (metric) => onChange({ metric }) }), AttentionPanel({ alerts: hasCurrentData ? evaluation.alerts : [], summary: hasCurrentData ? summary : emptySummary })] });
  page.append(primary, analytics, CampaignTable(hasCurrentData ? campaigns : []));
  return page;
}
