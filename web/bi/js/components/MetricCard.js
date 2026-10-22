import { formatDelta } from "../utils/formatters.js";
import { el } from "../utils/dom.js";

export function MetricCard({ label, value, change, semantic = "neutral", primary = false }) {
  const item = el("article", { className: `metric-card${primary ? " primary" : ""}` });
  const delta = formatDelta(change);
  item.append(
    el("span", { className: "metric-label", text: label }),
    el("strong", { className: "metric-value", text: value }),
    el("span", { className: `metric-delta ${semantic}`, text: delta, attrs: { "aria-label": `${label}: ${delta}`, title: delta } }),
  );
  return item;
}
