import { el } from "../utils/dom.js";
import { formatNumber } from "../utils/formatters.js";
import { leadAnswer, leadCode, leadDate, leadsForState } from "../domain/leadUtils.js";

export function LeadDetailsTable({ leads = [], state, limit = 100 }) {
  const rows = leadsForState(leads, state);
  const table = el("table", { className: "campaign-lead-table lead-detail-table" });
  const head = el("tr");
  ["Código", "Data", "Campanha", "Cidade", "Modelo / interesse", "Intenção", "Status"].forEach((label, index) => head.append(el("th", { text: label, attrs: { scope: "col", ...(index === 1 ? { class: "number" } : {}) } })));
  const body = el("tbody");
  rows.slice(0, limit).forEach((row) => {
    const city = row.cidade_atendimento || leadAnswer(row, /(cidade|city|idcity)/) || "Não informado";
    const model = leadAnswer(row, /(qual_modelo|modelo.*interesse|interesse)/) || "Não informado";
    const intent = leadAnswer(row, /(pretende.*(fiat|consorcio)|fiat.*quando|quando.*consorcio)/) || "Não informado";
    body.append(el("tr", { children: [el("td", { children: [el("span", { className: "lead-code", text: leadCode(row), attrs: { title: "Código técnico anônimo para cruzamento com vendas" } })] }), el("td", { className: "number", text: leadDate(row) || "—" }), el("td", { children: [el("span", { className: "campaign-lead-name", text: row.campaign_name || "Sem campanha" })] }), el("td", { text: city }), el("td", { text: model }), el("td", { text: intent }), el("td", { text: row.lead_status || "Sem classificação" })] }));
  });
  if (!rows.length) body.append(el("tr", { children: [el("td", { text: "Nenhum lead registrado no período selecionado.", attrs: { colSpan: "7" } })] }));
  table.append(el("thead", { children: [head] }), body);
  const wrapper = el("div", { className: "lead-details-block" });
  wrapper.append(el("div", { className: "lead-detail-heading", children: [el("div", { children: [el("h3", { text: "Leads identificados" }), el("p", { text: `${formatNumber(rows.length)} leads únicos. O código permite cruzar com vendas sem expor CPF, e-mail ou telefone na tela.` })] })] }), el("div", { className: "campaign-lead-table-scroll", children: [table] }));
  return wrapper;
}
