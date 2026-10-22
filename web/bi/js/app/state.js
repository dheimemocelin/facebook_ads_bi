// Exclusões manuais da interface V2. Os exports permanecem intactos.
export function hideAccounts(data) {
  const accountRules = data.accountRules || {};
  const allowedNames = new Set((accountRules.accounts || []).map((rule) => rule.name));
  const allowedIds = new Set(
    [...(data.accountNames instanceof Map ? data.accountNames : new Map())]
      .filter(([, name]) => allowedNames.has(name))
      .map(([id]) => id),
  );
  const campaigns = data.campaigns || [];
  const dates = campaigns.map((row) => row.date || row.date_start).filter(Boolean).sort();
  const latestDate = dates.at(-1);
  const cutoff = latestDate ? new Date(`${latestDate}T00:00:00`) : null;
  if (cutoff) cutoff.setMonth(cutoff.getMonth() - 5);
  const cutoffDate = cutoff ? cutoff.toISOString().slice(0, 10) : "";
  const accountsWithRecentMovement = new Set(campaigns.filter((row) => {
    const date = row.date || row.date_start;
    const hasMovement = Number(row.spend) > 0 || Number(row.impressions) > 0 || Number(row.clicks) > 0 || Number(row.leads) > 0 || Number(row.conversations) > 0;
    return date && (!cutoffDate || date >= cutoffDate) && hasMovement;
  }).map((row) => row.ad_account_id).filter(Boolean));
  // A lead captured recently is also real account activity. Keep that account
  // visible even when the campaign delivery snapshot is delayed or empty.
  (data.leads || []).filter((row) => {
    const date = row.lead_date || String(row.created_time || "").slice(0, 10);
    return date && (!cutoffDate || date >= cutoffDate) && row.ad_account_id;
  }).forEach((row) => accountsWithRecentMovement.add(row.ad_account_id));
  const hiddenIds = new Set(accountRules.hidden_ids || []);
  (data.accountNames instanceof Map ? [...data.accountNames.keys()] : []).forEach((id) => {
    if (!allowedIds.has(id)) hiddenIds.add(id);
  });
  const belongsToVisibleAccount = (row) => !hiddenIds.has(String(row.ad_account_id || row.account_id || "").trim());
  const anonymizedIds = new Set((data.leads || [])
    .filter((row) => row.ad_account_id && String(row.ad_account_name || "") === String(row.ad_account_id) &&
      (row.source === "meta_api" || String(row.source_file || "").includes("meta_leads")))
    .map((row) => row.ad_account_id));
  const visibleNames = [...((data.accountNames instanceof Map) ? data.accountNames : new Map())]
    .filter(([id]) => !hiddenIds.has(id))
    .map(([id, name]) => [id, anonymizedIds.has(id) ? id : name]);
  return {
    ...data,
    accounts: (data.accounts || []).filter(belongsToVisibleAccount),
    campaigns: (data.campaigns || []).filter(belongsToVisibleAccount),
    campaignAge: (data.campaignAge || []).filter(belongsToVisibleAccount),
    // Lead data remains available for the cross-account analysis even when an
    // account has no recent delivery row; account selection still scopes it.
    leads: data.leads || [],
    accountNames: new Map(visibleNames),
    accountRules,
  };
}

export function createState() {
  return { data: null, page: "overview", selectedAccountId: "all", selectedAccountIds: [], datePreset: "monthCurrent", startDate: "", endDate: "", comparisonMode: "previous", previousStart: "", previousEnd: "", metric: "spend" };
}

export function selectedAccountIds(state) {
  if (Array.isArray(state?.selectedAccountIds) && state.selectedAccountIds.length) return state.selectedAccountIds;
  return state?.selectedAccountId && state.selectedAccountId !== "all" ? [state.selectedAccountId] : [];
}

export function accountIsSelected(row, state) {
  const ids = selectedAccountIds(state);
  if (!ids.length) return true;
  return ids.includes(String(row?.ad_account_id || row?.account_id || ""));
}
