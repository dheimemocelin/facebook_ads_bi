import { el } from "../utils/dom.js";
import { formatNumber, formatPercent } from "../utils/formatters.js";

export function ConversionRatesChart({ stages = [] }) {
  const panel = el("article", { className: "conversion-rates-panel" });
  panel.append(el("div", { className: "campaign-section-heading", children: [el("div", { children: [el("h2", { text: "Taxa entre etapas" }), el("p", { text: "Conversão relativa da etapa anterior." })] })] }));
  const list = el("div", { className: "conversion-rates-list" });
  stages.slice(1).forEach((stage, index) => {
    const rate = stage.rate === null ? 0 : Math.max(0, Math.min(1, stage.rate));
    const row = el("div", { className: "conversion-rate-row" });
    row.append(el("div", { className: "conversion-rate-label", children: [el("span", { text: `${stages[index].label} → ${stage.label}` }), el("strong", { text: stage.rate === null ? "—" : formatPercent(stage.rate) })] }));
    row.append(el("div", { className: "conversion-rate-track", children: [el("span", { className: "conversion-rate-bar", attrs: { style: `width:${rate * 100}%` } })] }));
    row.append(el("small", { text: `${formatNumber(stage.value)} de ${formatNumber(stages[index].value)}` }));
    list.append(row);
  });
  panel.append(list);
  return panel;
}
