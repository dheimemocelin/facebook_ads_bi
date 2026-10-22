import { el } from "../utils/dom.js";
import { formatNumber } from "../utils/formatters.js";
import { aggregate } from "../domain/metrics.js";
import { hasPurchaseIntent, isMetaApi, isMql, leadAnswer, leadCode, leadDate, leadsForState, uniqueLeads } from "../domain/leadUtils.js";

const text = (value, fallback = "Sem identificação") => String(value || "").trim() || fallback;

function metric(label, value, detail = "") {
  return el("div", { className: "lead-quality-metric", children: [el("span", { text: label }), el("strong", { text: value }), detail ? el("small", { text: detail }) : null].filter(Boolean) });
}

export function CampaignLeadInsights({ leads = [], campaigns = [], state }) {
  const scoped = leadsForState(leads, state);
  const apiLeads = scoped.filter(isMetaApi);
  const qualified = scoped.filter(isMql);
  const hasQualification = scoped.some((row) => String(row.lead_status || "").trim()) || scoped.some(hasPurchaseIntent);
  const byCampaign = new Map();
  scoped.forEach((lead) => {
    const key = String(lead.campaign_id || lead.campaign_name || "unidentified");
    const item = byCampaign.get(key) || { key, name: text(lead.campaign_name), leads: 0, mql: 0, intent: 0, api: 0 };
    item.leads += 1; item.mql += isMql(lead) ? 1 : 0; item.intent += hasPurchaseIntent(lead) ? 1 : 0; item.api += isMetaApi(lead) ? 1 : 0; byCampaign.set(key, item);
  });
  const campaignNames = new Map(campaigns.map((row) => [String(row.campaign_id || ""), row.campaign_name]));
  const rows = [...byCampaign.values()].map((row) => ({ ...row, name: campaignNames.get(row.key) || row.name })).sort((a, b) => b.leads - a.leads);
  const campaignCount = rows.filter((row) => row.key !== "unidentified").length;
  const total = scoped.length;
  const uniquePeople = uniqueLeads(scoped).length;
  const mediaLeads = aggregate(campaigns).leads;
  const unmatched = Math.max(0, mediaLeads - total);
  const panel = el("article", { className: "campaign-lead-insights" });
  panel.append(
    el("div", { className: "campaign-section-heading", children: [el("div", { children: [el("h2", { text: "Leads e qualidade por campanha" }), el("p", { text: "Leads únicos no recorte atual, com intenção e código técnico para cruzamento." })] }), el("span", { className: "lead-source-note", text: apiLeads.length ? `${formatNumber(apiLeads.length)} da Meta API` : "Sem leads da Meta API no recorte" })] }),
    el("div", { className: "lead-quality-strip", children: [metric("Leads captados", formatNumber(mediaLeads), "total informado pela Meta Ads"), metric("Registros importados", formatNumber(total), "submissões disponíveis"), metric("Pessoas únicas", formatNumber(uniquePeople), "mesmo código pode aparecer mais de uma vez"), metric("Não conciliados", formatNumber(unmatched), "Meta sem registro individual"), metric("MQL", hasQualification ? formatNumber(qualified.length) : "—", hasQualification ? "intenção ou status qualificado" : "qualificação não disponível"), metric("Campanhas com leads", formatNumber(campaignCount), "com campanha identificada")] }),
    el("div", { className: "campaign-lead-table-scroll", children: [buildCampaignTable(rows, total)] }),
    el("div", { className: "lead-detail-heading", children: [el("h3", { text: "Detalhamento dos leads" }), el("p", { text: "O código é anônimo e permanece estável para cruzar o lead com vendas no futuro." })] }),
    el("div", { className: "campaign-lead-table-scroll", children: [buildLeadTable(scoped)] }),
  );
  return panel;
}

function buildCampaignTable(rows, total) {
  const table = el("table", { className: "campaign-lead-table" });
  const head = el("tr");
  ["Campanha", "Leads", "MQL", "Intenção", "% do total", "Fonte"].forEach((label, index) => head.append(el("th", { text: label, attrs: { scope: "col", ...(index > 0 ? { class: "number" } : {}) } })));
  const body = el("tbody");
  rows.slice(0, 20).forEach((row) => body.append(el("tr", { children: [el("td", { children: [el("span", { className: "campaign-lead-name", text: row.name, attrs: { title: row.name } })] }), el("td", { className: "number", text: formatNumber(row.leads) }), el("td", { className: "number", text: row.mql ? formatNumber(row.mql) : "—" }), el("td", { className: "number", text: row.intent ? formatNumber(row.intent) : "—" }), el("td", { className: "number", text: total ? `${(row.leads / total * 100).toFixed(1).replace(".", ",")} %` : "—" }), el("td", { className: "number", text: row.api ? "Meta API" : "Base existente" })] })));
  if (!rows.length) body.append(el("tr", { children: [el("td", { text: "Nenhum lead registrado no período selecionado.", attrs: { colSpan: "6" } })] }));
  table.append(el("thead", { children: [head] }), body);
  return table;
}

function buildLeadTable(rows) {
  const table = el("table", { className: "campaign-lead-table lead-detail-table" });
  const head = el("tr");
  ["Código", "Data", "Campanha", "Interesse", "Prazo", "Status"].forEach((label, index) => head.append(el("th", { text: label, attrs: { scope: "col", ...(index === 1 ? { class: "number" } : {}) } })));
  const body = el("tbody");
  rows.slice(0, 100).forEach((row) => {
    const interest = leadAnswer(row, /(qual_modelo|modelo.*interesse|interesse)/) || "Não informado";
    const timing = leadAnswer(row, /(pretende.*(fiat|consorcio)|fiat.*quando|quando.*consorcio)/) || "Não informado";
    body.append(el("tr", { children: [el("td", { children: [el("span", { className: "lead-code", text: leadCode(row), attrs: { title: "Código técnico para cruzamento com vendas" } })] }), el("td", { className: "number", text: leadDate(row) || "—" }), el("td", { children: [el("span", { className: "campaign-lead-name", text: text(row.campaign_name) })] }), el("td", { text: text(interest, "Não informado") }), el("td", { text: text(timing, "Não informado") }), el("td", { text: text(row.lead_status, "Sem classificação") })] }));
  });
  if (!rows.length) body.append(el("tr", { children: [el("td", { text: "Nenhum lead no período selecionado.", attrs: { colSpan: "6" } })] }));
  table.append(el("thead", { children: [head] }), body);
  return table;
}
