import { compactText } from "../utils/formatters.js";
import { el } from "../utils/dom.js";

export function PeriodSummary(summary) {
  const panel = el("article", { className: "panel summary-panel" });
  const facts = el("div", { className: "summary-facts" });
  [["Maior contribuição", summary.mainContributor], ["Principal atenção", summary.mainRisk]].forEach(([label, value]) => facts.append(el("div", { className: "summary-fact", children: [el("span", { text: label }), el("strong", { text: compactText(value), attrs: { title: value } })] })));
  panel.append(el("div", { className: "panel-header", children: [el("div", { children: [el("div", { className: "eyebrow", text: "Leitura do período" }), el("h2", { className: "panel-title", text: "Resumo do período" })] })] }), el("div", { className: "summary-body", children: [el("div", { className: "summary-status", text: summary.status }), el("h3", { className: "summary-headline", text: summary.headline }), el("p", { className: "summary-explanation", text: summary.explanation }), facts] }));
  return panel;
}
