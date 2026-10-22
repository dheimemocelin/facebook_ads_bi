import { el } from "../utils/dom.js";
import { aggregate, campaignPerformance, dailySeries } from "../domain/metrics.js";
import { evaluateCampaign } from "../diagnostics/evaluateCampaign.js";
import { getMetricDeltaSemantic } from "../domain/metricSemantics.js";
import { formatCurrency, formatNumber, formatPercent } from "../utils/formatters.js";
import { CampaignsChart } from "../components/CampaignsChart.js";
import { CampaignsTable } from "../components/CampaignsTable.js";
import { accountIsSelected } from "../app/state.js";

const change = (current, previous) => previous ? (current - previous) / previous : null;
const metricFor = (key, metrics) => key === "cpl" ? metrics.cpl : key === "costPerConversation" ? metrics.costPerConversation : metrics[key];

function kpi(label, value, key, current, previous) {
  const delta = change(metricFor(key, current), metricFor(key, previous));
  const semanticKey = key === "leads" || key === "conversations" ? "results" : key === "costPerConversation" ? "cpc" : key;
  const semantic = getMetricDeltaSemantic(semanticKey, delta);
  return el("div", { className: `campaign-kpi ${["spend", "leads", "cpl"].includes(key) ? "primary" : "secondary"}`, children: [
    el("span", { text: label }), el("strong", { text: value }),
    el("small", { className: `metric-delta ${semantic}`, text: delta === null ? "—" : `${delta >= 0 ? "↑" : "↓"} ${Math.abs(delta * 100).toFixed(1).replace(".", ",")}%` }),
  ] });
}

function buildFunnel(metrics) {
  const values = [
    { label: "Impressões", value: metrics.impressions },
    { label: "Alcance", value: metrics.reach },
    { label: "Cliques", value: metrics.clicks },
    { label: "Resultados", value: metrics.leads + metrics.conversations, detail: `${formatNumber(metrics.leads)} leads · ${formatNumber(metrics.conversations)} conversas` },
  ];
  const stages = values.filter((stage, index) => stage.value > 0 || index === 0).map((stage, index, list) => ({ ...stage, rate: index ? (list[index - 1].value ? stage.value / list[index - 1].value : null) : null }));
  let bottleneck = null;
  stages.slice(1).forEach((stage, index) => { if (stage.rate !== null && (!bottleneck || stage.rate < bottleneck.rate)) bottleneck = { from: stages[index].label, to: stage.label, rate: stage.rate }; });
  stages.bottleneck = bottleneck;
  return stages;
}

function decorateCampaignRows(currentRows, previousRows, current) {
  const previousByName = new Map(campaignPerformance(previousRows).map((row) => [row.name, row]));
  return campaignPerformance(currentRows).map((row) => {
    const diagnosis = evaluateCampaign(row, current.cpl, current.results);
    const previous = previousByName.get(row.name) || {};
    const deltas = {};
    ["spend", "leads", "conversations", "cpl", "ctr", "cpc", "frequency"].forEach((key) => { deltas[key] = previous[key] === undefined ? null : change(row[key], previous[key]); });
    return { ...row, diagnostic: diagnosis.label || "Estável", diagnosticClass: diagnosis.severity === "critical" ? "danger" : diagnosis.severity === "warning" ? "warning" : diagnosis.severity === "opportunity" ? "success" : "neutral", deltas };
  });
}

export function CampaignsPage({ state, data }) {
  if (data.loadingCampaigns) return el("section", { className: "entity-page", children: [el("div", { className: "data-loading-panel", text: "Carregando campanhas e indicadores..." })] });
  const campaigns = Array.isArray(data.campaigns) ? data.campaigns : [];
  const accountRows = campaigns.filter((row) => accountIsSelected(row, state));
  const currentRows = accountRows.filter((row) => row.date >= state.startDate && row.date <= state.endDate);
  const previousRows = state.previousStart ? accountRows.filter((row) => row.date >= state.previousStart && row.date <= state.previousEnd) : [];
  const current = aggregate(currentRows); const previous = aggregate(previousRows);
  const metrics = { ...current, costPerConversation: current.conversations ? current.spend / current.conversations : 0 };
  const previousMetrics = { ...previous, costPerConversation: previous.conversations ? previous.spend / previous.conversations : 0 };
  const rows = decorateCampaignRows(currentRows, previousRows, current);
  const page = el("section", { className: "campaigns-page", attrs: { "aria-labelledby": "campaigns-page-title" } });
  page.append(
    el("header", { className: "campaigns-page-header", children: [el("div", { children: [el("span", { className: "campaigns-eyebrow", text: "Performance" }), el("h1", { attrs: { id: "campaigns-page-title" }, text: "Campanhas" }), el("p", { text: "Acompanhe investimento, resultados e os sinais que merecem investigação." })] }), el("span", { className: "campaigns-row-count", text: `${rows.length} campanhas no período` })] }),
    el("div", { className: "campaign-kpi-strip", children: [kpi("Investimento", formatCurrency(current.spend), "spend", metrics, previousMetrics), kpi("Leads", formatNumber(current.leads), "leads", metrics, previousMetrics), kpi("Conversas", formatNumber(current.conversations), "conversations", metrics, previousMetrics), kpi("CPL", current.results ? formatCurrency(current.cpl) : "—", "cpl", metrics, previousMetrics), kpi("Custo por conversa", current.conversations ? formatCurrency(metrics.costPerConversation) : "—", "costPerConversation", metrics, previousMetrics), kpi("CTR", current.impressions ? formatPercent(current.ctr) : "—", "ctr", metrics, previousMetrics)] }),
    CampaignsChart({ currentSeries: dailySeries(currentRows), previousSeries: dailySeries(previousRows) }),
    CampaignsTable({ rows: rows.slice(0, 10) }),
  );
  return page;
}
