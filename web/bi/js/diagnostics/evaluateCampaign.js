import { thresholds } from "../domain/thresholds.js";

export function evaluateCampaign(campaign, referenceCpl, referenceResults) {
  if (campaign.results === 0 && campaign.spend > 0) return { severity: "critical", label: "Sem resultado", description: "Existe investimento sem resultado atribuído.", metric: "results" };
  if (referenceCpl > 0 && campaign.cpl > referenceCpl * thresholds.highCplMultiplier) return { severity: "warning", label: "CPL alto", description: "Custo por resultado acima da referência.", metric: "cpl" };
  if (campaign.frequency >= thresholds.fatigueFrequency) return { severity: "warning", label: "Possível fadiga", description: "Frequência elevada no período.", metric: "frequency" };
  if (campaign.results >= Math.max(thresholds.minimumScaleResults, referenceResults) && (!referenceCpl || campaign.cpl <= referenceCpl * .9)) return { severity: "opportunity", label: "Oportunidade de escala", description: "Bom volume com eficiência abaixo da referência.", metric: "cpl" };
  if (campaign.ctr > 0 && campaign.ctr < .005) return { severity: "warning", label: "CTR baixo", description: "Taxa de cliques abaixo de 0,50%.", metric: "ctr" };
  if (referenceCpl > 0 && campaign.cpl <= referenceCpl * .9) return { severity: "positive", label: "Boa eficiência", description: "Custo por resultado abaixo da referência.", metric: "cpl" };
  return { severity: "positive", label: "Estável", description: "Dentro da faixa observada no período.", metric: "results" };
}
