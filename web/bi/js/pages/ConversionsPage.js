import { el } from "../utils/dom.js";
import { aggregate, dailySeries } from "../domain/metrics.js";
import { formatCurrency, formatNumber, formatPercent } from "../utils/formatters.js";
import { accountIsSelected } from "../app/state.js";
import { isMql, leadsForState } from "../domain/leadUtils.js";
import { CampaignLeadInsights } from "../components/CampaignLeadInsights.js";
import { CampaignsFunnel } from "../components/CampaignsFunnel.js";
import { CampaignsChart } from "../components/CampaignsChart.js";
import { ConversionRatesChart } from "../components/ConversionRatesChart.js";
import { InvestmentMixChart } from "../components/InvestmentMixChart.js";

const card = (label, value, detail, tone = "blue") =>
  el("div", { className: `conversion-kpi ${tone}`, children: [el("span", { text: label }), el("strong", { text: value }), el("small", { text: detail })] });

export function ConversionsPage({ state, data }) {
  const campaigns = (data.campaigns || []).filter((row) => accountIsSelected(row, state) && row.date >= state.startDate && row.date <= state.endDate);
  const previous = (data.campaigns || []).filter((row) => accountIsSelected(row, state) && state.previousStart && row.date >= state.previousStart && row.date <= state.previousEnd);
  const metrics = aggregate(campaigns);
  const leads = leadsForState(data.leads || [], state);
  const mql = leads.filter(isMql).length;
  const stages = [
    { label: "Impressões", value: metrics.impressions },
    { label: "Alcance", value: metrics.reach },
    { label: "Cliques", value: metrics.clicks },
    { label: "Leads", value: metrics.leads, detail: `${formatNumber(metrics.leads)} formulários` },
    { label: "Conversas", value: metrics.conversations, detail: `${formatNumber(metrics.conversations)} iniciadas` },
  ].map((stage, index, list) => ({ ...stage, rate: index ? (list[index - 1].value ? stage.value / list[index - 1].value : null) : null }));
  stages.bottleneck = stages.slice(1).reduce((worst, stage, index) => (stage.rate !== null && (!worst || stage.rate < worst.rate) ? { from: stages[index].label, to: stage.label, rate: stage.rate } : worst), null);

  const period = state?.startDate && state?.endDate ? `${state.startDate} → ${state.endDate}` : "Período selecionado";
  const page = el("section", { className: "entity-page conversions-page" });
  page.append(
    el("header", {
      className: "entity-page-heading",
      children: [
        el("div", {
          children: [
            el("span", { className: "entity-kicker", text: "Meta BI / Operação" }),
            el("h1", { text: "Conversões" }),
            el("p", { text: "Do investimento ao lead: veja onde o volume se perde e quais contatos precisam ser qualificados." }),
          ],
        }),
        el("div", {
          className: "entity-context",
          children: [
            el("span", { className: "entity-context-label", text: "Janela analisada" }),
            el("strong", { text: period }),
            el("span", { className: "entity-context-source", text: data.loadingCampaigns ? "Atualizando dados…" : "Dados reais" }),
          ],
        }),
      ],
    })
  );
  page.append(
    el("div", {
      className: "conversion-kpi-grid",
      children: [
        card("Leads", formatNumber(metrics.leads), "gerados no Meta Ads", "blue"),
        card("Conversas", formatNumber(metrics.conversations), "iniciadas no período", "teal"),
        card("MQL", formatNumber(mql), "com intenção/status qualificado", "purple"),
        card("Taxa MQL", leads.length ? formatPercent(mql / leads.length) : "—", "MQL ÷ leads", "green"),
        card("CPL", metrics.leads ? formatCurrency(metrics.spend / metrics.leads) : "—", "investimento ÷ leads", "orange"),
      ],
    })
  );
  page.append(
    el("div", {
      className: "conversion-analytics-grid",
      children: [
        CampaignsFunnel({ stages }),
        CampaignsChart({ currentSeries: dailySeries(campaigns), previousSeries: dailySeries(previous) }),
        ConversionRatesChart({ stages }),
        InvestmentMixChart({ campaigns }),
      ],
    })
  );
  page.append(CampaignLeadInsights({ leads: data.leads || [], campaigns, state }));
  return page;
}
