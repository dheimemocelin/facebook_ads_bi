import { loadCampaignExport, loadCoreExports, loadSupplementalExports } from "../services/exportRepository.js";
import { normalizeAccountsDimension, normalizeCampaignRows, normalizeData } from "../domain/normalizeData.js?v=20260909a";
import { dateBounds, resolveComparison, resolvePreset } from "../utils/dates.js";
export async function bootstrap() {
  const [core, accountRulesResponse] = await Promise.all([
    loadCoreExports(),
    fetch("/api/account-rules", { credentials: "same-origin", cache: "no-store" }),
  ]);
  if (!accountRulesResponse.ok) throw new Error("NÃ£o foi possÃ­vel carregar as regras de contas.");
  const accountRules = await accountRulesResponse.json();
  const data = normalizeData({ ...core, accountRules }); data.loadingCampaigns = true;
  // A página só é montada depois do export principal. Isso evita ficar presa no loading.
  const campaignsReady = loadCampaignExport().then((campaigns) => {
    data.campaigns = normalizeCampaignRows(campaigns);
    data.loadingCampaigns = false;
    return data;
  });
  const supplemental = loadSupplementalExports().then((raw) => {
    data.campaignAge = raw.campaignAge || [];
    data.leads = raw.leads || [];
    data.accountNames = normalizeAccountsDimension(data.dimensions || [], data.leads);
    data.pipelineStatus = raw.pipelineStatus;
    return data;
  });
  return { data, campaignsReady, supplemental };
}
export function resolveDates(state, data) {
  const bounds = dateBounds(data.campaigns);
  let selected = state.datePreset === "custom" ? { start: state.startDate || bounds.start, end: state.endDate || bounds.end } : resolvePreset(state.datePreset, bounds);
  let effectivePreset = state.datePreset;
  if (state.datePreset === "monthCurrent") {
    const hasCurrentData = data.campaigns.some((row) => row.date >= selected.start && row.date <= selected.end);
    if (!hasCurrentData) {
      const previousMonth = resolvePreset("monthPrevious", bounds);
      const hasPreviousMonthData = data.campaigns.some((row) => row.date >= previousMonth.start && row.date <= previousMonth.end);
      selected = hasPreviousMonthData ? previousMonth : resolvePreset("latest", bounds);
      effectivePreset = hasPreviousMonthData ? "monthPrevious" : "latest";
    }
  }
  const comparison = resolveComparison(state.comparisonMode, selected.start, selected.end);
  return { ...state, datePreset: effectivePreset, startDate: selected.start, endDate: selected.end, previousStart: comparison.start, previousEnd: comparison.end };
}
