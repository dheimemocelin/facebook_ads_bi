import { formatCurrency, formatNumber, formatPercent } from "../utils/formatters.js";
import { el } from "../utils/dom.js";

export function CampaignTable(rows) {
  const panel = el("article", { className: "panel campaign-panel" });
  const header = el("div", { className: "panel-header", children: [el("div", { children: [el("div", { className: "eyebrow", text: "Operação" }), el("h2", { className: "panel-title", text: "Desempenho das campanhas" }), el("p", { className: "panel-description", text: "Campanhas com maior investimento no período selecionado." })] }), el("span", { className: "pill", text: `Top ${Math.min(rows.length, 7)}` })] });
  const table = el("table", { className: "campaign-table" });
  const head = el("thead");
  const headerRow = el("tr");
  ["Campanha", "Investimento", "Resultados", "CPL", "CTR", "Diagnóstico"].forEach((label, index) => headerRow.append(el("th", { className: index > 0 && index < 5 ? "number" : "", text: label })));
  head.append(headerRow);
  const body = el("tbody");
  rows.slice(0, 7).forEach((row) => {
    const tone = row.diagnostic.severity === "opportunity" || row.diagnostic.severity === "positive" ? "success" : row.diagnostic.severity === "critical" ? "danger" : "warning";
    const tr = el("tr");
    tr.append(el("td", { className: "campaign-name", text: row.name, attrs: { title: row.name } }), el("td", { className: "number", text: formatCurrency(row.spend) }), el("td", { className: "number", text: formatNumber(row.results) }), el("td", { className: "number", text: row.cpl ? formatCurrency(row.cpl) : "—" }), el("td", { className: "number", text: row.ctr ? formatPercent(row.ctr) : "—" }), el("td", { children: [el("span", { className: `pill ${tone}`, text: row.diagnostic.label, attrs: { title: row.diagnostic.description } })] }));
    body.append(tr);
  });
  table.append(head, body);
  if (!rows.length) body.append(el("tr", { children: [el("td", { className: "table-empty", text: "Sem dados de campanhas no período selecionado.", attrs: { colspan: "6" } })] }));
  panel.append(header, el("div", { className: "table-scroll", children: [table] }), el("div", { className: "table-footer", children: [el("span", { text: "Ordenadas por investimento" }), el("span", { text: `${rows.length} encontradas` })] }));
  return panel;
}
