import { el } from "../utils/dom.js";
import { formatCurrency, formatNumber, formatPercent } from "../utils/formatters.js";
import { getMetricDeltaSemantic } from "../domain/metricSemantics.js";

const metricValue = (row, key) => key === "spend" ? row.spend : key === "leads" ? row.leads : key === "conversations" ? row.conversations : key === "cpl" ? row.cpl : key === "ctr" ? row.ctr : key === "cpc" ? row.cpc : key === "cpcConversation" ? (row.conversations ? row.spend / row.conversations : 0) : row.frequency;
const deltaText = (key, row) => { const value = row.deltas[key]; if (value === null || !Number.isFinite(value)) return ""; const arrow = value >= 0 ? "↑" : "↓"; const display = key === "ctr" ? `${Math.abs(value * 100).toFixed(2).replace(".", ",")} p.p.` : `${Math.abs(value * 100).toFixed(1).replace(".", ",")}%`; return `${arrow} ${display}`; };
const valueText = (key, row) => key === "spend" || key === "cpl" || key === "cpc" || key === "cpcConversation" ? formatCurrency(metricValue(row, key)) : key === "ctr" ? formatPercent(metricValue(row, key)) : key === "frequency" ? Number(metricValue(row, key) || 0).toFixed(2).replace(".", ",") : formatNumber(metricValue(row, key));

export function CampaignsTable({ rows }) {
  const panel = el("article", { className: "campaign-table-panel" });
  const body = el("tbody");
  const table = el("table", { className: "campaigns-data-table" });
  const headers = [
    { key: "name", label: "Campanha" }, { key: "status", label: "Status" }, { key: "spend", label: "Investimento" },
    { key: "leads", label: "Leads" }, { key: "conversations", label: "Conversas" }, { key: "cpl", label: "CPL" },
    { key: "cpcConversation", label: "Custo / conversa" }, { key: "ctr", label: "CTR" }, { key: "cpc", label: "CPC" },
    { key: "frequency", label: "Frequência" }, { key: "diagnostic", label: "Diagnóstico" },
  ];
  const sortable = new Set(["name", "spend", "leads", "conversations", "cpl", "cpcConversation", "ctr", "cpc", "frequency"]);
  const sortSelect = el("select", { className: "campaign-sort", attrs: { "aria-label": "Ordenar campanhas" }, children: [
    el("option", { text: "Maior investimento", attrs: { value: "spend" } }), el("option", { text: "Mais leads", attrs: { value: "leads" } }),
    el("option", { text: "Mais conversas", attrs: { value: "conversations" } }), el("option", { text: "Menor CPL", attrs: { value: "cpl" } }),
    el("option", { text: "Maior CTR", attrs: { value: "ctr" } }), el("option", { text: "Maior CPC", attrs: { value: "cpc" } }), el("option", { text: "Maior frequência", attrs: { value: "frequency" } }),
  ] });
  let sortKey = "spend"; let sortDirection = -1; const headerCells = new Map();
  const renderHeaderState = () => headerCells.forEach((cell, key) => { const button = cell.querySelector("button"); if (!button) return; const arrow = button.querySelector(".campaign-sort-arrow"); arrow.textContent = key === sortKey ? (sortDirection === -1 ? "↓" : "↑") : "↕"; cell.setAttribute("aria-sort", key === sortKey ? (sortDirection === -1 ? "descending" : "ascending") : "none"); });
  function renderRows() {
    body.replaceChildren();
    const sorted = [...rows].sort((a, b) => { if (sortKey === "name") return sortDirection * String(a.name).localeCompare(String(b.name), "pt-BR"); return sortDirection * (Number(metricValue(a, sortKey)) - Number(metricValue(b, sortKey))); });
    sorted.forEach((row) => { const tr = el("tr"); headers.forEach((header) => { let content; if (header.key === "name") content = el("span", { className: "campaign-name", text: row.name, attrs: { title: row.name } }); else if (header.key === "status") { const statusClass = String(row.status || "").toLowerCase().includes("ativa") ? "active" : "inactive"; content = el("span", { className: `status-badge ${statusClass}`, text: row.status || "—" }); } else if (header.key === "diagnostic") content = el("span", { className: `diagnostic-badge ${row.diagnosticClass}`, text: row.diagnostic, attrs: { title: row.diagnostic } }); else { const metric = el("span", { className: "table-value", text: valueText(header.key, row) }); const delta = el("small", { className: `table-delta ${getMetricDeltaSemantic(header.key === "cpc" ? "cpc" : header.key, row.deltas[header.key])}`, text: deltaText(header.key, row) }); content = el("span", { className: "table-metric", children: [metric, delta] }); } tr.append(el("td", { className: header.key === "name" || header.key === "status" || header.key === "diagnostic" ? "" : "number", children: [content] })); }); body.append(tr); });
    renderHeaderState();
  }
  const head = el("tr"); headers.forEach((header) => { const isSortable = sortable.has(header.key); const cell = el("th", { className: header.key === "name" || header.key === "status" || header.key === "diagnostic" ? "" : "number", attrs: { scope: "col", ...(isSortable ? { "aria-sort": "none" } : {}) } }); const label = isSortable ? el("button", { className: "campaign-sort-button", attrs: { type: "button", title: `Ordenar por ${header.label}` }, children: [el("span", { text: header.label }), el("span", { className: "campaign-sort-arrow", text: "↕", attrs: { "aria-hidden": "true" } })] }) : el("span", { text: header.label }); if (isSortable) label.addEventListener("click", () => { if (sortKey === header.key) sortDirection *= -1; else { sortKey = header.key; sortDirection = header.key === "cpl" || header.key === "cpcConversation" ? 1 : -1; } sortSelect.value = sortKey; renderRows(); }); cell.append(label); headerCells.set(header.key, cell); head.append(cell); });
  table.append(el("thead", { children: [head] }), body); sortSelect.addEventListener("change", () => { sortKey = sortSelect.value; sortDirection = sortKey === "cpl" ? 1 : -1; renderRows(); }); renderRows();
  panel.append(el("div", { className: "campaign-section-heading", children: [el("div", { children: [el("h2", { text: "Performance das campanhas" }), el("p", { text: "Clique nas colunas para ordenar e investigar os sinais." })] }), sortSelect] }), el("div", { className: "campaign-table-scroll", children: [table] })); return panel;
}
