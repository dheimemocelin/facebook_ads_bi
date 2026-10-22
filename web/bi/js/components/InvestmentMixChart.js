import { el } from "../utils/dom.js";
import { formatCurrency, formatNumber } from "../utils/formatters.js";

const colors = ["#635bff", "#20b7aa", "#f59e0b", "#ec4899", "#60a5fa", "#94a3b8"];

export function InvestmentMixChart({ campaigns = [] }) {
  const grouped = new Map();
  campaigns.forEach((row) => {
    const key = String(row.campaign_name || "Campanha sem nome");
    grouped.set(key, (grouped.get(key) || 0) + (Number(row.spend) || 0));
  });
  const rows = [...grouped.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const total = rows.reduce((sum, [, value]) => sum + value, 0);
  const panel = el("article", { className: "investment-mix-panel" });
  panel.append(el("div", { className: "campaign-section-heading", children: [el("div", { children: [el("h2", { text: "Distribuição do investimento" }), el("p", { text: "Onde o orçamento foi aplicado no período." })] })] }));
  if (!total) { panel.append(el("div", { className: "campaign-empty", text: "Sem investimento no período selecionado." })); return panel; }
  let cursor = 0;
  const stops = rows.map(([, value], index) => { const start = cursor; cursor += value / total * 360; return `${colors[index]} ${start}deg ${cursor}deg`; });
  const donut = el("div", { className: "investment-donut", attrs: { style: `background: conic-gradient(${stops.join(",")})` }, children: [el("div", { className: "investment-donut-hole", children: [el("strong", { text: formatCurrency(total) }), el("span", { text: "total" })] })] });
  const legend = el("div", { className: "investment-mix-legend" });
  rows.forEach(([name, value], index) => legend.append(el("div", { className: "investment-mix-item", children: [el("i", { attrs: { style: `background:${colors[index]}` } }), el("span", { className: "investment-mix-name", text: name, attrs: { title: name } }), el("b", { text: `${(value / total * 100).toFixed(1).replace(".", ",")}%` })] })));
  panel.append(el("div", { className: "investment-mix-body", children: [donut, legend] }));
  return panel;
}
