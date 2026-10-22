import { el } from "../utils/dom.js";
import { formatNumber, formatPercent } from "../utils/formatters.js";

export function CampaignsFunnel({ stages }) {
  const panel = el("article", { className: "campaign-funnel-panel" });
  panel.append(el("div", { className: "campaign-section-heading", children: [el("div", { children: [el("h2", { text: "Funil de conversão" }), el("p", { text: "Veja o volume em cada etapa e onde a jornada perde força." })] })] }));
  if (!stages.length) { panel.append(el("div", { className: "campaign-empty", text: "Sem dados suficientes para calcular o funil." })); return panel; }
  const max = Math.max(1, ...stages.map((stage) => Number(stage.value) || 0));
  const pipeline = el("div", { className: "funnel-pipeline", attrs: { role: "list", "aria-label": "Etapas do funil" } });
  stages.forEach((stage, index) => {
    const width = `${Math.max(42, Math.sqrt((Number(stage.value) || 0) / max) * 100)}%`;
    const box = el("div", { className: "funnel-stage-row", attrs: { role: "listitem" } });
    const block = el("div", { className: `funnel-stage-block funnel-tone-${Math.min(index, 4)}`, attrs: { style: `--funnel-width:${width}` }, children: [
      el("span", { className: "funnel-stage-label", text: stage.label }),
      el("strong", { text: formatNumber(stage.value) }),
      el("small", { text: stage.detail || (index ? `${formatPercent(stage.rate)} da etapa anterior` : "base do funil") }),
    ] });
    box.append(block);
    if (index < stages.length - 1) box.append(el("span", { className: "funnel-stage-rate", children: [el("b", { text: stages[index + 1].rate === null ? "—" : formatPercent(stages[index + 1].rate) }), el("span", { text: "para a próxima etapa" })] }));
    pipeline.append(box);
  });
  const bottleneck = stages.slice(1).reduce((worst, stage, index) => stage.rate !== null && (!worst || stage.rate < worst.rate) ? { from: stages[index].label, to: stage.label, rate: stage.rate } : worst, null);
  panel.append(pipeline);
  if (bottleneck) panel.append(el("div", { className: "funnel-bottleneck", children: [el("span", { text: "Maior perda" }), el("strong", { text: `${bottleneck.from} → ${bottleneck.to}` }), el("small", { text: `${formatPercent(bottleneck.rate)} de passagem` })] }));
  return panel;
}
