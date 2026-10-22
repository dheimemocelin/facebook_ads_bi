import { el } from "../utils/dom.js";

export function AttentionPanel({ alerts = [], summary }) {
  const panel = el("article", { className: "panel attention-panel" });
  const status = el("div", { className: "attention-status", children: [el("span", { className: "status-dot", attrs: { "aria-hidden": "true" } }), el("span", { text: "Status do período" }), el("strong", { text: summary.status })] });
  const signalList = el("div", { className: "signal-list" });
  alerts.slice(0, 3).forEach((alert) => {
    const count = alert.metric === "results" && typeof alert.count === "number" && Math.abs(alert.count) < 1
      ? `${alert.count < 0 ? "↓" : "↑"} ${Math.abs(alert.count * 100).toFixed(1).replace(".", ",")}%`
      : typeof alert.count === "number" ? String(alert.count) : "—";
    signalList.append(el("div", { className: `signal-row ${alert.severity || ""}`, children: [el("strong", { text: count }), el("span", { text: String(alert.title || "Sinal").replace("Possíveis ", "") })] }));
  });
  if (!alerts.length) signalList.append(el("div", { className: "signal-empty", text: "Nenhum sinal relevante neste recorte." }));
  panel.append(el("div", { className: "attention-head", children: [el("div", { children: [el("div", { className: "eyebrow", text: "Diagnóstico" }), el("h2", { className: "panel-title", text: "Atenção agora" })] })] }), status, el("div", { className: "attention-reading", children: [el("strong", { text: summary.headline }), el("p", { text: summary.explanation })] }), el("div", { className: "attention-divider" }), el("span", { className: "attention-section-label", text: "Principais sinais" }), signalList, el("div", { className: "attention-divider" }), el("span", { className: "attention-section-label", text: "Maior contribuição" }), el("strong", { className: "attention-contributor", text: summary.mainContributor, attrs: { title: summary.mainContributor } }));
  return panel;
}
