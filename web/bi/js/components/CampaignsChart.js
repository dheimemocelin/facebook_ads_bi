import { el } from "../utils/dom.js";
import { formatCurrency, formatDate, formatNumber, formatPercent } from "../utils/formatters.js";

const axisMax = (rows, field) => Math.max(1, ...rows.map((row) => Number(row[field]) || 0));

export function CampaignsChart({ currentSeries, previousSeries = [] }) {
  const panel = el("article", { className: "campaign-chart-panel" });
  const toolbar = el("div", { className: "campaign-chart-toolbar" });
  const comparison = el("button", { className: "chart-mode active", text: "Atual", attrs: { type: "button" } });
  const previous = el("button", { className: "chart-mode", text: "Comparação", attrs: { type: "button", "aria-pressed": "false", title: previousSeries.length ? "Exibir período de comparação" : "Comparação indisponível para o período selecionado" } });
  if (!previousSeries.length) previous.disabled = true;
  toolbar.append(el("div", { className: "campaign-chart-title", children: [el("h2", { text: "Investimento, leads e conversas" }), el("p", { text: "Evolução diária da mídia no período selecionado." })] }), el("div", { className: "chart-mode-group", children: [comparison, previous] }));
  const legend = el("div", { className: "campaign-chart-legend", children: [
    el("span", { children: [el("i", { className: "legend-swatch spend" }), el("span", { text: "Investimento" })] }),
    el("span", { children: [el("i", { className: "legend-swatch leads" }), el("span", { text: "Leads" })] }),
    el("span", { children: [el("i", { className: "legend-swatch conversations" }), el("span", { text: "Conversas" })] }),
  ] });
  const canvas = el("canvas", { className: "campaign-chart-canvas", attrs: { "aria-label": "Investimento, leads e conversas por dia", role: "img" } });
  const tooltip = el("div", { className: "chart-tooltip hidden" });
  const stage = el("div", { className: "campaign-chart-stage", children: [canvas, tooltip] });
  panel.append(toolbar, legend, stage);
  let showPrevious = false;

  function draw() {
    const width = canvas.clientWidth; const height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = window.devicePixelRatio || 1; canvas.width = width * ratio; canvas.height = height * ratio;
    const ctx = canvas.getContext("2d"); ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height);
    const rows = showPrevious ? previousSeries : currentSeries;
    const styles = getComputedStyle(document.documentElement);
    if (!rows.length) {
      ctx.fillStyle = styles.getPropertyValue("--text-muted").trim(); ctx.font = "12px Manrope, sans-serif"; ctx.textAlign = "center"; ctx.fillText("Sem dados no período selecionado", width / 2, height / 2); return;
    }
    const pad = { left: 54, right: 54, top: 18, bottom: 30 }; const plotW = width - pad.left - pad.right; const plotH = height - pad.top - pad.bottom;
    const spendMax = axisMax(rows, "spend"); const volumeMax = Math.max(1, axisMax(rows, "leads"), axisMax(rows, "conversations"));
    const xAt = (index) => pad.left + plotW * index / Math.max(rows.length - 1, 1); const yAt = (value, max) => pad.top + plotH - (Number(value) || 0) / max * plotH;
    ctx.strokeStyle = styles.getPropertyValue("--chart-grid").trim(); ctx.lineWidth = 1; ctx.globalAlpha = .8;
    for (let i = 0; i < 4; i += 1) { const y = pad.top + plotH * i / 3; ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(width - pad.right, y); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.font = "10px Manrope, sans-serif"; ctx.fillStyle = styles.getPropertyValue("--chart-axis").trim(); ctx.textAlign = "right";
    for (let i = 0; i < 4; i += 1) ctx.fillText(formatCurrency(spendMax * (1 - i / 3)), pad.left - 8, pad.top + plotH * i / 3 + 3);
    ctx.textAlign = "left"; for (let i = 0; i < 4; i += 1) ctx.fillText(formatNumber(volumeMax * (1 - i / 3)), width - pad.right + 8, pad.top + plotH * i / 3 + 3);
    const barWidth = Math.max(4, Math.min(26, plotW / rows.length * .58)); ctx.fillStyle = styles.getPropertyValue("--chart-bar").trim();
    rows.forEach((row, index) => { const x = xAt(index) - barWidth / 2; const y = yAt(row.spend, spendMax); ctx.globalAlpha = showPrevious ? .22 : .7; ctx.fillRect(x, y, barWidth, pad.top + plotH - y); }); ctx.globalAlpha = 1;
    const line = (field, color, widthValue = 2.3) => { ctx.beginPath(); rows.forEach((row, index) => { const point = [xAt(index), yAt(row[field], volumeMax)]; index ? ctx.lineTo(...point) : ctx.moveTo(...point); }); ctx.strokeStyle = color; ctx.lineWidth = widthValue; ctx.setLineDash(showPrevious ? [5, 4] : []); ctx.stroke(); ctx.setLineDash([]); };
    line("leads", styles.getPropertyValue("--chart-leads").trim()); line("conversations", styles.getPropertyValue("--chart-conversations").trim(), 2);
    ctx.fillStyle = styles.getPropertyValue("--chart-axis").trim(); ctx.textAlign = "center"; const tickCount = Math.min(rows.length, width < 650 ? 5 : 8);
    for (let i = 0; i < tickCount; i += 1) { const index = Math.round(i * (rows.length - 1) / Math.max(tickCount - 1, 1)); ctx.fillText(formatDate(rows[index].date), xAt(index), height - 8); }
  }
  function showTooltip(event) {
    const rows = showPrevious ? previousSeries : currentSeries; if (!rows.length) return;
    const rect = canvas.getBoundingClientRect(); const index = Math.max(0, Math.min(rows.length - 1, Math.round((event.clientX - rect.left) / rect.width * (rows.length - 1)))); const row = rows[index];
    tooltip.replaceChildren(el("strong", { text: formatDate(row.date) }), ...[["Investimento", formatCurrency(row.spend)], ["Leads", formatNumber(row.leads)], ["Conversas", formatNumber(row.conversations)], ["CPL", row.leads ? formatCurrency(row.spend / row.leads) : "—"], ["Custo por conversa", row.conversations ? formatCurrency(row.spend / row.conversations) : "—"], ["CTR", formatPercent(row.ctr)]].map(([label, value]) => el("div", { className: "tooltip-row", children: [el("span", { text: label }), el("b", { text: value })] })));
    tooltip.classList.remove("hidden"); tooltip.style.left = `${Math.min(Math.max(event.clientX - rect.left + 12, 6), rect.width - 192)}px`; tooltip.style.top = "10px";
  }
  const setMode = (activeButton, value) => { showPrevious = value; comparison.classList.toggle("active", !value); previous.classList.toggle("active", value); comparison.setAttribute("aria-pressed", String(!value)); previous.setAttribute("aria-pressed", String(value)); draw(); };
  comparison.addEventListener("click", () => setMode(comparison, false)); previous.addEventListener("click", () => setMode(previous, true)); canvas.addEventListener("mousemove", showTooltip); canvas.addEventListener("mouseleave", () => tooltip.classList.add("hidden")); window.addEventListener("resize", draw); requestAnimationFrame(draw);
  return panel;
}
