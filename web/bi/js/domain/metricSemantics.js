export function getMetricDeltaSemantic(metric, change) {
  if (change === null || !Number.isFinite(change)) return "neutral";
  if (metric === "cpl" || metric === "cpc") return change <= 0 ? "good" : "bad";
  if (metric === "results" || metric === "ctr") return change >= 0 ? "good" : "bad";
  return "neutral";
}
