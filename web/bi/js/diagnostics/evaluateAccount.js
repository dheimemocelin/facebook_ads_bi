import { campaignPerformance } from "../domain/metrics.js";
import { thresholds } from "../domain/thresholds.js";

export function evaluateAccount(rows, previousTotals) {
  const campaigns = campaignPerformance(rows);
  const noResult = campaigns.filter((row) => row.spend > 0 && row.results === 0);
  const cpls = campaigns.map((row) => row.cpl).filter(Boolean).sort((a, b) => a - b);
  const referenceCpl = cpls.length ? cpls[Math.floor(cpls.length / 2)] : 0;
  const highCost = campaigns.filter((row) => referenceCpl && row.cpl > referenceCpl * thresholds.highCplMultiplier);
  const scale = campaigns.filter((row) => row.results >= thresholds.minimumScaleResults && referenceCpl && row.cpl <= referenceCpl * thresholds.lowCplMultiplier);
  const currentResults = campaigns.reduce((sum, row) => sum + row.results, 0);
  const resultDrop = previousTotals?.results ? (currentResults - previousTotals.results) / previousTotals.results : null;
  const alerts = [];
  if (noResult.length) alerts.push({ severity: "critical", title: "Investimento sem resultado", description: "Campanhas com gasto e nenhum resultado atribuído.", count: noResult.length, metric: "results", entityIds: noResult.map((row) => row.id) });
  if (highCost.length) alerts.push({ severity: "warning", title: "Custo por resultado acima da referência", description: "Campanhas acima de 125% da mediana do período.", count: highCost.length, metric: "cpl", entityIds: highCost.map((row) => row.id) });
  if (resultDrop !== null && resultDrop < -.2) alerts.push({ severity: "warning", title: "Queda relevante no volume de resultados", description: `${Math.abs(resultDrop * 100).toFixed(1).replace(".", ",")}% abaixo do período anterior.`, count: resultDrop, metric: "results", entityIds: [] });
  if (scale.length) alerts.push({ severity: "opportunity", title: "Possíveis oportunidades de escala", description: "Campanhas com volume mínimo e CPL abaixo da referência.", count: scale.length, metric: "cpl", entityIds: scale.map((row) => row.id) });
  return { campaigns, alerts, referenceCpl, referenceResults: campaigns.length ? currentResults / campaigns.length : 0 };
}
