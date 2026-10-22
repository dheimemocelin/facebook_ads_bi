const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;

function parseActions(raw) {
  if (!raw) return [];
  try {
    const actions = JSON.parse(raw);
    return Array.isArray(actions) ? actions : [];
  } catch { return []; }
}

function actionValue(raw, type) {
  return parseActions(raw).filter((item) => item.action_type === type).reduce((sum, item) => sum + number(item.value), 0);
}

function clickValue(row) { return actionValue(row.actions, "link_click"); }
function messageValue(raw) {
  const primary = actionValue(raw, "onsite_conversion.total_messaging_connection");
  return primary || actionValue(raw, "onsite_conversion.messaging_conversation_started_7d");
}

export function normalizeAccountRows(rows) {
  return rows.map((row) => ({ ...row, ad_account_id: String(row.ad_account_id || "").trim(), date: row.date || row.date_start, spend: number(row.spend), impressions: number(row.impressions), reach: number(row.reach), frequency: number(row.frequency) }));
}

export function normalizeCampaignRows(rows) {
  return rows.map((row) => ({ ...row, ad_account_id: String(row.ad_account_id || "").trim(), date: row.date_start || row.date, spend: number(row.spend), impressions: number(row.impressions), reach: number(row.reach), frequency: number(row.frequency), clicks: clickValue(row), leads: actionValue(row.actions, "onsite_conversion.lead_grouped"), conversations: messageValue(row.actions) }));
}

export function normalizeAccountsDimension(rows, leads = []) {
  // Leads imported from the cross-account Meta snapshot intentionally carry the
  // account ID as their display name. Propagate that privacy decision to the
  // global account selector and all pages that consume accountNames.
  const anonymizedIds = new Set((leads || [])
    .filter((row) => (row.source === "meta_api" || String(row.source_file || "").includes("meta_leads")) && row.ad_account_id &&
      String(row.ad_account_name || "") === String(row.ad_account_id))
    .map((row) => row.ad_account_id));
  return rows.reduce((map, row) => {
    const id = String(row.ad_account_id || "").trim();
    const label = anonymizedIds.has(id) ? id : (row.account_name || row.business_name || id);
    return map.set(id, label);
  }, new Map());
}

export function normalizeData({ accounts, campaigns, campaignAge, dimensions, leads, pipelineStatus, accountRules = {} }) {
  const accountNames = normalizeAccountsDimension(dimensions, leads);
  const allowedNames = new Set((accountRules.accounts || []).map((rule) => rule.name));
  const hiddenIds = new Set(accountRules.hidden_ids || []);
  const visibleIds = new Set([...accountNames]
    .filter(([id, name]) => allowedNames.has(name) && !hiddenIds.has(id))
    .map(([id]) => id));
  return {
    accounts: normalizeAccountRows(accounts).filter((row) => visibleIds.has(row.ad_account_id)),
    campaigns: normalizeCampaignRows(campaigns).filter((row) => visibleIds.has(row.ad_account_id)),
    campaignAge: (campaignAge || []).filter((row) => visibleIds.has(String(row.ad_account_id || "").trim())),
    dimensions: (dimensions || []).filter((row) => visibleIds.has(String(row.ad_account_id || "").trim())),
    accountNames: new Map([...accountNames].filter(([id]) => visibleIds.has(id))),
    leads: (leads || []).filter((row) => visibleIds.has(String(row.ad_account_id || "").trim())),
    pipelineStatus,
    accountRules,
  };
}
