import { accountIsSelected } from "../app/state.js";

export const leadDate = (row) => String(row?.lead_date || row?.date || row?.created_time || "").slice(0, 10);
const keyText = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^\ufeff/, "").toLowerCase();

export function parseLeadAnswers(row) {
  let data = {};
  try { data = JSON.parse(row?.answers_json || "{}"); } catch { return {}; }
  if (typeof data.answers_json === "string") {
    try { data = { ...data, ...JSON.parse(data.answers_json) }; } catch { /* usa os demais campos */ }
  }
  if (typeof data.field_data_json === "string") {
    try {
      JSON.parse(data.field_data_json).forEach((field) => {
        if (field?.name && field.values?.length && !data[field.name]) data[field.name] = field.values[0];
      });
    } catch { /* usa os demais campos */ }
  }
  return data;
}

export function leadAnswer(row, matcher) {
  return Object.entries(parseLeadAnswers(row)).find(([key]) => matcher.test(keyText(key)))?.[1] || "";
}

export function leadIdentityKey(row) {
  return String(row?.email_norm || row?.phone_norm || row?.lead_uid || row?.lead_id_meta || `${leadDate(row)}|${row?.created_time || ""}|${row?.campaign_id || ""}`).trim();
}

export function leadCode(row) {
  const seed = String(row?.lead_uid || row?.lead_id_meta || `${leadDate(row)}|${row?.created_time || ""}|${row?.campaign_id || ""}`);
  return `LD-${seed.replace(/[^a-z0-9]/gi, "").slice(0, 10).toUpperCase() || "SEM-ID"}`;
}

export function uniqueLeads(rows = []) {
  const seen = new Set();
  return rows.filter((row) => {
    const key = leadIdentityKey(row);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const hasPurchaseIntent = (row) => {
  const value = leadAnswer(row, /(pretende.*(fiat|consorcio)|fiat.*quando|quando.*consorcio)/);
  return /(^|\b)(sim|agora|ate[ _-]?30[ _-]?dias|proximos[ _-]?30[ _-]?dias)(\b|$)/i.test(String(value).replace(/[_-]+/g, " "));
};
export const isQualified = (row) => /(^|[^a-z])(mql|marketing qualified|qualified|qualificado)([^a-z]|$)/i.test(String(row?.lead_status || ""));
export const isMql = (row) => isQualified(row) || hasPurchaseIntent(row);
export const isMetaApi = (row) => String(row?.source || "").toLowerCase() === "meta_api" || String(row?.source_file || "").includes("meta_leads");

export function leadsForState(leads, state) {
  const start = state?.startDate || "0000-01-01";
  const end = state?.endDate || "9999-12-31";
  // Preserve every Meta lead submission. A person may submit more than one
  // form or show interest in different brands; the stable leadCode still
  // groups those records without hiding the individual interests.
  return (leads || [])
    .filter((row) => accountIsSelected(row, state) && leadDate(row) >= start && leadDate(row) <= end)
    .sort((a, b) => leadDate(b).localeCompare(leadDate(a)));
}
