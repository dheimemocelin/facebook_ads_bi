const accountCsvPath = "../data/gold/exports/fact_account_daily.csv";
const campaignCsvPath = "../data/gold/exports/fact_campaign_daily.csv";
const campaignAgeCsvPath = "../data/gold/exports/fact_campaign_age_daily.csv";
const accountsDimCsvPath = "../data/gold/exports/dim_adaccounts.csv";
const leadsEnrichedCsvPath = "../data/gold/exports/leads_consorcio_enriched.csv";
const pipelineStatusPath = "../data/gold/exports/pipeline_status.json";
const GROQ_CHAT_ENDPOINT = "http://localhost:8001/api/groq/chat";
const CACHE_BUSTER = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const LEADS_FORM_ACTION = "onsite_conversion.lead_grouped";
const MESSAGING_STARTED_ACTION = "onsite_conversion.messaging_conversation_started_7d";
const MESSAGING_ACTION_PRIMARY = "onsite_conversion.total_messaging_connection";
const MESSAGING_ACTION_FALLBACK = "onsite_conversion.messaging_conversation_started_7d";
const ALL_ACCOUNTS_VALUE = "__all__";
const AGE_ORDER = ["13-17", "18-24", "25-34", "35-44", "45-54", "55-64", "65+", "Unknown"];

  const state = {
  accountsRaw: [],
  campaignsRaw: [],
  campaignAgeRaw: [],
  accountsDim: [],
  accountMap: new Map(),
  accountRules: { accounts: [], hidden_ids: [], blocked_name_patterns: [], exclusive_ids_by_name: {} },
  selectedAccountIds: [],
  selectedCampaign: "all",
  selectedLeadsCampaign: "all",
  selectedLeadsTag: "all",
  selectedAgeBucket: "all",
  selectedAdset: "all",
  rangeDays: "7",
  startDate: "",
  endDate: "",
  activeTab: "overview",
  campaignTableSearch: "",
  campaignTableFilteredRows: [],
  campaignSortBy: "gastos",
  campaignSortDir: "desc",
  macroSortBy: "gastos",
  macroSortDir: "desc",
  leadsSortBy: "score",
  leadsSortDir: "desc",
  ageCreativeSortBy: "leads",
  ageCreativeSortDir: "desc",
  accountIds: [],
  accountOptions: [],
  accountOptionGroups: new Map(),
  adImageByAdId: new Map(),
  funnelVisitorMetric: "impressions",
  allowedTabs: ["overview", "campaigns", "adsets", "ads", "audiences", "conversions", "reports", "alerts", "settings"],
  currentUserRole: "viewer",
  pipelineStatus: null,
};

const ui = {
  appShell: document.querySelector(".app-shell"),
  menuToggle: document.getElementById("menuToggle"),
  sidebarCollapseBtn: document.getElementById("sidebarCollapseBtn"),
  menuOverlay: document.getElementById("menuOverlay"),
  investmentTotalText: document.getElementById("investmentTotalText"),
  overviewPeriodSummary: document.getElementById("overviewPeriodSummary"),
  overviewMainChart: document.getElementById("overviewMainChart"),
  overviewMainEmpty: document.getElementById("overviewMainEmpty"),
  overviewExecutiveSummary: document.getElementById("overviewExecutiveSummary"),
  overviewAlertList: document.getElementById("overviewAlertList"),
  overviewCampaignTableBody: document.getElementById("overviewCampaignTableBody"),
  overviewCampaignMeta: document.getElementById("overviewCampaignMeta"),
  overviewMixBars: document.getElementById("overviewMixBars"),
  overviewHealthPanel: document.getElementById("overviewHealthPanel"),
  overviewHealthIcon: document.getElementById("overviewHealthIcon"),
  overviewHealthTitle: document.getElementById("overviewHealthTitle"),
  overviewHealthCopy: document.getElementById("overviewHealthCopy"),
  overviewActionScale: document.getElementById("overviewActionScale"),
  overviewActionHold: document.getElementById("overviewActionHold"),
  overviewActionReduce: document.getElementById("overviewActionReduce"),
  overviewCompanyRank: document.getElementById("overviewCompanyRank"),
  overviewCampaignRank: document.getElementById("overviewCampaignRank"),
  accountFilter: document.getElementById("accountFilter"),
  quickAccountFilter: document.getElementById("quickAccountFilter"),
  accountMulti: document.getElementById("accountMulti"),
  accountMultiTrigger: document.getElementById("accountMultiTrigger"),
  accountMultiMenu: document.getElementById("accountMultiMenu"),
  accountMultiList: document.getElementById("accountMultiList"),
  accountAllCheckbox: document.getElementById("accountAllCheckbox"),
  rangeFilter: document.getElementById("rangeFilter"),
  quickRangeFilter: document.getElementById("quickRangeFilter"),
  startDate: document.getElementById("startDate"),
  quickStartDate: document.getElementById("quickStartDate"),
  endDate: document.getElementById("endDate"),
  quickEndDate: document.getElementById("quickEndDate"),
  windowLabel: document.getElementById("windowLabel"),
  chartCampaignFilter: document.getElementById("chartCampaignFilter"),
  chartAdsetFilter: document.getElementById("chartAdsetFilter"),
  exportPngBtn: document.getElementById("exportPngBtn"),
  exportPdfBtn: document.getElementById("exportPdfBtn"),
  exportMacroPngBtn: document.getElementById("exportMacroPngBtn"),
  exportMacroPdfBtn: document.getElementById("exportMacroPdfBtn"),
  exportMacroManagerPdfBtn: document.getElementById("exportMacroManagerPdfBtn"),
  exportExecutiveReportPdfBtn: document.getElementById("exportExecutiveReportPdfBtn"),
  downloadExecutiveReportHtmlBtn: document.getElementById("downloadExecutiveReportHtmlBtn"),
  viewExecutiveReportBtn: document.getElementById("viewExecutiveReportBtn"),
  exportMacroCsvAllBtn: document.getElementById("exportMacroCsvAllBtn"),
  exportMacroCsvCampBtn: document.getElementById("exportMacroCsvCampBtn"),
  exportMacroCsvAdsetBtn: document.getElementById("exportMacroCsvAdsetBtn"),
  campaignSearch: document.getElementById("campaignSearch"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
  campaignPerfTableBody: document.getElementById("campaignPerfTableBody"),
  companySpendTableBody: document.getElementById("companySpendTableBody"),
  campaignSortHeaders: document.querySelectorAll(".sortable-th"),
  macroSortHeaders: document.querySelectorAll(".macro-sortable-th"),
  leadsSortHeaders: document.querySelectorAll(".leads-sortable-th"),
  ageCreativeSortHeaders: document.querySelectorAll(".age-creative-sortable-th"),
  campaignPerfMeta: document.getElementById("campaignPerfMeta"),
  companySpendMeta: document.getElementById("companySpendMeta"),
  campaignPerfEmpty: document.getElementById("campaignPerfEmpty"),
  companySpendEmpty: document.getElementById("companySpendEmpty"),
  adsetTableBody: document.getElementById("adsetTableBody"),
  adsetTableMeta: document.getElementById("adsetTableMeta"),
  adsetTableEmpty: document.getElementById("adsetTableEmpty"),
  adsTableBody: document.getElementById("adsTableBody"),
  adsTableMeta: document.getElementById("adsTableMeta"),
  adsTableEmpty: document.getElementById("adsTableEmpty"),
  ageInsightSummary: document.getElementById("ageInsightSummary"),
  ageDistributionRows: document.getElementById("ageDistributionRows"),
  ageBucketFilter: document.getElementById("ageBucketFilter"),
  agePerfTableBody: document.getElementById("agePerfTableBody"),
  agePerfMeta: document.getElementById("agePerfMeta"),
  agePerfEmpty: document.getElementById("agePerfEmpty"),
  ageCreativeTableBody: document.getElementById("ageCreativeTableBody"),
  ageCreativeMeta: document.getElementById("ageCreativeMeta"),
  ageCreativeEmpty: document.getElementById("ageCreativeEmpty"),
  macroTableBody: document.getElementById("macroTableBody"),
  macroEmpty: document.getElementById("macroEmpty"),
  alertsSummary: document.getElementById("alertsSummary"),
  alertsFullList: document.getElementById("alertsFullList"),
  settingsAccountCount: document.getElementById("settingsAccountCount"),
  settingsDataRange: document.getElementById("settingsDataRange"),
  settingsPipelineStatus: document.getElementById("settingsPipelineStatus"),
  aiForm: document.getElementById("aiForm"),
  aiQuestion: document.getElementById("aiQuestion"),
  aiSendBtn: document.getElementById("aiSendBtn"),
  aiClearBtn: document.getElementById("aiClearBtn"),
  aiMessages: document.getElementById("aiMessages"),
  aiError: document.getElementById("aiError"),
  dailyComboChart: document.getElementById("dailyComboChart"),
  dailyComboEmpty: document.getElementById("dailyComboEmpty"),
  kpiGrid: document.getElementById("kpiGrid"),
  leadsAnswersGrid: document.getElementById("leadsAnswersGrid"),
  leadsQualifiedTableBody: document.getElementById("leadsQualifiedTableBody"),
  leadsQualifiedEmpty: document.getElementById("leadsQualifiedEmpty"),
  leadsCampaignFilter: document.getElementById("leadsCampaignFilter"),
  leadsTagFilter: document.getElementById("leadsTagFilter"),
  leadsListMeta: document.getElementById("leadsListMeta"),
  leadGranularity: document.getElementById("leadGranularity"),
  costGranularity: document.getElementById("costGranularity"),
  leadsChart: document.getElementById("leadsChart"),
  costChart: document.getElementById("costChart"),
    funnelStages: document.getElementById("funnelStages"),
    funnelVisitorMetric: document.getElementById("funnelVisitorMetric"),
  themeToggle: document.getElementById("themeToggle"),
  fullscreenBtn: document.getElementById("fullscreenBtn"),
  adminBtn: document.getElementById("adminBtn"),
  logoutBtn: document.getElementById("logoutBtn"),
  adminCreateForm: document.getElementById("adminCreateForm"),
  adminNewUsername: document.getElementById("adminNewUsername"),
  adminNewPassword: document.getElementById("adminNewPassword"),
  adminNewRole: document.getElementById("adminNewRole"),
  adminCreateTabs: document.getElementById("adminCreateTabs"),
  adminCreateMsg: document.getElementById("adminCreateMsg"),
  adminUsersTableBody: document.getElementById("adminUsersTableBody"),
  adminUsersMsg: document.getElementById("adminUsersMsg"),
  pipelineStatusBadge: document.getElementById("pipelineStatusBadge"),
  tabButtons: document.querySelectorAll(".tab-btn"),
  panels: document.querySelectorAll(".tab-panel"),
  errorBox: document.getElementById("errorBox"),
};

const aiState = {
  history: [],
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    const n = text[i + 1];

    if (quoted) {
      if (c === '"' && n === '"') {
        value += '"';
        i += 1;
      } else if (c === '"') {
        quoted = false;
      } else {
        value += c;
      }
      continue;
    }

    if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(value);
      value = "";
    } else if (c === "\n") {
      row.push(value.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      value = "";
    } else value += c;
  }

  if (value.length || row.length) {
    row.push(value.replace(/\r$/, ""));
    rows.push(row);
  }

  const headers = rows.shift() || [];
  return rows
    .filter((r) => r.length && r.some((v) => v !== ""))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""])));
}

async function loadCsv(path, optional = false) {
  const sep = path.includes("?") ? "&" : "?";
  const noCachePath = `${path}${sep}cb=${CACHE_BUSTER}`;
  const response = await fetch(noCachePath, { cache: "no-store" });
  if (!response.ok) {
    if (optional) return [];
    throw new Error(`Falha ao carregar ${path}`);
  }
  return parseCsv(await response.text());
}

async function loadJson(path, optional = false) {
  const sep = path.includes("?") ? "&" : "?";
  const noCachePath = `${path}${sep}cb=${CACHE_BUSTER}`;
  const response = await fetch(noCachePath, { cache: "no-store" });
  if (!response.ok) {
    if (optional) return null;
    throw new Error(`Falha ao carregar ${path}`);
  }
  return response.json();
}

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const safeDiv = (a, b) => (b ? a / b : 0);
const totalResultados = (leads, conversas) => num(leads) + num(conversas);
const custoPorResultado = (investimento, leads, conversas) =>
  safeDiv(num(investimento), totalResultados(leads, conversas));

const fmt = {
  money: (v) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v),
  int: (v) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(v),
  pct: (v) => `${(v * 100).toFixed(2).replace(".", ",")}%`,
};

function parseActionArray(raw) {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function actionValue(rawActions, actionType) {
  return parseActionArray(rawActions)
    .filter((x) => x.action_type === actionType)
    .reduce((acc, x) => acc + num(x.value), 0);
}

function messagingValue(rawActions) {
  const primary = actionValue(rawActions, MESSAGING_ACTION_PRIMARY);
  if (primary > 0) return primary;
  return actionValue(rawActions, MESSAGING_ACTION_FALLBACK);
}

function clickValue(row) {
  const linkClicks = actionValue(row?.actions, "link_click");
  if (linkClicks > 0) return linkClicks;
  return num(row?.clicks);
}

function messagingCostValue(rawCostPerActionType) {
  const primary = actionValue(rawCostPerActionType, MESSAGING_ACTION_PRIMARY);
  if (primary > 0) return primary;
  return actionValue(rawCostPerActionType, MESSAGING_ACTION_FALLBACK);
}

function thruplaysValue(rawActions) {
  const direct = actionValue(rawActions, "thruplay");
  if (direct > 0) return direct;
  return actionValue(rawActions, "video_view");
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function dateBounds(rows, field) {
  if (!rows.length) return { min: "", max: "" };
  const sorted = [...rows].sort((a, b) => String(a[field]).localeCompare(String(b[field])));
  return { min: sorted[0][field], max: sorted[sorted.length - 1][field] };
}

function monthBounds(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  const year = d.getFullYear();
  const month = d.getMonth();
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  return {
    start: first.toISOString().slice(0, 10),
    end: last.toISOString().slice(0, 10),
  };
}

function previousMonthBounds(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  const year = d.getFullYear();
  const month = d.getMonth();
  const first = new Date(year, month - 1, 1);
  const last = new Date(year, month, 0);
  return {
    start: first.toISOString().slice(0, 10),
    end: last.toISOString().slice(0, 10),
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toAbsoluteMediaUrl(rawUrl) {
  const v = String(rawUrl || "").trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v) || /^data:/i.test(v)) return v;
  try {
    return new URL(v, window.location.href).href;
  } catch {
    return v;
  }
}

function formatDateBr(value) {
  const raw = String(value || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return value || "-";
  const [year, month, day] = raw.split("-");
  return `${day}/${month}/${year}`;
}

function compactAccountName(accountId) {
  const meta = state.accountMap.get(accountId);
  if (!meta) return accountId;
  const base = String(meta.account_name || accountId)
    .split("[")[0]
    .replace(/\(\d+\)\s*$/g, "")
    .replace(/\s+-\s+read-only/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const normalized = normalizeText(base);
  const id = normalizeAccountId(accountId);
  const rule = (state.accountRules.accounts || []).find((item) => {
    const ids = (item.ids || []).map(normalizeAccountId);
    const aliases = [item.name, ...(item.aliases || [])].map(normalizeText);
    return ids.includes(id) || aliases.some((alias) => alias && ` ${normalized} `.includes(` ${alias} `));
  });
  const label = rule?.name || base;
  return label.length > 40 ? `${label.slice(0, 40).trim()}...` : label;
}

function compactCompanyName(name, maxLen = 40) {
  const base = String(name || "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\s+-\s+read-only/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!base) return "-";
  return base.length > maxLen ? `${base.slice(0, maxLen).trim()}...` : base;
}

function normalizeAccountId(value) {
  return String(value || "").replace(/^act_/i, "").trim();
}

function isLocalAdImagePath(value) {
  return String(value || "").startsWith("../data/gold/exports/ad_images/");
}

function buildAdImageIndex() {
  const map = new Map();
  for (const r of state.campaignsRaw || []) {
    const adId = String(r.ad_id || r.adid || "").trim();
    if (!adId) continue;
    const candidate = String(r.image_url || r.thumbnail_url || r.ad_image_url || "").trim();
    if (!candidate) continue;
    const current = String(map.get(adId) || "");
    if (!current || (isLocalAdImagePath(candidate) && !isLocalAdImagePath(current))) {
      map.set(adId, candidate);
    }
  }
  state.adImageByAdId = map;
}

function isBlockedAccountName(name) {
  const normalized = normalizeText(name || "");
  return (state.accountRules.blocked_name_patterns || []).some((pattern) =>
    normalized.includes(normalizeText(pattern)),
  );
}

function isBlockedReserveAccountName() {
  return false;
}

function isDisallowedByConfiguredId(name, accountId) {
  const normalized = normalizeText(name || "");
  const id = normalizeAccountId(accountId);
  return Object.entries(state.accountRules.exclusive_ids_by_name || {}).some(
    ([pattern, ids]) => normalized.includes(normalizeText(pattern)) &&
      !(ids || []).map(normalizeAccountId).includes(id),
  );
}

function applyAccountBlocklist(accountsRaw, campaignsRaw, accountsDim, leadsRaw, campaignAgeRaw = []) {
  const blockedIds = new Set((state.accountRules.hidden_ids || []).map(normalizeAccountId));

  for (const r of accountsDim || []) {
    const accountName = String(r.account_name || r.business_name || "");
    const accIdNorm = normalizeAccountId(r.ad_account_id);
    const status = String(r.account_status || "").trim();
    const isInvalidStatus = status && status !== "1";
    if (isInvalidStatus || isBlockedAccountName(accountName) || isDisallowedByConfiguredId(accountName, r.ad_account_id)) {
      blockedIds.add(accIdNorm);
    }
  }
  for (const r of accountsRaw || []) {
    const maybeName = r.account_name || r.business_name || "";
    const accIdNorm = normalizeAccountId(r.ad_account_id);
    if (isBlockedAccountName(maybeName) || isDisallowedByConfiguredId(maybeName, r.ad_account_id)) {
      blockedIds.add(accIdNorm);
    }
  }

  const cleanAccountsRaw = (accountsRaw || []).filter((r) => !blockedIds.has(normalizeAccountId(r.ad_account_id)));
  const cleanAccountsDim = (accountsDim || []).filter((r) => !blockedIds.has(normalizeAccountId(r.ad_account_id)));
  const cleanCampaignsRaw = (campaignsRaw || []).filter((r) => !blockedIds.has(normalizeAccountId(r.ad_account_id)));

  const blockedCampaignIds = new Set(
    (campaignsRaw || [])
      .filter((r) => blockedIds.has(normalizeAccountId(r.ad_account_id)))
      .map((r) => String(r.campaign_id || "").trim())
      .filter(Boolean),
  );

  const cleanLeadsRaw = (leadsRaw || []).filter((r) => {
    const accId = normalizeAccountId(r.ad_account_id);
    const campaignId = String(r.campaign_id || "").trim();
    const accountName = String(r.ad_account_name || "");
    if (blockedIds.has(accId)) return false;
    if (blockedCampaignIds.has(campaignId)) return false;
    if (isBlockedAccountName(accountName) || isBlockedReserveAccountName(accountName)) return false;
    return true;
  });

  const cleanCampaignAgeRaw = (campaignAgeRaw || []).filter((r) => {
    const accId = normalizeAccountId(r.ad_account_id);
    const campaignId = String(r.campaign_id || "").trim();
    if (blockedIds.has(accId)) return false;
    if (blockedCampaignIds.has(campaignId)) return false;
    return true;
  });

  return {
    accountsRaw: cleanAccountsRaw,
    campaignsRaw: cleanCampaignsRaw,
    campaignAgeRaw: cleanCampaignAgeRaw,
    accountsDim: cleanAccountsDim,
    leadsRaw: cleanLeadsRaw,
  };
}

function buildAccountMap() {
  const map = new Map();
  for (const r of state.accountsDim) {
    map.set(r.ad_account_id, {
      account_name: r.account_name || r.ad_account_id,
      business_name: r.business_name || "",
    });
  }
  for (const r of state.accountsRaw) {
    if (!map.has(r.ad_account_id)) {
      map.set(r.ad_account_id, { account_name: r.ad_account_id, business_name: "" });
    }
  }
  state.accountMap = map;
}

function uiIcon(name) {
  const paths = {
    moon: '<path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
    expand: '<path d="M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5"/>',
    collapse: '<path d="M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5"/>',
  };
  return `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || ""}</svg>`;
}

function applyTheme(theme) {
  const normalized = theme === "dark" ? "dark" : "light";
  document.body.setAttribute("data-theme", normalized);
  localStorage.setItem("bi_theme", normalized);
  localStorage.setItem("bi_workspace_theme", normalized);
  ui.themeToggle.innerHTML = uiIcon(normalized === "dark" ? "sun" : "moon");
}

function initTheme() {
  const saved = localStorage.getItem("bi_workspace_theme");
  const currentDesign = localStorage.getItem("bi_design_version") === "20261022";
  applyTheme(currentDesign ? saved || "dark" : "dark");
  localStorage.setItem("bi_design_version", "20261022");
  ui.themeToggle.addEventListener("click", () => {
    const current = document.body.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
    render();
  });
}

function normalizeAllowedTabs(tabs, role = "viewer") {
  const currentTabs = ["overview", "campaigns", "adsets", "ads", "audiences", "conversions", "reports", "alerts", "settings"];
  if (role === "admin") return currentTabs;

  const legacyMap = {
    performance: ["campaigns", "adsets", "ads"],
    idade: ["audiences"],
    leads: ["conversions"],
    custos: ["reports"],
    macro: ["reports"],
  };
  const normalized = new Set();
  for (const tab of Array.isArray(tabs) ? tabs : []) {
    if (currentTabs.includes(tab)) normalized.add(tab);
    for (const replacement of legacyMap[tab] || []) normalized.add(replacement);
  }
  normalized.add("overview");
  return [...normalized];
}

async function initAuthControls() {
  if (window.BIAuth?.ready) {
    await window.BIAuth.ready.catch(() => null);
  }
  const user = window.BIAuth?.currentUser ? window.BIAuth.currentUser() : null;
  state.currentUserRole = user?.role || "viewer";
  const roleLabel = { admin: "Administrador", manager: "Gestor de tráfego", viewer: "Visualizador" }[state.currentUserRole] || "Visualizador";
  for (const id of ["currentUserName", "settingsUserName"]) {
    const node = document.getElementById(id);
    if (node) node.textContent = user?.username || "Usuário";
  }
  for (const id of ["currentUserRole", "settingsUserRole"]) {
    const node = document.getElementById(id);
    if (node) node.textContent = roleLabel;
  }
  const avatar = document.getElementById("currentUserAvatar");
  if (avatar) avatar.textContent = String(user?.username || "U").slice(0, 2).toUpperCase();
  document.getElementById("manageUsersLink")?.classList.toggle("hidden", user?.role !== "admin");
  const passwordForm = document.getElementById("passwordChangeForm");
  passwordForm?.classList.toggle("hidden", !user || user.role === "admin");
  passwordForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = passwordForm.querySelector("button");
    const status = document.getElementById("passwordChangeStatus");
    button.disabled = true;
    try {
      const values = new FormData(passwordForm);
      const result = await window.BIAuth.changePassword(values.get("currentPassword"), values.get("password"));
      if (!result.ok) { status.textContent = result.error || "Não foi possível alterar a senha."; return; }
      await window.BIAuth.signOut();
      window.location.replace(window.BIAuth.loginUrl());
    } catch { status.textContent = "Não foi possível conectar. Tente novamente."; }
    finally { button.disabled = false; }
  });
  state.allowedTabs = normalizeAllowedTabs(user?.tabs?.length ? user.tabs : state.allowedTabs, state.currentUserRole);
  if (ui.adminBtn) {
    const isAdmin = user && user.role === "admin";
    ui.adminBtn.classList.toggle("hidden", !isAdmin);
    ui.adminBtn.addEventListener("click", () => {
      if (!isAdmin) return;
      state.activeTab = "admin";
      render();
    });
  }
  ui.logoutBtn?.addEventListener("click", async () => {
    if (window.BIAuth?.signOut) await window.BIAuth.signOut();
    const path = window.location.pathname || "";
    const base = path.slice(0, path.lastIndexOf("/") + 1);
    window.location.replace(`${base}login.html`);
  });
}

function updateFullscreenButton() {
  if (!ui.fullscreenBtn) return;
  const isFs = !!document.fullscreenElement;
  ui.fullscreenBtn.innerHTML = uiIcon(isFs ? "collapse" : "expand");
  ui.fullscreenBtn.title = isFs ? "Sair da tela cheia" : "Tela cheia";
  ui.fullscreenBtn.setAttribute("aria-label", isFs ? "Sair da tela cheia" : "Tela cheia");
}

function initFullscreen() {
  if (!ui.fullscreenBtn) return;
  updateFullscreenButton();
  ui.fullscreenBtn.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // browser may block fullscreen without user gesture/policy
    } finally {
      updateFullscreenButton();
    }
  });
  document.addEventListener("fullscreenchange", updateFullscreenButton);
}

function applyTabPermissions() {
  const base = Array.isArray(state.allowedTabs) ? [...state.allowedTabs] : ["overview"];
  const normalized = state.currentUserRole === "admin" ? base : base.filter((t) => t !== "admin");
  const allowed = new Set(normalized.length ? normalized : ["overview"]);
  ui.tabButtons.forEach((btn) => {
    const tab = btn.dataset.tab;
    if (!tab) return;
    const allowedTab = allowed.has(tab);
    btn.classList.toggle("hidden", !allowedTab);
    if (!allowedTab) btn.classList.remove("active");
  });
  ui.panels.forEach((panel) => {
    const tab = panel.dataset.panel;
    if (!tab) return;
    const allowedTab = allowed.has(tab);
    panel.classList.toggle("hidden", !allowedTab);
    if (!allowedTab) panel.classList.remove("active");
  });

  if (!allowed.has(state.activeTab)) {
    state.activeTab = allowed.has("overview") ? "overview" : [...allowed][0] || "overview";
  }
  ui.tabButtons.forEach((b) => b.classList.toggle("active", b.dataset.tab === state.activeTab));
  ui.panels.forEach((p) => p.classList.toggle("active", p.dataset.panel === state.activeTab));
}

function initAdminPanel() {
  if (!ui.adminCreateForm || !ui.adminUsersTableBody) return;
  const allTabs = (window.BIAuth?.allowedTabs || ["overview", "campaigns", "adsets", "ads", "audiences", "conversions", "reports", "alerts", "settings"]).filter((t) => t !== "admin");

  function renderCreateTabs() {
    if (!ui.adminCreateTabs) return;
    ui.adminCreateTabs.innerHTML = allTabs
      .map(
        (t) => `
      <label class="admin-tab-opt">
        <input class="admin-create-tab" type="checkbox" value="${t}" ${t === "overview" ? "checked disabled" : "checked"} />
        <span>${t}</span>
      </label>`,
      )
      .join("");
  }

  function renderUsers() {
    const users = window.BIAuth?.listUsers ? window.BIAuth.listUsers() : [];
    if (!users.length) {
      ui.adminUsersTableBody.innerHTML = "";
      return;
    }
    ui.adminUsersTableBody.innerHTML = users
      .map((u, idx) => {
        const isAdmin = u.role === "admin";
        const tabsHtml = allTabs
          .map(
            (t) => `
          <label class="admin-tab-opt inline">
            <input type="checkbox" class="admin-edit-tab" data-user="${escapeHtml(u.username)}" value="${t}" ${
              u.tabs?.includes(t) ? "checked" : ""
            } ${t === "overview" ? "disabled" : ""} ${isAdmin ? "disabled" : ""}/>
            <span>${t}</span>
          </label>`,
          )
          .join("");
        return `
        <tr>
          <td>${escapeHtml(u.username)}</td>
          <td>${escapeHtml(u.role)}</td>
          <td>
            <div class="admin-tabs-row">
              ${tabsHtml}
              ${isAdmin ? "" : `<button class="btn-sm admin-save-tabs-btn" type="button" data-user="${escapeHtml(u.username)}">Salvar abas</button>`}
            </div>
          </td>
          <td>${u.mustChangePassword ? "Sim" : "Não"}</td>
          <td>${u.createdAt ? new Date(u.createdAt).toLocaleString("pt-BR") : "-"}</td>
          <td>
            <div class="admin-actions">
              <input id="adminResetPwd_${idx}" type="password" placeholder="Nova senha" minlength="6" />
              <button class="btn-sm admin-reset-btn" type="button" data-user="${escapeHtml(u.username)}" data-idx="${idx}">Resetar</button>
            </div>
          </td>
        </tr>`;
      })
      .join("");

    ui.adminUsersTableBody.querySelectorAll(".admin-save-tabs-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const username = btn.getAttribute("data-user");
        const checked = [...ui.adminUsersTableBody.querySelectorAll(`.admin-edit-tab[data-user="${username}"]:checked`)].map((x) => x.value);
        const out = window.BIAuth?.updateUserTabs ? window.BIAuth.updateUserTabs(username, checked) : { ok: false };
        if (!out.ok) {
          ui.adminUsersMsg.textContent = `Falha ao salvar abas de ${username}.`;
          return;
        }
        ui.adminUsersMsg.textContent = `Abas de ${username} atualizadas.`;
        renderUsers();
      });
    });

    ui.adminUsersTableBody.querySelectorAll(".admin-reset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = btn.getAttribute("data-idx");
        const username = btn.getAttribute("data-user");
        const input = document.getElementById(`adminResetPwd_${idx}`);
        const pwd = input?.value || "";
        const out = window.BIAuth?.resetUserPassword ? window.BIAuth.resetUserPassword(username, pwd) : { ok: false };
        if (!out.ok) {
          ui.adminUsersMsg.textContent = "Falha ao resetar senha (mínimo 6 caracteres).";
          return;
        }
        ui.adminUsersMsg.textContent = `Senha resetada para ${username}. Troca obrigatória no próximo login.`;
        renderUsers();
      });
    });
  }

  ui.adminCreateForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const username = ui.adminNewUsername?.value || "";
    const password = ui.adminNewPassword?.value || "";
    const role = ui.adminNewRole?.value || "viewer";
    const tabs = [...document.querySelectorAll(".admin-create-tab:checked")].map((x) => x.value);
    const out = window.BIAuth?.addUser ? window.BIAuth.addUser(username, password, role, tabs) : { ok: false };
    if (!out.ok) {
      ui.adminCreateMsg.textContent = "Falha ao criar usuário (senha >= 6 e usuário único).";
      return;
    }
    ui.adminCreateMsg.textContent = "Usuário criado com sucesso. Troca de senha obrigatória no primeiro acesso.";
    ui.adminCreateForm.reset();
    renderCreateTabs();
    renderUsers();
  });

  renderCreateTabs();
  renderUsers();
}

function initTabs() {
  const activateTab = (tab) => {
    if (!state.allowedTabs.includes(tab)) return;
    state.activeTab = tab;
    ui.tabButtons.forEach((button) => button.classList.toggle("active", button.dataset.tab === tab));
    ui.panels.forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === tab));
    ui.appShell?.classList.remove("menu-open");
    render();
    document.querySelector(`.tab-panel[data-panel="${tab}"]`)?.scrollTo({ top: 0 });
  };

  ui.tabButtons.forEach((button) => button.addEventListener("click", () => activateTab(button.dataset.tab)));
  document.querySelectorAll("[data-open-tab]").forEach((button) => {
    button.addEventListener("click", () => activateTab(button.dataset.openTab));
  });
}

function initMobileMenu() {
  if (!ui.menuToggle || !ui.appShell) return;
  ui.menuToggle.addEventListener("click", () => {
    if (window.innerWidth <= 900) {
      ui.appShell.classList.toggle("menu-open");
      return;
    }
    const hidden = ui.appShell.classList.toggle("sidebar-hidden");
    localStorage.setItem("bi_sidebar_hidden", hidden ? "1" : "0");
  });
  ui.menuOverlay?.addEventListener("click", () => {
    ui.appShell.classList.remove("menu-open");
  });
  ui.sidebarCollapseBtn?.addEventListener("click", () => {
    const hidden = ui.appShell.classList.toggle("sidebar-hidden");
    localStorage.setItem("bi_sidebar_hidden", hidden ? "1" : "0");
  });

  const saved = localStorage.getItem("bi_sidebar_hidden");
  if (saved === "1" && window.innerWidth > 900) {
    ui.appShell.classList.add("sidebar-hidden");
  }
}

function renderAiMessages() {
  if (!ui.aiMessages) return;
  if (!aiState.history.length) {
    ui.aiMessages.innerHTML = `<div class="muted-line">Faça uma pergunta para testar o agente.</div>`;
    return;
  }
  ui.aiMessages.innerHTML = aiState.history
    .map(
      (m) => `<div class="ai-msg ${m.role === "user" ? "user" : "assistant"}">${escapeHtml(m.content)}</div>`,
    )
    .join("");
  ui.aiMessages.scrollTop = ui.aiMessages.scrollHeight;
}

function applySelectedAccountIds(ids) {
  const allowed = new Set(state.accountIds);
  state.selectedAccountIds = [...new Set((ids || []).filter((id) => allowed.has(id)))];
}

function normalizeAccountOptionKey(label) {
  return String(label || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function buildAccountFilterOptions() {
  const groups = new Map();
  for (const id of state.accountIds || []) {
    const label = compactAccountName(id);
    const key = normalizeAccountOptionKey(label);
    if (!key) continue;
    if (!groups.has(key)) {
      groups.set(key, {
        value: id,
        label,
        ids: [],
      });
    }
    groups.get(key).ids.push(id);
  }

  state.accountOptions = [...groups.values()].sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  state.accountOptionGroups = new Map(state.accountOptions.map((opt) => [opt.value, opt.ids]));
}

function accountIdsForFilterValue(value) {
  const v = String(value || "");
  return state.accountOptionGroups?.get(v) || (v ? [v] : []);
}

function toggleAccountSelectionByValue(value) {
  const v = String(value || "");
  if (!v || v === ALL_ACCOUNTS_VALUE) {
    state.selectedAccountIds = [];
    return;
  }
  const ids = accountIdsForFilterValue(v).filter((id) => state.accountIds.includes(id));
  if (!ids.length) return;
  const cur = new Set(state.selectedAccountIds || []);
  const allSelected = ids.every((id) => cur.has(id));
  ids.forEach((id) => {
    if (allSelected) cur.delete(id);
    else cur.add(id);
  });
  state.selectedAccountIds = [...cur];
}

function closeAccountMultiMenu() {
  ui.accountMultiMenu?.classList.add("hidden");
}

function initAccountMultiPicker() {
  if (!ui.accountMulti || !ui.accountMultiTrigger || !ui.accountMultiMenu) return;

  ui.accountMultiTrigger.addEventListener("click", (event) => {
    event.stopPropagation();
    ui.accountMultiMenu.classList.toggle("hidden");
  });

  ui.accountAllCheckbox?.addEventListener("change", () => {
    if (ui.accountAllCheckbox.checked) {
      state.selectedAccountIds = [];
      applyRangePreset();
      renderAccountFilterOptions("");
      render();
    }
  });

  document.addEventListener("click", (event) => {
    if (!ui.accountMulti?.contains(event.target)) {
      closeAccountMultiMenu();
    }
  });
}

async function askGroq(question) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  let response;
  try {
    response = await fetch(GROQ_CHAT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question,
        history: aiState.history.slice(-8),
      }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    const txt = await response.text();
    throw new Error(`Falha IA (${response.status}): ${txt || "sem detalhes"}`);
  }
  const payload = await response.json();
  return String(payload.answer || "").trim() || "Sem resposta da IA.";
}

function initAiAssistant() {
  if (!ui.aiForm || !ui.aiQuestion) return;
  renderAiMessages();
  ui.aiForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = (ui.aiQuestion.value || "").trim();
    if (!question) return;
    ui.aiError?.classList.add("hidden");
    aiState.history.push({ role: "user", content: question });
    renderAiMessages();
    ui.aiQuestion.value = "";
    if (ui.aiSendBtn) ui.aiSendBtn.disabled = true;
    try {
      const answer = await askGroq(question);
      aiState.history.push({ role: "assistant", content: answer });
    } catch (err) {
      ui.aiError.textContent = err.message;
      ui.aiError.classList.remove("hidden");
      aiState.history.push({ role: "assistant", content: "Erro ao consultar IA." });
    } finally {
      if (ui.aiSendBtn) ui.aiSendBtn.disabled = false;
      renderAiMessages();
    }
  });
  ui.aiClearBtn?.addEventListener("click", () => {
    aiState.history = [];
    ui.aiError?.classList.add("hidden");
    renderAiMessages();
  });
}

function initFilters() {
  state.accountIds = [
    ...new Set([
      ...state.accountsRaw.map((r) => r.ad_account_id),
      ...state.accountsDim.map((r) => r.ad_account_id),
    ]),
  ]
    .sort((a, b) => compactAccountName(a).localeCompare(compactAccountName(b), "pt-BR"));
  buildAccountFilterOptions();
  renderAccountFilterOptions("");
  if (ui.quickRangeFilter) {
    ui.quickRangeFilter.innerHTML = ui.rangeFilter.innerHTML;
  }

  const bounds = dateBounds(state.accountsRaw, "date");
  state.endDate = bounds.max;
  state.startDate = addDays(bounds.max, -6);
  if (state.startDate < bounds.min) state.startDate = bounds.min;

  ui.startDate.min = bounds.min;
  ui.startDate.max = bounds.max;
  ui.endDate.min = bounds.min;
  ui.endDate.max = bounds.max;
  ui.startDate.value = state.startDate;
  ui.endDate.value = state.endDate;
  if (ui.quickStartDate) {
    ui.quickStartDate.min = bounds.min;
    ui.quickStartDate.max = bounds.max;
    ui.quickStartDate.value = state.startDate;
  }
  if (ui.quickEndDate) {
    ui.quickEndDate.min = bounds.min;
    ui.quickEndDate.max = bounds.max;
    ui.quickEndDate.value = state.endDate;
  }

  ui.accountFilter.addEventListener("change", () => {
    toggleAccountSelectionByValue(ui.accountFilter.value);
    applyRangePreset();
    renderAccountFilterOptions("");
    render();
  });

  ui.rangeFilter.addEventListener("change", () => {
    state.rangeDays = ui.rangeFilter.value;
    applyRangePreset();
    if (ui.quickRangeFilter) ui.quickRangeFilter.value = state.rangeDays;
    render();
  });

  ui.startDate.addEventListener("change", () => {
    state.rangeDays = "custom";
    ui.rangeFilter.value = "custom";
    if (ui.quickRangeFilter) ui.quickRangeFilter.value = "custom";
    state.startDate = ui.startDate.value;
    if (ui.quickStartDate) ui.quickStartDate.value = state.startDate;
    render();
  });

  ui.endDate.addEventListener("change", () => {
    state.rangeDays = "custom";
    ui.rangeFilter.value = "custom";
    if (ui.quickRangeFilter) ui.quickRangeFilter.value = "custom";
    state.endDate = ui.endDate.value;
    if (ui.quickEndDate) ui.quickEndDate.value = state.endDate;
    render();
  });

  if (ui.quickAccountFilter) {
    ui.quickAccountFilter.addEventListener("change", () => {
      toggleAccountSelectionByValue(ui.quickAccountFilter.value);
      applyRangePreset();
      renderAccountFilterOptions("");
      render();
    });
  }
  if (ui.quickRangeFilter) {
    ui.quickRangeFilter.addEventListener("change", () => {
      state.rangeDays = ui.quickRangeFilter.value;
      ui.rangeFilter.value = state.rangeDays;
      applyRangePreset();
      render();
    });
  }
  if (ui.quickStartDate) {
    ui.quickStartDate.addEventListener("change", () => {
      state.rangeDays = "custom";
      ui.rangeFilter.value = "custom";
      if (ui.quickRangeFilter) ui.quickRangeFilter.value = "custom";
      state.startDate = ui.quickStartDate.value;
      ui.startDate.value = state.startDate;
      render();
    });
  }
  if (ui.quickEndDate) {
    ui.quickEndDate.addEventListener("change", () => {
      state.rangeDays = "custom";
      ui.rangeFilter.value = "custom";
      if (ui.quickRangeFilter) ui.quickRangeFilter.value = "custom";
      state.endDate = ui.quickEndDate.value;
      ui.endDate.value = state.endDate;
      render();
    });
  }

  if (ui.leadGranularity) ui.leadGranularity.addEventListener("change", render);
  if (ui.costGranularity) ui.costGranularity.addEventListener("change", render);
  ui.chartCampaignFilter.addEventListener("change", () => {
    state.selectedCampaign = ui.chartCampaignFilter.value;
    refreshChartAdsetFilter();
    render();
  });
  ui.chartAdsetFilter.addEventListener("change", () => {
    state.selectedAdset = ui.chartAdsetFilter.value;
    render();
  });
  ui.exportPngBtn.addEventListener("click", () => {
    const dataUrl = ui.dailyComboChart.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `daily_spend_leads_conversations_${state.startDate}_${state.endDate}.png`;
    a.click();
  });
  if (ui.exportPdfBtn) {
    ui.exportPdfBtn.addEventListener("click", () => {
      const dataUrl = ui.dailyComboChart.toDataURL("image/png");
      const win = window.open("", "_blank");
      if (!win) return;
      win.document.write(`
        <html>
          <head><title>Grafico - Investimento vs Leads vs Conversas</title></head>
          <body style="margin:0;padding:20px;font-family:Manrope,system-ui,sans-serif;">
            <h3 style="margin:0 0 12px 0;">Investimento vs Leads vs Conversas (Dia)</h3>
            <img src="${dataUrl}" style="width:100%;height:auto;border:1px solid #ddd;border-radius:8px;" />
          </body>
        </html>
      `);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
    });
  }
  if (ui.exportMacroPngBtn) {
    ui.exportMacroPngBtn.addEventListener("click", () => {
      const rows = buildAdPerformanceRows(filterCampaignRows(filterAccountRows()));
      exportMacroTablePng(rows);
    });
  }
  if (ui.exportMacroPdfBtn) {
    ui.exportMacroPdfBtn.addEventListener("click", () => {
      const rows = buildAdPerformanceRows(filterCampaignRows(filterAccountRows()));
      exportMacroTablePdf(rows);
    });
  }
  if (ui.exportMacroManagerPdfBtn) {
    ui.exportMacroManagerPdfBtn.addEventListener("click", () => {
      const accountRows = filterAccountRows();
      const cRows = filterCampaignRows(accountRows);
      exportMacroManagerReportPdf(accountRows, cRows);
    });
  }
  if (ui.exportExecutiveReportPdfBtn) {
    ui.exportExecutiveReportPdfBtn.addEventListener("click", async () => {
      const accountRows = filterAccountRows();
      const cRows = filterCampaignRows(accountRows);
      ui.exportExecutiveReportPdfBtn.disabled = true;
      ui.exportExecutiveReportPdfBtn.textContent = "Gerando PDF...";
      try {
        await exportDdmInsightsReport(accountRows, cRows, { print: true });
      } catch (error) {
        document.getElementById("reportExportStatus").textContent = "Não foi possível preparar o relatório. Tente novamente ou confira os filtros.";
        console.error("Falha ao preparar relatório", error);
      } finally {
        ui.exportExecutiveReportPdfBtn.disabled = false;
        ui.exportExecutiveReportPdfBtn.textContent = "Imprimir / Salvar PDF";
      }
    });
  }
  if (ui.downloadExecutiveReportHtmlBtn) {
    ui.downloadExecutiveReportHtmlBtn.addEventListener("click", async () => {
      const accountRows = filterAccountRows();
      const cRows = filterCampaignRows(accountRows);
      ui.downloadExecutiveReportHtmlBtn.disabled = true;
      ui.downloadExecutiveReportHtmlBtn.textContent = "Gerando HTML...";
      try {
        await exportDdmInsightsReport(accountRows, cRows, { download: true });
      } catch (error) {
        document.getElementById("reportExportStatus").textContent = "Não foi possível baixar o HTML. Tente novamente ou confira os filtros.";
        console.error("Falha ao baixar relatório", error);
      } finally {
        ui.downloadExecutiveReportHtmlBtn.disabled = false;
        ui.downloadExecutiveReportHtmlBtn.textContent = "Baixar HTML";
      }
    });
  }
  if (ui.viewExecutiveReportBtn) {
    ui.viewExecutiveReportBtn.addEventListener("click", async () => {
      const accountRows = filterAccountRows();
      const cRows = filterCampaignRows(accountRows);
      ui.viewExecutiveReportBtn.disabled = true;
      ui.viewExecutiveReportBtn.textContent = "Abrindo...";
      try {
        await exportDdmInsightsReport(accountRows, cRows);
      } catch (error) {
        document.getElementById("reportExportStatus").textContent = "Não foi possível abrir o relatório. Tente novamente ou use Baixar HTML.";
        console.error("Falha ao visualizar relatório", error);
      } finally {
        ui.viewExecutiveReportBtn.disabled = false;
        ui.viewExecutiveReportBtn.textContent = "Visualizar HTML";
      }
    });
  }
  if (ui.exportMacroCsvAllBtn) {
    ui.exportMacroCsvAllBtn.addEventListener("click", () => {
      const cRows = filterCampaignRows(filterAccountRows());
      exportMacroAllCsv(cRows);
    });
  }
  if (ui.exportMacroCsvCampBtn) {
    ui.exportMacroCsvCampBtn.addEventListener("click", () => {
      const cRows = filterCampaignRows(filterAccountRows());
      exportMacroCampaignCsv(cRows);
    });
  }
  if (ui.exportMacroCsvAdsetBtn) {
    ui.exportMacroCsvAdsetBtn.addEventListener("click", () => {
      const cRows = filterCampaignRows(filterAccountRows());
      exportMacroAdsetCsv(cRows);
    });
  }
  if (ui.campaignSearch) {
    ui.campaignSearch.addEventListener("input", () => {
      state.campaignTableSearch = ui.campaignSearch.value.trim().toLowerCase();
      render();
    });
  }
  if (ui.exportCsvBtn) {
    ui.exportCsvBtn.addEventListener("click", () => {
      exportCampaignTableCsv(state.campaignTableFilteredRows);
    });
  }
  if (ui.campaignSortHeaders?.length) {
    ui.campaignSortHeaders.forEach((th) => {
      th.addEventListener("click", () => {
        const key = th.dataset.sort;
        if (!key) return;
        if (state.campaignSortBy === key) {
          state.campaignSortDir = state.campaignSortDir === "desc" ? "asc" : "desc";
        } else {
          state.campaignSortBy = key;
          state.campaignSortDir = "desc";
        }
        render();
      });
    });
  }
  if (ui.macroSortHeaders?.length) {
    ui.macroSortHeaders.forEach((th) => {
      th.addEventListener("click", () => {
        const key = th.dataset.macroSort;
        if (!key) return;
        if (state.macroSortBy === key) {
          state.macroSortDir = state.macroSortDir === "desc" ? "asc" : "desc";
        } else {
          state.macroSortBy = key;
          state.macroSortDir = "desc";
        }
        render();
      });
    });
  }
  if (ui.leadsSortHeaders?.length) {
    ui.leadsSortHeaders.forEach((th) => {
      th.addEventListener("click", () => {
        const key = th.dataset.leadsSort;
        if (!key) return;
        if (state.leadsSortBy === key) {
          state.leadsSortDir = state.leadsSortDir === "desc" ? "asc" : "desc";
        } else {
          state.leadsSortBy = key;
          state.leadsSortDir = key === "score" ? "desc" : "asc";
        }
        render();
      });
    });
  }
  if (ui.leadsCampaignFilter) {
    ui.leadsCampaignFilter.addEventListener("change", () => {
      state.selectedLeadsCampaign = ui.leadsCampaignFilter.value || "all";
      render();
    });
  }
  if (ui.leadsTagFilter) {
    ui.leadsTagFilter.addEventListener("change", () => {
      state.selectedLeadsTag = ui.leadsTagFilter.value || "all";
      render();
    });
  }
  if (ui.ageBucketFilter) {
    ui.ageBucketFilter.addEventListener("change", () => {
      state.selectedAgeBucket = ui.ageBucketFilter.value || "all";
      render();
    });
  }
  if (ui.ageCreativeSortHeaders?.length) {
    ui.ageCreativeSortHeaders.forEach((th) => {
      th.addEventListener("click", () => {
        const key = th.dataset.ageSort;
        if (!key) return;
        if (state.ageCreativeSortBy === key) {
          state.ageCreativeSortDir = state.ageCreativeSortDir === "desc" ? "asc" : "desc";
        } else {
          state.ageCreativeSortBy = key;
          state.ageCreativeSortDir = "desc";
        }
        render();
      });
    });
  }
  refreshChartCampaignFilter();
  refreshChartAdsetFilter();
  if (ui.funnelVisitorMetric) {
    ui.funnelVisitorMetric.value = state.funnelVisitorMetric;
    ui.funnelVisitorMetric.addEventListener("change", () => {
      state.funnelVisitorMetric = ui.funnelVisitorMetric.value || "impressions";
      render();
    });
  }
}

function renderPipelineStatusBadge() {
  const el = ui.pipelineStatusBadge;
  if (!el) return;
  const base = "pipeline-status-badge";
  el.className = `${base} pipeline-status-unknown`;

  const status = state.pipelineStatus;
  if (!status) {
    el.textContent = "Status: indisponível";
    el.title = "pipeline_status.json não encontrado";
    return;
  }

  const runType = status.run_type || "daily";
  const finished = status.finished_at ? new Date(status.finished_at) : null;
  const now = new Date();
  const hoursSince = finished ? (now.getTime() - finished.getTime()) / 3600000 : null;

  if (status.status === "error") {
    el.className = `${base} pipeline-status-error`;
    el.textContent = `Erro: ${runType}`;
    el.title = `${status.step || "step"} - ${status.error_message || "erro"}`;
    return;
  }

  if (!finished || hoursSince === null || hoursSince > 30) {
    el.className = `${base} pipeline-status-warn`;
    el.textContent = "Atrasado";
    el.title = `Último sucesso: ${status.last_success_at || "n/d"}`;
    return;
  }

  el.className = `${base} pipeline-status-ok`;
  const hh = String(finished.getHours()).padStart(2, "0");
  const mm = String(finished.getMinutes()).padStart(2, "0");
  el.textContent = `Atualizado ${hh}:${mm}`;
  el.title = `Execução ${runType} concluída em ${finished.toLocaleString("pt-BR")}`;
}

function filteredLeadsRowsForSelectors() {
  let rows = [...(state.leadsRaw || [])];
  if (state.startDate) rows = rows.filter((r) => String(r.lead_date || "").slice(0, 10) >= state.startDate);
  if (state.endDate) rows = rows.filter((r) => String(r.lead_date || "").slice(0, 10) <= state.endDate);
  if ((state.selectedAccountIds || []).length) {
    const accSet = new Set(state.selectedAccountIds);
    const campSet = campaignIdsForCurrentAccountWindow();
    rows = rows.filter((r) => {
      const accOk = accSet.has(String(r.ad_account_id || ""));
      const campOk = campSet.has(String(r.campaign_id || "").trim());
      return accOk || campOk;
    });
  }
  return rows;
}

function refreshLeadsCampaignFilter() {
  if (!ui.leadsCampaignFilter) return;
  let rows = filteredLeadsRowsForSelectors();
  if (state.selectedLeadsTag !== "all") {
    rows = rows.filter((r) => sourceTagsForRow(r).includes(state.selectedLeadsTag));
  }
  const map = new Map();
  for (const r of rows) {
    const id = String(r.campaign_id || "").trim();
    if (!id) continue;
    if (!map.has(id)) map.set(id, String(r.campaign_name || id));
  }
  const opts = [...map.entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1]), "pt-BR"));
  ui.leadsCampaignFilter.innerHTML = `<option value="all">Todas as campanhas (leads)</option>${opts
    .map(([id, name]) => `<option value="${escapeHtml(id)}">${escapeHtml(name)}</option>`)
    .join("")}`;
  if (![...map.keys(), "all"].includes(state.selectedLeadsCampaign)) {
    state.selectedLeadsCampaign = "all";
  }
  ui.leadsCampaignFilter.value = state.selectedLeadsCampaign;
}

function refreshLeadsTagFilter() {
  if (!ui.leadsTagFilter) return;
  let rows = filteredLeadsRowsForSelectors();
  if (state.selectedLeadsCampaign !== "all") {
    rows = rows.filter((r) => String(r.campaign_id || "") === state.selectedLeadsCampaign);
  }

  const tags = new Set();
  for (const r of rows) {
    for (const t of sourceTagsForRow(r)) tags.add(t);
  }

  const opts = [...tags]
    .map((k) => ({ key: k, ...tagInfoFromKey(k) }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));

  ui.leadsTagFilter.innerHTML = `<option value="all">Todas as tags</option>${opts
    .map((o) => `<option value="${escapeHtml(o.key)}">${escapeHtml(o.label)}</option>`)
    .join("")}`;

  if (![...tags, "all"].includes(state.selectedLeadsTag)) {
    state.selectedLeadsTag = "all";
  }
  ui.leadsTagFilter.value = state.selectedLeadsTag;
}

function campaignIdsForCurrentAccountWindow() {
  if (!(state.selectedAccountIds || []).length) return new Set();
  const accSet = new Set(state.selectedAccountIds);
  let rows = [...state.campaignsRaw];
  rows = rows.filter((r) => accSet.has(String(r.ad_account_id || "")));
  if (state.startDate) rows = rows.filter((r) => String(r.date_start || "").slice(0, 10) >= state.startDate);
  if (state.endDate) rows = rows.filter((r) => String(r.date_start || "").slice(0, 10) <= state.endDate);
  return new Set(rows.map((r) => String(r.campaign_id || "").trim()).filter(Boolean));
}

function renderAccountFilterOptions(searchTerm) {
  const q = String(searchTerm || "").toLowerCase();
  const options = state.accountOptions?.length ? state.accountOptions : state.accountIds.map((id) => ({
    value: id,
    label: compactAccountName(id),
    ids: [id],
  }));
  const filteredOptions = q
    ? options.filter((opt) => normalizeAccountOptionKey(opt.label).includes(normalizeAccountOptionKey(q)))
    : options;
  const visibleIds = new Set(filteredOptions.flatMap((opt) => opt.ids || []));

  const selectedSet = new Set(state.selectedAccountIds || []);
  const allLabel = selectedSet.size ? `${selectedSet.size} conta(s) selecionada(s)` : "Todas as contas";

  ui.accountFilter.innerHTML = `<option value="${ALL_ACCOUNTS_VALUE}">${allLabel}</option>${filteredOptions
    .map((opt) => {
      const ids = opt.ids || [opt.value];
      const checked = ids.length ? ids.every((id) => selectedSet.has(id)) : false;
      return `<option value="${escapeHtml(opt.value)}">${checked ? "✓ " : ""}${escapeHtml(opt.label)}</option>`;
    })
    .join("")}`;

  if (selectedSet.size) {
    applySelectedAccountIds([...selectedSet].filter((id) => visibleIds.has(id)));
  }
  ui.accountFilter.value = ALL_ACCOUNTS_VALUE;

  if (ui.accountMultiTrigger) {
    if (!state.selectedAccountIds.length) {
      ui.accountMultiTrigger.textContent = "Todas as contas";
    } else if (state.selectedAccountIds.length === 1) {
      ui.accountMultiTrigger.textContent = compactAccountName(state.selectedAccountIds[0]);
    } else {
      ui.accountMultiTrigger.textContent = `${state.selectedAccountIds.length} contas selecionadas`;
    }
  }

  if (ui.accountAllCheckbox) {
    ui.accountAllCheckbox.checked = !state.selectedAccountIds.length;
  }

  if (ui.accountMultiList) {
    ui.accountMultiList.innerHTML = filteredOptions
      .map(
        (opt) => {
          const ids = opt.ids || [opt.value];
          const checked = ids.length ? ids.every((id) => selectedSet.has(id)) : false;
          return `
          <label class="account-multi-row">
            <input type="checkbox" data-account-id="${escapeHtml(opt.value)}" ${checked ? "checked" : ""} />
            <span>${escapeHtml(opt.label)}</span>
          </label>`;
        },
      )
      .join("");

    ui.accountMultiList.querySelectorAll("input[data-account-id]").forEach((el) => {
      el.addEventListener("change", () => {
        const id = el.getAttribute("data-account-id");
        if (!id) return;
        toggleAccountSelectionByValue(id);
        if (ui.accountAllCheckbox) ui.accountAllCheckbox.checked = !state.selectedAccountIds.length;
        applyRangePreset();
        renderAccountFilterOptions("");
        render();
      });
    });
  }
}

function filterAccountRowsBase() {
  let rows = [...state.accountsRaw];
  if ((state.selectedAccountIds || []).length) {
    const accSet = new Set(state.selectedAccountIds);
    rows = rows.filter((r) => accSet.has(r.ad_account_id));
  }
  rows.sort((a, b) => a.date.localeCompare(b.date));
  return rows;
}

function applyRangePreset() {
  const baseRows = filterAccountRowsBase();
  const bounds = dateBounds(baseRows.length ? baseRows : state.accountsRaw, "date");
  if (!bounds.max) return;

  let uiMaxDate = bounds.max;
  if (state.rangeDays === "all") {
    state.startDate = bounds.min;
    state.endDate = bounds.max;
  } else if (state.rangeDays === "this_month") {
    const mb = monthBounds(bounds.max);
    state.startDate = mb.start < bounds.min ? bounds.min : mb.start;
    state.endDate = mb.end;
    uiMaxDate = mb.end;
  } else if (state.rangeDays === "prev_month") {
    const pb = previousMonthBounds(bounds.max);
    state.startDate = pb.start < bounds.min ? bounds.min : pb.start;
    state.endDate = pb.end;
    if (state.endDate > bounds.max) state.endDate = bounds.max;
    uiMaxDate = bounds.max;
  } else if (state.rangeDays !== "custom") {
    state.endDate = bounds.max;
    state.startDate = addDays(bounds.max, -(Number(state.rangeDays) - 1));
    if (state.startDate < bounds.min) state.startDate = bounds.min;
  }

  ui.startDate.value = state.startDate;
  ui.endDate.value = state.endDate;
  if (ui.quickStartDate) ui.quickStartDate.value = state.startDate;
  if (ui.quickEndDate) ui.quickEndDate.value = state.endDate;
  ui.startDate.min = bounds.min;
  ui.startDate.max = uiMaxDate;
  ui.endDate.min = bounds.min;
  ui.endDate.max = uiMaxDate;
  if (ui.quickStartDate) {
    ui.quickStartDate.min = bounds.min;
    ui.quickStartDate.max = uiMaxDate;
  }
  if (ui.quickEndDate) {
    ui.quickEndDate.min = bounds.min;
    ui.quickEndDate.max = uiMaxDate;
  }
}

function filterAccountRows() {
  let rows = filterAccountRowsBase();
  if (state.startDate) rows = rows.filter((r) => r.date >= state.startDate);
  if (state.endDate) rows = rows.filter((r) => r.date <= state.endDate);

  if (state.startDate && state.endDate) {
    const d1 = new Date(`${state.startDate}T00:00:00`).toLocaleDateString("pt-BR");
    const d2 = new Date(`${state.endDate}T00:00:00`).toLocaleDateString("pt-BR");
    ui.windowLabel.textContent = `${d1} - ${d2}`;
  }

  return rows;
}

function filterAccountRowsByRange(startDate, endDate) {
  let rows = filterAccountRowsBase();
  if (startDate) rows = rows.filter((r) => r.date >= startDate);
  if (endDate) rows = rows.filter((r) => r.date <= endDate);
  return rows;
}

function filterCampaignRows(accountRows) {
  const accounts = new Set(accountRows.map((r) => r.ad_account_id));
  const days = new Set(accountRows.map((r) => r.date));
  let rows = state.campaignsRaw.filter((r) => accounts.has(r.ad_account_id) && days.has(r.date_start));
  if (state.selectedCampaign !== "all") {
    rows = rows.filter((r) => r.campaign_id === state.selectedCampaign);
  }
  if (state.selectedAdset !== "all") {
    rows = rows.filter((r) => (r.adset_id || "") === state.selectedAdset);
  }
  return rows;
}

function normalizeAgeBucket(value) {
  const raw = String(value || "").trim();
  if (!raw) return "Unknown";
  if (raw.toLowerCase() === "unknown") return "Unknown";
  return raw;
}

function ageOrderIndex(age) {
  const idx = AGE_ORDER.indexOf(normalizeAgeBucket(age));
  return idx >= 0 ? idx : AGE_ORDER.length + 1;
}

function filterCampaignAgeRows(accountRows) {
  const accounts = new Set(accountRows.map((r) => String(r.ad_account_id || "")));
  const days = new Set(accountRows.map((r) => String(r.date || "").slice(0, 10)));
  return (state.campaignAgeRaw || []).filter((r) => {
    const acc = String(r.ad_account_id || "");
    const day = String(r.date_start || "").slice(0, 10);
    return accounts.has(acc) && days.has(day);
  });
}

function normalizeKeyFragment(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function buildAgeSignature(campaignName, adsetName, adName) {
  return [
    normalizeKeyFragment(campaignName),
    normalizeKeyFragment(adsetName),
    normalizeKeyFragment(adName),
  ].join("__");
}

function buildAgeLookup(cRows) {
  const adIds = new Set(
    (cRows || []).map((r) => String(r.ad_id || r.adid || "").trim()).filter(Boolean),
  );

  const accounts = new Set(
    (cRows || []).map((r) => String(r.ad_account_id || "").trim()).filter(Boolean),
  );
  const days = new Set(
    (cRows || []).map((r) => String(r.date_start || "").slice(0, 10)).filter(Boolean),
  );

  const perAd = new Map();
  const perSignature = new Map();
  const perCampaignAdset = new Map();

  const accumulate = (targetMap, key, row) => {
    if (!key) return;
    if (!targetMap.has(key)) {
      targetMap.set(key, {
        spend: 0,
        leads: 0,
        clicks: 0,
      });
    }
    const item = targetMap.get(key);
    item.spend += num(row.spend);
    item.leads += actionValue(row.actions, LEADS_FORM_ACTION);
    item.clicks += num(row.clicks);
  };

  const pickWinnerAge = (ageMap) =>
    [...ageMap.entries()]
      .map(([age, vals]) => ({ age, ...vals }))
      .sort((a, b) => {
        const leadsDiff = num(b.leads) - num(a.leads);
        if (leadsDiff !== 0) return leadsDiff;
        const spendDiff = num(b.spend) - num(a.spend);
        if (spendDiff !== 0) return spendDiff;
        const clicksDiff = num(b.clicks) - num(a.clicks);
        if (clicksDiff !== 0) return clicksDiff;
        return ageOrderIndex(a.age) - ageOrderIndex(b.age);
      })[0]?.age || "";

  for (const r of state.campaignAgeRaw || []) {
    const adId = String(r.ad_id || "").trim();

    const accountId = String(r.ad_account_id || "").trim();
    if (accounts.size && !accounts.has(accountId)) continue;

    const day = String(r.date_start || "").slice(0, 10);
    if (days.size && !days.has(day)) continue;

    const age = normalizeAgeBucket(r.age);
    if (adId && adIds.has(adId)) {
      if (!perAd.has(adId)) perAd.set(adId, new Map());
      const ageMapByAd = perAd.get(adId);
      if (!ageMapByAd.has(age)) ageMapByAd.set(age, { spend: 0, leads: 0, clicks: 0 });
      accumulate(ageMapByAd, age, r);
    }

    const signature = buildAgeSignature(r.campaign_name, r.adset_name, r.ad_name);
    if (signature !== "__") {
      if (!perSignature.has(signature)) perSignature.set(signature, new Map());
      const ageMapBySignature = perSignature.get(signature);
      if (!ageMapBySignature.has(age)) ageMapBySignature.set(age, { spend: 0, leads: 0, clicks: 0 });
      accumulate(ageMapBySignature, age, r);
    }

    const campaignAdsetSignature = buildAgeSignature(r.campaign_name, r.adset_name, "");
    if (campaignAdsetSignature !== "__") {
      if (!perCampaignAdset.has(campaignAdsetSignature)) perCampaignAdset.set(campaignAdsetSignature, new Map());
      const ageMapByCampaignAdset = perCampaignAdset.get(campaignAdsetSignature);
      if (!ageMapByCampaignAdset.has(age)) ageMapByCampaignAdset.set(age, { spend: 0, leads: 0, clicks: 0 });
      accumulate(ageMapByCampaignAdset, age, r);
    }
  }

  const byAdId = new Map();
  for (const [adId, ageMap] of perAd.entries()) {
    const winnerAge = pickWinnerAge(ageMap);
    if (winnerAge) byAdId.set(adId, winnerAge);
  }

  const bySignature = new Map();
  for (const [signature, ageMap] of perSignature.entries()) {
    const winnerAge = pickWinnerAge(ageMap);
    if (winnerAge) bySignature.set(signature, winnerAge);
  }

  const byCampaignAdset = new Map();
  for (const [signature, ageMap] of perCampaignAdset.entries()) {
    const winnerAge = pickWinnerAge(ageMap);
    if (winnerAge) byCampaignAdset.set(signature, winnerAge);
  }

  return { byAdId, bySignature, byCampaignAdset };
}

function resolveAdTopAge(row, ageLookup) {
  if (!ageLookup) return "-";
  const adId = String(row?.ad_id || "").trim();
  if (adId) {
    const byId = ageLookup.byAdId?.get(adId);
    if (byId) return byId;
  }

  const signature = buildAgeSignature(row?.campaign_name, row?.adset_name, row?.ad_name);
  if (signature !== "__") {
    const bySignature = ageLookup.bySignature?.get(signature);
    if (bySignature) return bySignature;
  }

  const campaignAdsetSignature = buildAgeSignature(row?.campaign_name, row?.adset_name, "");
  if (campaignAdsetSignature !== "__") {
    const byCampaignAdset = ageLookup.byCampaignAdset?.get(campaignAdsetSignature);
    if (byCampaignAdset) return byCampaignAdset;
  }

  return "-";
}

function buildAgePerformanceRows(ageRows) {
  const map = new Map();
  for (const r of ageRows) {
    const age = normalizeAgeBucket(r.age);
    if (!map.has(age)) {
      map.set(age, {
        age,
        spend: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        leads: 0,
        campaigns: new Set(),
        accounts: new Set(),
      });
    }
    const item = map.get(age);
    item.spend += num(r.spend);
    item.impressions += num(r.impressions);
    item.reach += num(r.reach);
    item.clicks += num(r.clicks);
    item.leads += actionValue(r.actions, LEADS_FORM_ACTION);
    if (r.campaign_id) item.campaigns.add(String(r.campaign_id));
    if (r.ad_account_id) item.accounts.add(String(r.ad_account_id));
  }

  const rows = [...map.values()].map((r) => ({
    age: r.age,
    spend: r.spend,
    impressions: r.impressions,
    reach: r.reach,
    clicks: r.clicks,
    leads: r.leads,
    campaigns: r.campaigns.size,
    accounts: r.accounts.size,
    frequency: safeDiv(r.impressions, r.reach),
    cpm: safeDiv(r.spend * 1000, r.impressions),
    cpc: safeDiv(r.spend, r.clicks),
    ctr: safeDiv(r.clicks, r.impressions),
  }));

  const totalSpend = rows.reduce((acc, r) => acc + r.spend, 0);
  rows.forEach((r) => {
    r.spendShare = safeDiv(r.spend, totalSpend);
  });

  return rows.sort((a, b) => {
    const orderDiff = ageOrderIndex(a.age) - ageOrderIndex(b.age);
    if (orderDiff !== 0) return orderDiff;
    return b.spend - a.spend;
  });
}

function buildAgeCreativeRows(ageRows, selectedAgeBucket = "all") {
  const filteredAgeRows =
    selectedAgeBucket === "all" ? ageRows : ageRows.filter((r) => normalizeAgeBucket(r.age) === selectedAgeBucket);

  const map = new Map();
  for (const r of filteredAgeRows) {
    const adId = String(r.ad_id || "").trim();
    const adsetId = String(r.adset_id || "").trim();
    const campaignId = String(r.campaign_id || "").trim();
    const key = adId || `${campaignId}__${adsetId || "sem_adset"}__${normalizeAgeBucket(r.age)}`;
    if (!map.has(key)) {
      map.set(key, {
        ad_id: adId,
        ad_name: String(r.ad_name || "").trim() || "(sem nome)",
        campaign_name: String(r.campaign_name || "").trim() || "-",
        adset_name: String(r.adset_name || "").trim() || "-",
        image_url: adId ? state.adImageByAdId.get(adId) || "" : "",
        spend: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        leads: 0,
        results: 0,
      });
    }
    const item = map.get(key);
    item.spend += num(r.spend);
    item.impressions += num(r.impressions);
    item.reach += num(r.reach);
    item.clicks += num(r.clicks);
    item.leads += actionValue(r.actions, LEADS_FORM_ACTION);
    item.results += messagingValue(r.actions);
  }

  return [...map.values()]
    .map((r) => ({
      ...r,
      cpl: safeDiv(r.spend, r.leads),
      cpc: safeDiv(r.spend, r.clicks),
      ctr: safeDiv(r.clicks, r.impressions),
    }))
    .sort((a, b) => b.leads - a.leads || b.clicks - a.clicks || b.spend - a.spend);
}

function sortAgeCreativeRows(rows) {
  const by = state.ageCreativeSortBy || "leads";
  const dir = state.ageCreativeSortDir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const numericKeys = new Set(["leads", "clicks", "spend", "cpl", "ctr"]);
    if (numericKeys.has(by)) {
      const va = Number.isFinite(Number(a[by])) ? Number(a[by]) : 0;
      const vb = Number.isFinite(Number(b[by])) ? Number(b[by]) : 0;
      if (va !== vb) return (va - vb) * dir;
      return (num(a.leads) - num(b.leads)) * -1;
    }
    const sa = String(a[by] || "").toLowerCase();
    const sb = String(b[by] || "").toLowerCase();
    const cmp = sa.localeCompare(sb, "pt-BR");
    if (cmp !== 0) return cmp * dir;
    return (num(b.leads) - num(a.leads));
  });
}

function previousPeriodRange(startDate, endDate) {
  if (!startDate || !endDate) return { start: "", end: "" };
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  const diffDays = Math.round((end - start) / 86400000) + 1;
  const prevEnd = new Date(start);
  prevEnd.setDate(prevEnd.getDate() - 1);
  const prevStart = new Date(prevEnd);
  prevStart.setDate(prevStart.getDate() - (diffDays - 1));
  return {
    start: prevStart.toISOString().slice(0, 10),
    end: prevEnd.toISOString().slice(0, 10),
  };
}

function pctDelta(current, previous) {
  if (!previous) return null;
  return safeDiv(current - previous, previous);
}

function fmtDelta(value) {
  if (value === null || !Number.isFinite(value)) return "Sem base";
  if (Math.abs(value) < 0.0005) return "Sem variação vs período anterior";
  const pct = Math.abs(value * 100).toFixed(1).replace(".", ",");
  const arrow = value >= 0 ? "↑" : "↓";
  return `${arrow} ${pct}% vs período anterior`;
}

function aggregate(cRows, aRows) {
  const spend = cRows.reduce((acc, r) => acc + num(r.spend), 0);
  const impressions = cRows.reduce((acc, r) => acc + num(r.impressions), 0);
  const reach = cRows.reduce((acc, r) => acc + num(r.reach), 0);
  const leads = cRows.reduce((acc, r) => acc + actionValue(r.actions, LEADS_FORM_ACTION), 0);
  const convs = cRows.reduce((acc, r) => acc + messagingValue(r.actions), 0);
  const clicks = cRows.reduce((acc, r) => acc + clickValue(r), 0);

  return {
    gastos: spend,
    leads,
    conversas: convs,
    resultados: totalResultados(leads, convs),
    thruplays: cRows.reduce((acc, r) => acc + thruplaysValue(r.actions), 0),
    impressions,
    reach,
    clicks,
    cpl: custoPorResultado(spend, leads, convs),
    custoConversa: safeDiv(spend, convs),
    ctr: safeDiv(clicks, impressions),
    taxaLead: safeDiv(leads, clicks),
    taxaConversa: safeDiv(convs, clicks),
    contasAtivas: new Set(aRows.map((r) => r.ad_account_id)).size,
  };
}

function renderKpis(current, previous) {
  const deltas = {
    gastos: pctDelta(current.gastos, previous?.gastos ?? 0),
    leads: pctDelta(current.leads, previous?.leads ?? 0),
    conversas: pctDelta(current.conversas, previous?.conversas ?? 0),
    cpl: pctDelta(current.cpl, previous?.cpl ?? 0),
  };

  const items = [
    { label: "Investimento", value: fmt.money(current.gastos), delta: deltas.gastos },
    { label: "Leads (Form)", value: fmt.int(current.leads), delta: deltas.leads },
    { label: "Conversas", value: fmt.int(current.conversas), delta: deltas.conversas },
    { label: "Custo por Resultado", value: fmt.money(current.cpl), delta: deltas.cpl },
    { label: "Contas Ativas", value: fmt.int(current.contasAtivas), delta: null }
  ];

  ui.kpiGrid.innerHTML = items
    .map(
      (k, i) => `
      <article class="kpi-card" style="animation-delay:${i * 60}ms">
        <h3>${k.label}</h3>
        <p>${k.value}</p>
        <span class="kpi-delta ${k.delta === null ? "neutral" : k.delta >= 0 ? "up" : "down"}">${fmtDelta(k.delta)}</span>
      </article>
      `,
    )
    .join("");
}

function drawSingleSeries(canvas, values, color, mode = "line") {
  const ctx = canvas.getContext("2d");
  canvas.width = canvas.clientWidth * devicePixelRatio;
  canvas.height = canvas.clientHeight * devicePixelRatio;
  ctx.scale(devicePixelRatio, devicePixelRatio);

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const pad = 28;
  ctx.clearRect(0, 0, width, height);

  ctx.strokeStyle = "#e8eef8";
  for (let i = 0; i < 5; i += 1) {
    const y = pad + ((height - pad * 2) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(width - pad, y);
    ctx.stroke();
  }

  if (!values.length) return;
  const max = Math.max(...values, 1);

  if (mode === "bar") {
    const bw = (width - pad * 2) / values.length * 0.65;
    values.forEach((v, i) => {
      const x = pad + (width - pad * 2) * (i / values.length) + bw * 0.2;
      const h = (v / max) * (height - pad * 2);
      const y = height - pad - h;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, bw, h);
    });
    return;
  }

  ctx.beginPath();
  values.forEach((v, i) => {
    const x = pad + ((width - pad * 2) * i) / Math.max(values.length - 1, 1);
    const y = height - pad - (v / max) * (height - pad * 2);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.stroke();

  ctx.lineTo(width - pad, height - pad);
  ctx.lineTo(pad, height - pad);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, color + "55");
  grad.addColorStop(1, color + "08");
  ctx.fillStyle = grad;
  ctx.fill();
}

function buildDailySeries(cRows) {
  const byDay = new Map();
  for (const r of cRows) {
    const key = String(r.date_start).slice(0, 10);
    if (!byDay.has(key)) byDay.set(key, { spend: 0, leads: 0, convs: 0 });
    const item = byDay.get(key);
    item.spend += num(r.spend);
    item.leads += actionValue(r.actions, LEADS_FORM_ACTION);
    item.convs += messagingValue(r.actions);
  }

  const out = [];
  if (!state.startDate || !state.endDate) return out;
  const start = new Date(`${state.startDate}T00:00:00`);
  const end = new Date(`${state.endDate}T00:00:00`);
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    const v = byDay.get(key) || { spend: 0, leads: 0, convs: 0 };
    out.push({ date: key, ...v });
  }
  return out;
}

function drawDailyCombo(canvas, series) {
  const ctx = canvas.getContext("2d");
  canvas.width = canvas.clientWidth * devicePixelRatio;
  canvas.height = canvas.clientHeight * devicePixelRatio;
  ctx.scale(devicePixelRatio, devicePixelRatio);

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const darkMode = document.body.getAttribute("data-theme") === "dark";
  const mobile = width < 700;
  const padL = mobile ? 28 : 44;
  const padR = mobile ? 20 : 42;
  const padT = 20;
  const padB = 28;
  ctx.clearRect(0, 0, width, height);

  if (!series.length) return;
  const spends = series.map((s) => s.spend);
  const leads = series.map((s) => s.leads);
  const convs = series.map((s) => s.convs);

  const maxSpend = Math.max(...spends, 1);
  const maxRes = Math.max(...leads, ...convs, 1);
  const n = series.length;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const step = plotW / Math.max(n, 1);

  ctx.strokeStyle = "#dbe6f5";
  for (let i = 0; i < 5; i += 1) {
    const y = padT + (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(width - padR, y);
    ctx.stroke();
  }

  const groupW = Math.max(mobile ? 10 : 18, Math.min(step * 0.72, mobile ? 26 : 46));
  const gap = mobile ? 2 : groupW * 0.12;
  const singleW = (groupW - gap * 2) / 3;

  function drawValueTag(x, y, text, textColor, bgColor) {
    ctx.font = "10px Manrope";
    const padX = 5;
    const boxH = 16;
    const textW = ctx.measureText(text).width;
    const boxW = textW + padX * 2;
    const boxX = x - boxW / 2;
    const boxY = y - boxH + 2;

    ctx.beginPath();
    const r = 6;
    ctx.moveTo(boxX + r, boxY);
    ctx.lineTo(boxX + boxW - r, boxY);
    ctx.quadraticCurveTo(boxX + boxW, boxY, boxX + boxW, boxY + r);
    ctx.lineTo(boxX + boxW, boxY + boxH - r);
    ctx.quadraticCurveTo(boxX + boxW, boxY + boxH, boxX + boxW - r, boxY + boxH);
    ctx.lineTo(boxX + r, boxY + boxH);
    ctx.quadraticCurveTo(boxX, boxY + boxH, boxX, boxY + boxH - r);
    ctx.lineTo(boxX, boxY + r);
    ctx.quadraticCurveTo(boxX, boxY, boxX + r, boxY);
    ctx.closePath();
    ctx.fillStyle = bgColor;
    ctx.fill();

    ctx.fillStyle = textColor;
    ctx.textAlign = "center";
    ctx.fillText(text, x, boxY + 11);
    ctx.textAlign = "left";
  }

  for (let i = 0; i < n; i += 1) {
    const gx = padL + i * step + (step - groupW) / 2;
    const sH = (spends[i] / maxSpend) * plotH;
    const lH = (leads[i] / maxRes) * plotH;
    const cH = (convs[i] / maxRes) * plotH;

    ctx.fillStyle = "rgba(109,94,252,.78)";
    ctx.fillRect(gx, padT + plotH - sH, singleW, sH);
    ctx.fillStyle = "rgba(59,130,246,.88)";
    ctx.fillRect(gx + singleW + gap, padT + plotH - lH, singleW, lH);
    ctx.fillStyle = "rgba(34,197,94,.88)";
    ctx.fillRect(gx + (singleW + gap) * 2, padT + plotH - cH, singleW, cH);

    if (spends[i] > 0) {
      const label = fmt.money(spends[i]);
      const labelX = gx + singleW / 2;
      const labelY = Math.max(padT + 10, padT + plotH - sH - 6);
      if (darkMode) drawValueTag(labelX, labelY, label, "#f5f3ff", "rgba(109,94,252,.42)");
      else drawValueTag(labelX, labelY, label, "#4338ca", "rgba(109,94,252,.18)");
    }

    if (leads[i] > 0) {
      const label = fmt.int(leads[i]);
      const labelX = gx + singleW + gap + singleW / 2;
      const labelY = Math.max(padT + 10, padT + plotH - lH - 6);
      if (darkMode) drawValueTag(labelX, labelY, label, "#eff6ff", "rgba(59,130,246,.42)");
      else drawValueTag(labelX, labelY, label, "#1d4ed8", "rgba(59,130,246,.18)");
    }

    if (convs[i] > 0) {
      const label = fmt.int(convs[i]);
      const labelX = gx + (singleW + gap) * 2 + singleW / 2;
      const labelY = Math.max(padT + 10, padT + plotH - cH - 6);
      if (darkMode) drawValueTag(labelX, labelY, label, "#f0fdf4", "rgba(34,197,94,.4)");
      else drawValueTag(labelX, labelY, label, "#15803d", "rgba(34,197,94,.18)");
    }
  }

  ctx.fillStyle = "#6c7f9c";
  ctx.font = "10px Manrope";
  const ticks = Math.min(mobile ? 4 : 6, n);
  for (let i = 0; i < ticks; i += 1) {
    const idx = Math.round((i * (n - 1)) / Math.max(ticks - 1, 1));
    const d = series[idx].date;
    const label = `${d.slice(8, 10)}/${d.slice(5, 7)}`;
    const x = padL + idx * step + step / 2;
    ctx.fillText(label, x - 12, height - 8);
  }

  ctx.fillStyle = "#6c7f9c";
  ctx.font = "11px Manrope";
  ctx.fillText("Investimento", 6, padT + 10);
  ctx.fillText("Resultados", width - padR + 2, padT + 10);
}

function renderDailyCombo(cRows) {
  const series = buildDailySeries(cRows);
  const investedTotal = series.reduce((acc, row) => acc + num(row.spend), 0);
  if (ui.investmentTotalText) {
    ui.investmentTotalText.textContent = `Investimento total: ${fmt.money(investedTotal)}`;
  }
  if (!series.length) {
    ui.dailyComboEmpty.classList.remove("hidden");
    const ctx = ui.dailyComboChart.getContext("2d");
    ctx.clearRect(0, 0, ui.dailyComboChart.width, ui.dailyComboChart.height);
    return;
  }
  ui.dailyComboEmpty.classList.add("hidden");
  drawDailyCombo(ui.dailyComboChart, series);
}

function percentile(sortedValues, p) {
  if (!sortedValues.length) return 0;
  const idx = (sortedValues.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sortedValues[lo];
  const frac = idx - lo;
  return sortedValues[lo] + (sortedValues[hi] - sortedValues[lo]) * frac;
}

function campaignCplReference(rows) {
  const cpls = rows
    .filter((row) => row.gastos > 0 && row.resultados > 0 && row.cpl > 0)
    .map((row) => row.cpl)
    .sort((a, b) => a - b);
  return percentile(cpls, 0.5);
}

function buildCampaignPerformanceRows(cRows) {
  const map = new Map();
  for (const r of cRows) {
    const id = r.campaign_id || "sem_id";
    if (!map.has(id)) {
      map.set(id, {
        campaign_id: id,
        campaign_name: r.campaign_name || id,
        gastos: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        leads_form: 0,
        conversas_iniciadas: 0,
      });
    }
    const item = map.get(id);
    item.gastos += num(r.spend);
    item.impressions += num(r.impressions);
    item.reach += num(r.reach);
    item.clicks += clickValue(r);
    item.leads_form += actionValue(r.actions, LEADS_FORM_ACTION);
    item.conversas_iniciadas += messagingValue(r.actions);
  }

  const totalSpend = [...map.values()].reduce((acc, r) => acc + num(r.gastos), 0);

  const rows = [...map.values()].map((r) => ({
    ...r,
    investmentShare: safeDiv(r.gastos, totalSpend),
    frequency: safeDiv(r.impressions, r.reach),
    resultados: totalResultados(r.leads_form, r.conversas_iniciadas),
    cpl: custoPorResultado(r.gastos, r.leads_form, r.conversas_iniciadas),
  }));

  rows.sort((a, b) => b.gastos - a.gastos);
  return rows;
}

function isAwarenessCampaign(row) {
  return /reconhecimento|awareness|alcance|marca|branding/i.test(String(row?.campaign_name || ""));
}

function cplBadgeMeta(row) {
  if ((!row.leads_form && !row.conversas_iniciadas) || row.cpl <= 0) {
    return { label: "Sem resultado", className: "cpl-mid" };
  }
  if (row.cpl <= 15) return { label: "Baixo", className: "cpl-low" };
  if (row.cpl <= 30) return { label: "Médio", className: "cpl-mid" };
  return { label: "Alto", className: "cpl-high" };
}

function csvEscape(value) {
  const txt = String(value ?? "");
  return `"${txt.replace(/"/g, '""')}"`;
}

function downloadCsvFile(filename, header, rows) {
  const lines = [header.join(";")];
  for (const row of rows) {
    lines.push(row.map((cell) => csvEscape(cell)).join(";"));
  }
  const blob = new Blob([`\ufeff${lines.join("\n")}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function buildAdsetPerformanceRows(cRows) {
  const map = new Map();
  for (const r of cRows) {
    const id = r.adset_id || "sem_id";
    if (!map.has(id)) {
      map.set(id, {
        adset_id: id,
        adset_name: r.adset_name || id,
        gastos: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        leads_form: 0,
        conversas_iniciadas: 0,
      });
    }
    const item = map.get(id);
    item.gastos += num(r.spend);
    item.impressions += num(r.impressions);
    item.reach += num(r.reach);
    item.clicks += clickValue(r);
    item.leads_form += actionValue(r.actions, LEADS_FORM_ACTION);
    item.conversas_iniciadas += messagingValue(r.actions);
  }

  const totalSpend = [...map.values()].reduce((acc, r) => acc + num(r.gastos), 0);

  return [...map.values()]
    .map((r) => ({
      ...r,
      investmentShare: safeDiv(r.gastos, totalSpend),
      frequency: safeDiv(r.impressions, r.reach),
      resultados: totalResultados(r.leads_form, r.conversas_iniciadas),
      cpl: custoPorResultado(r.gastos, r.leads_form, r.conversas_iniciadas),
    }))
    .sort((a, b) => b.gastos - a.gastos);
}

function exportMacroCampaignCsv(cRows) {
  const rows = buildCampaignPerformanceRows(cRows).map((r) => ({
    ...r,
    resultados: r.leads_form + r.conversas_iniciadas,
  }));
  const header = ["Campanha", "Investimento", "Leads (Form)", "Conversas", "Resultados", "Custo por Resultado"];
  const data = rows.map((r) => [
    r.campaign_name,
    r.gastos.toFixed(2),
    Math.round(r.leads_form),
    Math.round(r.conversas_iniciadas),
    Math.round(r.resultados),
    r.cpl > 0 ? r.cpl.toFixed(2) : "",
  ]);
  downloadCsvFile(`macro_campanhas_${state.startDate}_${state.endDate}.csv`, header, data);
}

function exportMacroAdsetCsv(cRows) {
  const rows = buildAdsetPerformanceRows(cRows);
  const header = ["Conjunto", "Investimento", "Leads (Form)", "Conversas", "Resultados", "Custo por Resultado"];
  const data = rows.map((r) => [
    r.adset_name,
    r.gastos.toFixed(2),
    Math.round(r.leads_form),
    Math.round(r.conversas_iniciadas),
    Math.round(r.resultados),
    r.cpl > 0 ? r.cpl.toFixed(2) : "",
  ]);
  downloadCsvFile(`macro_conjuntos_${state.startDate}_${state.endDate}.csv`, header, data);
}

function exportMacroAllCsv(cRows) {
  const ageLookup = buildAgeLookup(cRows);
  const campRows = buildCampaignPerformanceRows(cRows).map((r) => ({
    nivel: "Campanha",
    nome: r.campaign_name,
    ...r,
    resultados: r.leads_form + r.conversas_iniciadas,
  }));
  const adsetRows = buildAdsetPerformanceRows(cRows).map((r) => ({
    nivel: "Conjunto",
    nome: r.adset_name,
    ...r,
  }));
  const adRows = buildAdPerformanceRows(cRows).map((r) => ({
    nivel: "Anuncio",
    nome: r.ad_name,
    faixa_etaria: resolveAdTopAge(r, ageLookup),
    ...r,
    resultados: r.leads_form + r.conversas_iniciadas,
  }));

  const all = [...campRows, ...adsetRows, ...adRows];
  const header = [
    "Nível",
    "Nome",
    "Campanha",
    "Faixa Etária",
    "Investimento",
    "Leads (Form)",
    "Conversas",
    "Resultados",
    "Custo por Resultado",
  ];
  const data = all.map((r) => [
    r.nivel,
    r.nome,
    r.campaign_name || "",
    r.faixa_etaria || "",
    num(r.gastos).toFixed(2),
    Math.round(num(r.leads_form)),
    Math.round(num(r.conversas_iniciadas)),
    Math.round(num(r.resultados)),
    num(r.cpl) > 0 ? num(r.cpl).toFixed(2) : "",
  ]);
  downloadCsvFile(`macro_completo_${state.startDate}_${state.endDate}.csv`, header, data);
}

function exportCampaignTableCsv(rows) {
  const header = ["Campanha", "Gastos", "Leads (Form)", "Conversas", "Custo por Resultado"];
  const lines = [header.join(";")];
  for (const r of rows) {
    lines.push(
      [
        `"${String(r.campaign_name || "").replace(/"/g, '""')}"`,
        r.gastos.toFixed(2),
        String(Math.round(r.leads_form)),
        String(Math.round(r.conversas_iniciadas)),
        r.cpl > 0 ? r.cpl.toFixed(2) : "",
      ].join(";"),
    );
  }

  const blob = new Blob([`\ufeff${lines.join("\n")}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `campanhas_performance_${state.startDate}_${state.endDate}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportMacroTablePng(rows) {
  if (!rows?.length) return;
  const headers = ["Anúncio", "Campanha", "Conjunto", "Gastos", "Leads (Form)", "Conversas", "Custo por Resultado"];
  const maxRows = 50;
  const exportRows = rows.slice(0, maxRows);
  const rowH = 30;
  const pad = 16;
  const widths = [320, 280, 200, 150, 125, 120, 170];
  const canvasW = widths.reduce((a, b) => a + b, 0) + pad * 2;
  const canvasH = pad * 2 + rowH * (exportRows.length + 2);
  const canvas = document.createElement("canvas");
  canvas.width = canvasW * devicePixelRatio;
  canvas.height = canvasH * devicePixelRatio;
  canvas.style.width = `${canvasW}px`;
  canvas.style.height = `${canvasH}px`;
  const ctx = canvas.getContext("2d");
  ctx.scale(devicePixelRatio, devicePixelRatio);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 14px Inter, Arial";
  ctx.fillText("Macro - Anúncios", pad, pad + 2);
  ctx.font = "12px Inter, Arial";
  ctx.fillStyle = "#64748b";
  ctx.fillText(`Período: ${state.startDate} até ${state.endDate}`, pad, pad + 18);

  let y = pad + 32;
  ctx.fillStyle = "#eef2ff";
  ctx.fillRect(pad, y, canvasW - pad * 2, rowH);
  ctx.fillStyle = "#334155";
  ctx.font = "700 12px Inter, Arial";
  let x = pad + 8;
  headers.forEach((h, i) => {
    ctx.fillText(h, x, y + 20);
    x += widths[i];
  });

  y += rowH;
  ctx.font = "12px Inter, Arial";
  exportRows.forEach((r, idx) => {
    if (idx % 2 === 1) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(pad, y, canvasW - pad * 2, rowH);
    }
    ctx.fillStyle = "#0f172a";
    const ad = String(r.ad_name || "").slice(0, 68);
    const campaign = String(r.campaign_name || "-").slice(0, 58);
    const adset = String(r.adset_name || "-").slice(0, 44);
    const cells = [
      ad,
      campaign,
      adset,
      fmt.money(r.gastos),
      fmt.int(r.leads_form),
      fmt.int(r.conversas_iniciadas),
      r.cpl > 0 ? fmt.money(r.cpl) : "-",
    ];
    let cx = pad + 8;
    cells.forEach((c, i) => {
      ctx.fillText(String(c), cx, y + 20);
      cx += widths[i];
    });
    y += rowH;
  });

  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = `macro_anuncios_${state.startDate}_${state.endDate}.png`;
  a.click();
}

function exportMacroTablePdf(rows) {
  if (!rows?.length) return;
  const cRows = filterCampaignRows(filterAccountRows());
  const ageLookup = buildAgeLookup(cRows);
  const maxRows = 120;
  const exportRows = rows.slice(0, maxRows);
  const htmlRows = exportRows
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.ad_name)}</td>
        <td>${escapeHtml(r.campaign_name || "-")}</td>
        <td>${escapeHtml(r.adset_name || "-")}</td>
        <td>${escapeHtml(resolveAdTopAge(r, ageLookup))}</td>
        <td style="text-align:right">${fmt.money(r.gastos)}</td>
        <td style="text-align:right">${fmt.int(r.leads_form)}</td>
        <td style="text-align:right">${fmt.int(r.conversas_iniciadas)}</td>
        <td style="text-align:right">${r.cpl > 0 ? fmt.money(r.cpl) : "-"}</td>
      </tr>`,
    )
    .join("");

  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`
    <html>
      <head>
        <title>Macro - Anúncios</title>
        <style>
          body { font-family: Manrope, system-ui, sans-serif; margin: 18px; }
          h3 { margin: 0 0 8px; }
          table { border-collapse: collapse; width: 100%; font-size: 12px; }
          th, td { border: 1px solid #dbe4f0; padding: 6px 8px; }
          th { background: #f1f5f9; text-align: left; }
        </style>
      </head>
      <body>
        <h3>Macro - Anúncios</h3>
        <p>Período: ${state.startDate} até ${state.endDate}</p>
        <table>
          <thead>
            <tr>
              <th>Anúncio</th>
              <th>Campanha</th>
              <th>Conjunto</th>
              <th>Faixa Etária</th>
              <th>Gastos</th>
              <th>Leads (Form)</th>
              <th>Conversas</th>
              <th>Custo por Resultado</th>
            </tr>
          </thead>
          <tbody>${htmlRows}</tbody>
        </table>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}

function exportMacroManagerReportPdf(accountRows, cRows) {
  const totals = aggregate(cRows, accountRows);
  const ageLookup = buildAgeLookup(cRows);
  const byLeadsDesc = (a, b) => {
    const diff = num(b.leads_form) - num(a.leads_form);
    if (diff !== 0) return diff;
    return num(b.gastos) - num(a.gastos);
  };
  const campRows = buildCampaignPerformanceRows(cRows).sort(byLeadsDesc).slice(0, 20);
  const adsetRows = buildAdsetPerformanceRows(cRows).sort(byLeadsDesc).slice(0, 20);
  const adRows = buildAdPerformanceRows(cRows).sort(byLeadsDesc).slice(0, 20);

  const accountLabel =
    !(state.selectedAccountIds || []).length
      ? "Todas as contas"
      : state.selectedAccountIds.length === 1
        ? compactAccountName(state.selectedAccountIds[0])
        : `${state.selectedAccountIds.length} contas selecionadas`;
  const periodLabel = `${formatDateBr(state.startDate)} até ${formatDateBr(state.endDate)}`;
  const generatedAt = new Date().toLocaleString("pt-BR");

  const tableRowsHtml = (rows, type) =>
    rows
      .map((r) => {
        const name =
          type === "campanha" ? r.campaign_name : type === "conjunto" ? r.adset_name : r.ad_name;
        const campaignName = type === "anuncio" ? String(r.campaign_name || "-") : "";
        const adsetName = type === "anuncio" ? String(r.adset_name || "-") : "";
        const ageBucket = type === "anuncio" ? resolveAdTopAge(r, ageLookup) : "";
        const imageUrl = type === "anuncio" ? toAbsoluteMediaUrl(r.image_url || r.thumbnail_url || r.ad_image_url || "") : "";
        const leads = num(r.leads_form);
        const convs = num(r.conversas_iniciadas);
        const resultados = leads + convs;
        const cpr = num(r.cpl) > 0 ? fmt.money(num(r.cpl)) : "-";
        const frequency = num(r.frequency) > 0 ? num(r.frequency).toFixed(2).replace(".", ",") : "-";
        const extraCell =
          type === "anuncio"
            ? `
              <td>${escapeHtml(campaignName)}</td>
              <td>${escapeHtml(adsetName)}</td>
              <td>${escapeHtml(ageBucket)}</td>
              <td>${
                imageUrl
                  ? `<img src="${escapeHtml(imageUrl)}" alt="Criativo" class="report-thumb" loading="lazy" />`
                  : "-"
              }</td>
            `
            : "";
        return `
          <tr>
            <td>${escapeHtml(name || "-")}</td>
            ${extraCell}
            <td class="num">${fmt.money(num(r.gastos))}</td>
            <td class="num">${fmt.pct(num(r.investmentShare))}</td>
            <td class="num">${fmt.int(num(r.impressions))}</td>
            <td class="num">${fmt.int(num(r.reach))}</td>
            <td class="num">${fmt.int(num(r.clicks))}</td>
            <td class="num">${frequency}</td>
            <td class="num">${fmt.int(leads)}</td>
            <td class="num">${fmt.int(convs)}</td>
            <td class="num">${fmt.int(resultados)}</td>
            <td class="num">${cpr}</td>
          </tr>
        `;
      })
      .join("");

  const html = `
    <html>
      <head>
        <title>Relatório Gerencial - Macro</title>
        <style>
          @page { size: A4 landscape; margin: 12mm; }
          body { font-family: Manrope, system-ui, sans-serif; color: #0f172a; margin: 0; }
          .head { margin-bottom: 12px; }
          .title { font-size: 22px; font-weight: 800; margin: 0 0 6px; }
          .sub { font-size: 12px; color: #475569; margin: 0; }
          .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 12px 0 14px; }
          .kpi { border: 1px solid #dbe4f0; border-radius: 10px; padding: 8px 10px; background: #f8fbff; }
          .kpi .label { font-size: 11px; color: #64748b; margin-bottom: 4px; }
          .kpi .value { font-size: 20px; font-weight: 800; }
          h3 { font-size: 14px; margin: 14px 0 6px; }
          table { width: 100%; border-collapse: collapse; font-size: 9px; table-layout: fixed; }
          th, td { border: 1px solid #dbe4f0; padding: 4px 4px; }
          th { background: #eef4ff; text-align: left; }
          td { vertical-align: top; word-wrap: break-word; }
          td.num, th.num { text-align: right; white-space: nowrap; }
          .sep { height: 8px; }
          .report-thumb {
            width: 44px;
            height: 44px;
            object-fit: cover;
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            display: inline-block;
            background: #fff;
          }
        </style>
      </head>
      <body>
        <div class="head">
          <p class="title">Relatório Gerencial - Macro</p>
          <p class="sub"><strong>Conta:</strong> ${escapeHtml(accountLabel)} | <strong>Período:</strong> ${escapeHtml(periodLabel)} | <strong>Gerado em:</strong> ${escapeHtml(generatedAt)}</p>
        </div>

        <section class="kpis">
          <div class="kpi"><div class="label">Investimento</div><div class="value">${fmt.money(totals.gastos)}</div></div>
          <div class="kpi"><div class="label">Impressões</div><div class="value">${fmt.int(totals.impressions)}</div></div>
          <div class="kpi"><div class="label">Alcance</div><div class="value">${fmt.int(totals.reach)}</div></div>
          <div class="kpi"><div class="label">Cliques</div><div class="value">${fmt.int(totals.clicks)}</div></div>
          <div class="kpi"><div class="label">Frequência</div><div class="value">${totals.reach ? safeDiv(totals.impressions, totals.reach).toFixed(2).replace(".", ",") : "-"}</div></div>
          <div class="kpi"><div class="label">Leads (Form)</div><div class="value">${fmt.int(totals.leads)}</div></div>
          <div class="kpi"><div class="label">Conversas</div><div class="value">${fmt.int(totals.conversas)}</div></div>
          <div class="kpi"><div class="label">Custo por Resultado</div><div class="value">${fmt.money(totals.cpl)}</div></div>
        </section>

        <h3>Resultado por Campanhas (Top 20)</h3>
        <table>
          <thead>
            <tr>
              <th style="width:24%">Campanha</th>
              <th class="num" style="width:10%">Invest.</th>
              <th class="num" style="width:7%">% Inv.</th>
              <th class="num" style="width:10%">Impressões</th>
              <th class="num" style="width:9%">Alcance</th>
              <th class="num" style="width:8%">Cliques</th>
              <th class="num" style="width:6%">Freq.</th>
              <th class="num" style="width:7%">Leads</th>
              <th class="num" style="width:7%">Conversas</th>
              <th class="num" style="width:7%">Result.</th>
              <th class="num" style="width:9%">Custo/Result.</th>
            </tr>
          </thead>
          <tbody>${tableRowsHtml(campRows, "campanha")}</tbody>
        </table>

        <div class="sep"></div>
        <h3>Resultado por Conjuntos (Top 20)</h3>
        <table>
          <thead>
            <tr>
              <th style="width:24%">Conjunto</th>
              <th class="num" style="width:10%">Invest.</th>
              <th class="num" style="width:7%">% Inv.</th>
              <th class="num" style="width:10%">Impressões</th>
              <th class="num" style="width:9%">Alcance</th>
              <th class="num" style="width:8%">Cliques</th>
              <th class="num" style="width:6%">Freq.</th>
              <th class="num" style="width:7%">Leads</th>
              <th class="num" style="width:7%">Conversas</th>
              <th class="num" style="width:7%">Result.</th>
              <th class="num" style="width:9%">Custo/Result.</th>
            </tr>
          </thead>
          <tbody>${tableRowsHtml(adsetRows, "conjunto")}</tbody>
        </table>

        <div class="sep"></div>
        <h3>Resultado por Anúncios (Top 20)</h3>
        <table>
          <thead>
            <tr>
              <th style="width:14%">Anúncio</th>
              <th style="width:12%">Campanha</th>
              <th style="width:9%">Conjunto</th>
              <th style="width:6%">Idade</th>
              <th style="width:6%">Criativo</th>
              <th class="num" style="width:8%">Invest.</th>
              <th class="num" style="width:6%">% Inv.</th>
              <th class="num" style="width:8%">Imp.</th>
              <th class="num" style="width:8%">Alcance</th>
              <th class="num" style="width:7%">Cliques</th>
              <th class="num" style="width:5%">Freq.</th>
              <th class="num" style="width:5%">Leads</th>
              <th class="num" style="width:6%">Conv.</th>
              <th class="num" style="width:6%">Result.</th>
              <th class="num" style="width:8%">Custo/Result.</th>
            </tr>
          </thead>
          <tbody>${tableRowsHtml(adRows, "anuncio")}</tbody>
        </table>
      </body>
    </html>
  `;

  const win = window.open("", "_blank");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();

  // Aguarda renderizacao/imagens antes de abrir a caixa de salvar PDF
  setTimeout(() => {
    try {
      win.print();
    } catch {
      // sem-op
    }
  }, 700);
}

async function exportDdmInsightsReport(accountRows, cRows, options = {}) {
  const status = document.getElementById("reportExportStatus");
  if (status) status.textContent = "Preparando análise e incorporando as imagens disponíveis…";
  const win = options.download ? null : window.open("", "_blank");
  if (!options.download && !win) {
    if (status) status.textContent = "O navegador bloqueou a visualização. Permita pop-ups para este BI ou use Baixar HTML.";
    return;
  }
  if (win) win.document.write("<body style=\"background:#090e13;color:#eef3fa;font:16px system-ui;padding:30px\">Preparando relatório de gestão…</body>");

  const totals = aggregate(cRows, accountRows);
  const previousRange = previousPeriodRange(state.startDate, state.endDate);
  const previousAccountRows = filterAccountRowsByRange(previousRange.start, previousRange.end);
  const previousCampaignRows = filterCampaignRows(previousAccountRows);
  const previousTotals = aggregate(previousCampaignRows, previousAccountRows);
  const currentHasData = cRows.length > 0 && (totals.gastos > 0 || totals.resultados > 0 || totals.impressions > 0);
  const previousRowsHasData = previousCampaignRows.length > 0 && (previousTotals.gastos > 0 || previousTotals.resultados > 0 || previousTotals.impressions > 0);
  const campaignRows = buildCampaignPerformanceRows(cRows);
  const creativeIds = new Set(cRows.filter(row => num(row.impressions) > 0 && row.ad_id).map(row => String(row.account_id) + ":" + String(row.ad_id)));
  const creativeCount = creativeIds.size;
  const previousByCampaign = new Map(buildCampaignPerformanceRows(previousCampaignRows).map((row) => [row.campaign_id, row]));
  const accountLabel = !(state.selectedAccountIds || []).length ? "Todas as contas" : state.selectedAccountIds.length === 1 ? compactAccountName(state.selectedAccountIds[0]) : `${state.selectedAccountIds.length} contas selecionadas`;
  const periodLabel = `${formatDateBr(state.startDate)} até ${formatDateBr(state.endDate)}`;
  const availableUntil = dateBounds(filterAccountRowsBase(), "date").max;
  const availableLabel = availableUntil ? new Date(`${availableUntil}T00:00:00`).toLocaleDateString("pt-BR") : "Não disponível";
  const periodComplete = !availableUntil || !state.endDate || state.endDate <= availableUntil;
  const previousHasData = previousRowsHasData && periodComplete;
  const delta = (current, previous) => currentHasData && previousHasData && previous ? (Number(current) - Number(previous)) / Number(previous) : null;
  const cpc = safeDiv(totals.gastos, totals.clicks);
  const frequency = safeDiv(totals.impressions, totals.reach);
  const previousCpc = safeDiv(previousTotals.gastos, previousTotals.clicks);
  const previousFrequency = safeDiv(previousTotals.impressions, previousTotals.reach);
  const currentDelta = { spend: delta(totals.gastos, previousTotals.gastos), results: delta(totals.resultados, previousTotals.resultados), cpl: delta(totals.cpl, previousTotals.cpl), ctr: previousHasData && previousTotals.ctr ? totals.ctr - previousTotals.ctr : null };
  const cplReference = campaignCplReference(campaignRows);
  const diagnosis = (row) => {
    const rowCtr = safeDiv(row.clicks, row.impressions);
    if (isAwarenessCampaign(row) && row.gastos > 0 && row.resultados === 0) return { label: "Divulgação de marca", tone: "neutral", detail: "Campanha de reconhecimento: o objetivo é exposição e lembrança de marca, não geração direta de leads." };
    if (row.gastos > 0 && row.resultados === 0) return { label: "Sem resultado", tone: "risk", detail: "Investimento sem resultado atribuído." };
    if (cplReference > 0 && row.cpl > cplReference * 1.25) return { label: "Acima da referência interna", tone: "attention", detail: "Custo por resultado acima da referência das campanhas deste período; não é um benchmark de mercado." };
    if (cplReference > 0 && row.cpl < cplReference * 0.75 && row.resultados >= 3) return { label: "Oportunidade", tone: "gain", detail: "Eficiência abaixo da referência entre campanhas com volume observado." };
    if (totals.ctr > 0 && rowCtr < totals.ctr * 0.7) return { label: "CTR baixo", tone: "attention", detail: "CTR abaixo da referência consolidada." };
    return { label: "Estável", tone: "neutral", detail: "Sem sinal prioritário pelas regras atuais." };
  };
  const reportCampaigns = campaignRows.slice(0, 10).map((row) => ({ ...row, diagnosis: diagnosis(row), previous: previousByCampaign.get(row.campaign_id) }));
  const topCampaign = [...campaignRows].sort((a, b) => b.resultados - a.resultados || b.gastos - a.gastos)[0];
  const riskCampaign = [...campaignRows].sort((a, b) => {
    const score = (row) => isAwarenessCampaign(row) ? 0 : (row.resultados === 0 && row.gastos > 0 ? 3 : cplReference > 0 && row.cpl > cplReference * 1.25 ? 2 : 0);
    return score(b) - score(a) || b.gastos - a.gastos;
  })[0];
  const dailyMap = new Map();
  cRows.forEach((row) => {
    const day = String(row.date_start || "").slice(0, 10);
    if (!day) return;
    const item = dailyMap.get(day) || { date: day, spend: 0, results: 0, leads: 0, conversations: 0 };
    item.spend += num(row.spend);
    item.leads += actionValue(row.actions, LEADS_FORM_ACTION);
    item.conversations += messagingValue(row.actions);
    item.results = item.leads + item.conversations;
    dailyMap.set(day, item);
  });
  const daily = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  const promptData = {
    account: accountLabel,
    period: periodLabel,
    current: { investment: totals.gastos, impressions: totals.impressions, reach: totals.reach, clicks: totals.clicks, results: totals.resultados, leads: totals.leads, conversations: totals.conversas, cpl: totals.cpl, ctr: totals.ctr, cpc, frequency },
    previous: previousHasData ? { investment: previousTotals.gastos, impressions: previousTotals.impressions, reach: previousTotals.reach, clicks: previousTotals.clicks, results: previousTotals.resultados, leads: previousTotals.leads, conversations: previousTotals.conversas, cpl: previousTotals.cpl, ctr: previousTotals.ctr, cpc: previousCpc, frequency: previousFrequency } : null,
    creativesUsed: creativeCount,
    campaigns: campaignRows.map((row) => {
      const previous = previousByCampaign.get(row.campaign_id);
      return {
        name: row.campaign_name,
        investment: row.gastos,
        investmentShare: totals.gastos ? row.gastos / totals.gastos : 0,
        impressions: row.impressions,
        reach: row.reach,
        clicks: row.clicks,
        leads: row.leads_form,
        conversations: row.conversas_iniciadas,
        results: row.resultados,
        cpl: row.cpl,
        ctr: safeDiv(row.clicks, row.impressions),
        cpc: safeDiv(row.gastos, row.clicks),
        frequency: row.frequency,
        objectiveType: isAwarenessCampaign(row) ? "reconhecimento/marca" : "performance",
        diagnosis: diagnosis(row).label,
        previousResultsDelta: previous ? delta(row.resultados, previous.resultados) : null,
        previousCplDelta: previous ? delta(row.cpl, previous.cpl) : null,
      };
    }),
  };
  const fallback = {
    headline: !currentHasData ? "Sem dados no período" : currentDelta.results === null ? "Resumo do período" : currentDelta.results < -0.1 ? "Redução no volume de resultados" : currentDelta.results > .1 ? "Crescimento no volume de resultados" : "Resultados próximos ao período anterior",
    intro: !currentHasData ? `Não há dados publicados para o período selecionado. O último dado disponível é ${availableLabel}.` : `O investimento de ${fmt.money(totals.gastos)} gerou ${fmt.int(totals.resultados)} resultados de mídia, com custo médio de ${totals.resultados ? fmt.money(totals.cpl) : "—"} por resultado.`,
    interpretation: !currentHasData ? "Sem dados, não é possível avaliar o desempenho deste período." : !previousHasData ? "Não há período anterior disponível para afirmar crescimento ou queda. Os números apresentados descrevem apenas o recorte selecionado." : `Em relação ao período anterior, o investimento passou de ${fmt.money(previousTotals.gastos)} para ${fmt.money(totals.gastos)} e os resultados de ${fmt.int(previousTotals.resultados)} para ${fmt.int(totals.resultados)}. ${currentDelta.cpl === null ? "Não há base para comparar o custo por resultado." : Math.abs(currentDelta.cpl) < .0005 ? "O custo por resultado se manteve estável." : `O custo por resultado ${currentDelta.cpl < 0 ? "diminuiu" : "aumentou"} ${fmt.pct(Math.abs(currentDelta.cpl))}.`}`,
    highlights: topCampaign ? [
      `${topCampaign.campaign_name} concentrou ${fmt.pct(totals.resultados ? topCampaign.resultados / totals.resultados : 0)} dos resultados: ${fmt.int(topCampaign.resultados)}, com investimento de ${fmt.money(topCampaign.gastos)}.`,
      `${fmt.int(totals.leads)} leads e ${fmt.int(totals.conversas)} conversas gerados. Vendas ainda não apuradas neste relatório.`,
      `${fmt.int(creativeCount)} anúncios tiveram veiculação no período, somando ${fmt.int(totals.impressions)} exibições.`
    ] : ["Não há resultados disponíveis para destacar."],
    attention: !currentHasData ? ["A avaliação depende da disponibilidade dos dados do período."] : [
      ...(riskCampaign && ["risk", "attention"].includes(diagnosis(riskCampaign).tone) ? [`${riskCampaign.campaign_name}: ${diagnosis(riskCampaign).detail} Investimento de ${fmt.money(riskCampaign.gastos)} e ${fmt.int(riskCampaign.resultados)} resultados.`] : []),
      "Vendas e receita não informadas. Ainda não é possível calcular o retorno financeiro.",
      ...(!periodComplete ? ["O período selecionado ainda não tem cobertura completa de dados."] : [])
    ],
    actions: !currentHasData ? ["Solicitar a consolidação dos dados antes de avaliar o período."] : [
      "Validar com o comercial: quantos contatos viraram vendas e qual foi a receita?",
      "Comparar os resultados com as metas da empresa. Metas não informadas neste relatório."
    ],
    campaignReviews: reportCampaigns.slice(0,3).map(row => ({
      name: row.campaign_name,
      reading: `Investimento de ${fmt.money(row.gastos)} e ${fmt.int(row.resultados)} resultados no período. ${isAwarenessCampaign(row) ? "Campanha voltada à divulgação da marca; sua contribuição não se resume à geração de contatos." : `Participação de ${fmt.pct(totals.resultados ? row.resultados / totals.resultados : 0)} nos resultados totais.`}`,
      investigation: ""
    })),
  };
  let narrative = fallback;
  let narrativeFromAi = false;
  try {
    const answer = await askGroq(`Escreva um relatório executivo para a DIRETORIA da empresa, não para o gestor de tráfego. Linguagem simples, objetiva e sem jargões. Explique investimento, volume de contatos, custo por resultado, evolução e contribuição das campanhas. Use SOMENTE os dados JSON. Nunca invente receita, vendas, retorno financeiro, metas, qualidade dos contatos ou causas. Resultados somam leads e conversas, não pessoas únicas. Sem dados anteriores, não afirme estabilidade, crescimento ou queda. Referências de custo são internas ao recorte, não benchmarks de mercado. Campanhas de marca não têm o mesmo objetivo das campanhas de contatos. NÃO inclua instruções operacionais sobre abrir campanhas, segmentação, públicos, posicionamentos, testar criativos, CTR, CPC, ajustes técnicos ou distribuição de orçamento. Não ordene aumentar, reduzir ou pausar investimento. Em actions, inclua somente questões de negócio para a gestão, como validação de vendas com a área comercial, comparação com objetivos aprovados ou lacunas de informação; não invente decisões urgentes. Retorne SOMENTE JSON com headline, intro, interpretation (até 3 frases), highlights (até 3 fatos), attention (até 3 ressalvas materiais), actions (até 2 encaminhamentos executivos), campaignReviews (até 3 objetos com name, reading resumindo investimento e contribuição, investigation vazio). Dados: ${JSON.stringify(promptData)}`);
    const parsed = JSON.parse(answer.replace(/^```json\s*|\s*```$/g, ""));
    const normalizeList = (value, fallbackList) => {
      const list = Array.isArray(value) ? value : value ? [value] : fallbackList;
      return list.map((item) => String(item).trim()).filter(Boolean).slice(0, 4);
    };
    const forbiddenAction = /aumente|aumentar|reduza|reduzir|pause|pausar orçamento|orçamento imediatamente/i;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && typeof parsed.interpretation === "string" && parsed.interpretation.trim()) {
      const actions = normalizeList(parsed.actions, fallback.actions).filter((item) => !forbiddenAction.test(item));
      narrative = {
        ...fallback,
        ...parsed,
        headline: String(parsed.headline || fallback.headline).trim(),
        intro: String(parsed.intro || fallback.intro).trim(),
        interpretation: String(parsed.interpretation || fallback.interpretation).trim(),
        highlights: normalizeList(parsed.highlights, fallback.highlights),
        attention: normalizeList(parsed.attention, fallback.attention),
        actions: actions.length ? actions : fallback.actions,
        campaignReviews: Array.isArray(parsed.campaignReviews) && parsed.campaignReviews.length
          ? parsed.campaignReviews.slice(0, 10).map((item) => ({
            name: String(item?.name || "Campanha").trim(),
            reading: String(item?.reading || "Sem leitura adicional.").trim(),
            investigation: String(item?.investigation || "Investigar o contexto da campanha.").trim(),
          }))
          : fallback.campaignReviews,
      };
      narrativeFromAi = true;
    }
  } catch (error) {
    console.warn("Relatório executivo: IA indisponível, usando interpretação determinística.", error);
  }
  const topAds = buildAdPerformanceRows(cRows)
    .sort((a, b) => b.resultados - a.resultados || b.gastos - a.gastos)
    .slice(0, 10);
  const imageToDataUrl = async (rawUrl) => {
    const source = String(rawUrl || "").trim();
    if (!source) return "";
    if (/^data:image\//i.test(source)) return source;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    try {
      const response = await fetch(toAbsoluteMediaUrl(source), { cache: "no-store", signal: controller.signal });
      if (!response.ok) return "";
      const blob = await response.blob();
      if (!String(blob.type || "").startsWith("image/")) return "";
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => resolve("");
        reader.readAsDataURL(blob);
      });
      } catch {
      return "";
    } finally {
      clearTimeout(timeout);
    }
  };
  const embeddedImages = new Map();
  const imageJobs = Promise.all(topAds.map(async (ad) => {
    const local = await imageToDataUrl(ad.image_url);
    const remote = local ? "" : await imageToDataUrl(ad.image_url_meta);
    embeddedImages.set(ad.ad_id || ad.ad_name, local || remote);
  }));
  await Promise.race([imageJobs, new Promise((resolve) => setTimeout(resolve, 3500))]);
  const reportHtml = window.ExecutiveReport.build({
    accountLabel, periodLabel, availableLabel, periodComplete, currentHasData,
    totals, currentDelta, daily, creativeCount,
    narrative, narrativeSource: narrativeFromAi ? "Síntese executiva com apoio de IA" : "Resumo consolidado do período",
    campaigns: campaignRows.map(row => ({ ...row, diagnosis: diagnosis(row) })),
    ads: topAds.map(ad => ({ ...ad, image: embeddedImages.get(ad.ad_id || ad.ad_name) || "" })),
  });
  if (options.download) {
    const safeAccount = String(accountLabel || "todas-as-contas")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase();
    const blob = new Blob([reportHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `relatorio-escritorio-inteligencia-de-mercado-${safeAccount || "relatorio"}-${state.endDate || "periodo"}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (status) status.textContent = "HTML preparado e download solicitado. O arquivo contém o estilo, os gráficos e as imagens disponíveis.";
    return;
  }
  if (!win || win.closed) {
    if (status) status.textContent = "A janela foi fechada. Clique em Visualizar HTML para abrir novamente.";
    return;
  }
  win.document.open();
  win.document.write(reportHtml);
  win.document.close();
  win.focus();
  if (status) status.textContent = "Relatório aberto. Você também pode baixar o mesmo HTML pela janela de visualização.";
  if (options.print) {
    setTimeout(() => { try { win.print(); } catch { /* sem-op */ } }, 900);
  }
}

function exportExecutiveManagerReport(accountRows, cRows) {
  const totals = aggregate(cRows, accountRows);
  const previousRange = previousPeriodRange(state.startDate, state.endDate);
  const previousAccountRows = filterAccountRowsByRange(previousRange.start, previousRange.end);
  const previousCampaignRows = filterCampaignRows(previousAccountRows);
  const previousTotals = aggregate(previousCampaignRows, previousAccountRows);
  const hasCurrentData = cRows.length > 0 && (totals.gastos > 0 || totals.resultados > 0 || totals.impressions > 0);
  const hasPreviousData = previousCampaignRows.length > 0 && (previousTotals.gastos > 0 || previousTotals.resultados > 0 || previousTotals.impressions > 0);

  const accountLabel =
    !(state.selectedAccountIds || []).length
      ? "Todas as contas"
      : state.selectedAccountIds.length === 1
        ? compactAccountName(state.selectedAccountIds[0])
        : `${state.selectedAccountIds.length} contas selecionadas`;
  const periodLabel = `${formatDateBr(state.startDate)} até ${formatDateBr(state.endDate)}`;
  const generatedAt = new Date().toLocaleString("pt-BR");
  const availableRows = filterAccountRowsBase();
  const availableUntil = dateBounds(availableRows, "date").max;
  const availableLabel = availableUntil
    ? new Date(`${availableUntil}T00:00:00`).toLocaleDateString("pt-BR")
    : "Não disponível";

  const metricValue = (value, formatter, available = true) => available && Number.isFinite(Number(value)) ? formatter(value) : "—";
  const deltaValue = (current, previous, formatter = fmt.pct) => {
    if (!hasPreviousData || !previous || !Number.isFinite(Number(current))) return "—";
    const delta = (Number(current) - Number(previous)) / Number(previous);
    const arrow = delta > 0 ? "↑" : delta < 0 ? "↓" : "→";
    return `${arrow} ${formatter(Math.abs(delta))}`;
  };
  const cpc = safeDiv(totals.gastos, totals.clicks);
  const previousCpc = safeDiv(previousTotals.gastos, previousTotals.clicks);
  const frequency = safeDiv(totals.impressions, totals.reach);
  const previousFrequency = safeDiv(previousTotals.impressions, previousTotals.reach);
  const compactPct = (value) => `${(Number(value) * 100).toFixed(1).replace(".", ",")}%`;
  const compactPp = (current, previous) => `${((Number(current) - Number(previous)) * 100).toFixed(2).replace(".", ",")} p.p.`;

  const campaignRows = buildCampaignPerformanceRows(cRows);
  const previousByCampaign = new Map(buildCampaignPerformanceRows(previousCampaignRows).map((row) => [row.campaign_id, row]));
  const cplReference = campaignCplReference(campaignRows);
  const diagnosisFor = (row) => {
    const rowCtr = safeDiv(row.clicks, row.impressions);
    if (isAwarenessCampaign(row) && row.gastos > 0 && row.resultados === 0) return { label: "Divulgação de marca", tone: "neutral", detail: "Campanha de reconhecimento: o objetivo é exposição e lembrança de marca, não geração direta de leads." };
    if (row.gastos > 0 && row.resultados === 0) return { label: "Sem resultado", tone: "risk", detail: "Houve investimento sem resultado atribuído no período." };
    if (cplReference > 0 && row.cpl > cplReference * 1.25) return { label: "CPL alto", tone: "risk", detail: "Custo por resultado acima de 25% da referência entre campanhas." };
    if (cplReference > 0 && row.cpl < cplReference * 0.75 && row.resultados >= 3) return { label: "Oportunidade", tone: "gain", detail: "Boa eficiência com volume suficiente em relação às demais campanhas." };
    if (totals.ctr > 0 && rowCtr < totals.ctr * 0.7) return { label: "CTR baixo", tone: "attention", detail: "CTR abaixo de 70% da referência consolidada." };
    if (row.frequency > 4 && rowCtr < totals.ctr) return { label: "Fadiga", tone: "attention", detail: "Frequência elevada combinada com CTR abaixo da referência." };
    return { label: "Estável", tone: "neutral", detail: "Sem sinal determinístico prioritário no período." };
  };
  const campaignReportRows = campaignRows.slice(0, 10).map((row) => ({ ...row, diagnosis: diagnosisFor(row), previous: previousByCampaign.get(row.campaign_id) }));
  const topContributor = [...campaignRows].sort((a, b) => b.resultados - a.resultados || b.gastos - a.gastos)[0];
  const mainRisk = [...campaignRows].sort((a, b) => {
    const score = (row) => isAwarenessCampaign(row) ? 0 : (row.resultados === 0 && row.gastos > 0 ? 3 : cplReference > 0 && row.cpl > cplReference * 1.25 ? 2 : 0);
    return score(b) - score(a) || b.gastos - a.gastos;
  })[0];
  const riskCount = campaignRows.filter((row) => diagnosisFor(row).tone === "risk").length;
  const opportunityCount = campaignRows.filter((row) => diagnosisFor(row).tone === "gain").length;
  const currentResultDelta = hasPreviousData ? pctDelta(totals.resultados, previousTotals.resultados) : null;
  const currentCplDelta = hasPreviousData ? pctDelta(totals.cpl, previousTotals.cpl) : null;
  const currentSpendDelta = hasPreviousData ? pctDelta(totals.gastos, previousTotals.gastos) : null;
  const status = !hasCurrentData ? "Sem dados no período" : currentResultDelta !== null && currentResultDelta < -0.1 ? "Performance em atenção" : "Performance estável";
  const interpretation = !hasCurrentData
    ? `Não há dados publicados para o período selecionado. O último dado disponível nas contas filtradas é de ${availableLabel}.`
    : !hasPreviousData
      ? "O período foi consolidado sem base comparativa disponível para interpretar variações."
      : currentResultDelta < 0 && currentCplDelta !== null && currentCplDelta < 0
        ? "O volume recuou, mas o custo por resultado melhorou; a principal questão observada é volume, não eficiência."
        : currentResultDelta < 0 && currentCplDelta !== null && currentCplDelta > 0
          ? "O volume recuou ao mesmo tempo em que o custo por resultado subiu; o período combina perda de volume e piora de eficiência."
          : currentResultDelta > 0 && currentCplDelta !== null && currentCplDelta < 0
            ? "O volume cresceu com redução do custo por resultado, sinal consistente de melhora de eficiência."
            : "A leitura consolidada não aponta uma mudança relevante de volume e eficiência pelas regras atuais.";
  const improvement = hasPreviousData && currentCplDelta !== null && currentCplDelta < 0
    ? `O custo por resultado melhorou ${compactPct(Math.abs(currentCplDelta))}, indicando eficiência superior à do período comparado.`
    : hasPreviousData && currentResultDelta !== null && currentResultDelta > 0
      ? `Os resultados cresceram ${compactPct(currentResultDelta)} frente ao período comparado.`
      : "Não foi identificada melhora consolidada suficiente para destacar nesta leitura.";
  const deterioration = hasPreviousData && currentResultDelta !== null && currentResultDelta < 0
    ? `Os resultados caíram ${compactPct(Math.abs(currentResultDelta))} frente ao período comparado.`
    : hasPreviousData && currentCplDelta !== null && currentCplDelta > 0
      ? `O custo por resultado subiu ${compactPct(currentCplDelta)}, exigindo investigação das campanhas com CPL alto.`
      : "Não foi identificada piora consolidada suficiente para destacar nesta leitura.";

  const kpi = (label, value, delta = "—") => `<div class="kpi"><span>${escapeHtml(label)}</span><strong>${value}</strong><small>${escapeHtml(delta)}</small></div>`;
  const campaignTable = campaignReportRows.length
    ? campaignReportRows.map((row) => `
      <tr>
        <td class="campaign"><strong title="${escapeHtml(row.campaign_name)}">${escapeHtml(row.campaign_name || "-")}</strong><small>${escapeHtml(row.diagnosis.detail)}</small></td>
        <td class="num">${fmt.money(row.gastos)}</td>
        <td class="num">${fmt.int(row.leads_form)}</td>
        <td class="num">${fmt.int(row.conversas_iniciadas)}</td>
        <td class="num">${row.cpl > 0 ? fmt.money(row.cpl) : "—"}</td>
        <td class="num">${safeDiv(row.clicks, row.impressions) > 0 ? fmt.pct(safeDiv(row.clicks, row.impressions)) : "—"}</td>
        <td><span class="badge ${row.diagnosis.tone}">${escapeHtml(row.diagnosis.label)}</span></td>
      </tr>`).join("")
    : `<tr><td colspan="7" class="empty">Sem campanhas com dados no período.</td></tr>`;
  const funnelStages = [
    ["Impressões", totals.impressions, null],
    ["Cliques", totals.clicks, safeDiv(totals.clicks, totals.impressions)],
    ["Resultados", totals.resultados, safeDiv(totals.resultados, totals.clicks)],
  ];
  const funnelHtml = funnelStages.map(([label, value, rate], index) => `
    <div class="funnel-stage stage-${index + 1}" style="--stage:${Math.max(34, 100 - index * 28)}%">
      <strong>${metricValue(value, fmt.int, hasCurrentData)}</strong><span>${escapeHtml(label)}${index === 2 ? " (leads + conversas)" : ""}</span>
      ${rate === null ? "" : `<small>${rate > 0 ? fmt.pct(rate) : "—"} de passagem desde a etapa anterior</small>`}
    </div>`).join("");

  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Meta BI · Relatório Executivo</title>
<style>
  :root{color-scheme:light;--ink:#172033;--muted:#687286;--line:#e3e7ee;--canvas:#f6f8fc;--surface:#fff;--blue:#356df3;--green:#21885b;--red:#c44747;--amber:#9a6813}
  *{box-sizing:border-box}body{margin:0;background:var(--canvas);color:var(--ink);font:13px/1.5 Manrope,Arial,sans-serif}main{max-width:1120px;margin:0 auto;padding:34px 38px 46px}.masthead{display:flex;justify-content:space-between;gap:24px;align-items:flex-start;border-bottom:2px solid var(--ink);padding-bottom:20px}.brand{font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--blue)}h1{font-size:30px;line-height:1.1;margin:6px 0}.meta{color:var(--muted);font-size:12px;text-align:right}.meta strong{color:var(--ink)}section{margin-top:24px}.section-title{font-size:15px;margin:0 0 10px;font-weight:800;text-transform:uppercase;letter-spacing:.05em}.summary{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:18px 20px}.summary h2{font-size:21px;margin:0 0 6px}.summary p{max-width:760px;margin:4px 0;color:var(--muted)}.summary .facts{display:flex;flex-wrap:wrap;gap:18px;margin-top:15px}.fact{min-width:190px}.fact span,.kpi span{display:block;color:var(--muted);font-size:11px;text-transform:uppercase;font-weight:800;letter-spacing:.04em}.fact strong{display:block;font-size:14px;margin-top:2px}.kpis{display:grid;grid-template-columns:repeat(6,1fr);border-top:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--surface)}.kpi{padding:13px 12px;border-right:1px solid var(--line)}.kpi:last-child{border-right:0}.kpi strong{display:block;font-size:20px;line-height:1.15;margin:4px 0}.kpi small{color:var(--muted);font-size:11px}.grid-two{display:grid;grid-template-columns:1.15fr .85fr;gap:16px}.panel{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:18px}.comparison{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.comparison div{border-top:2px solid var(--line);padding-top:7px}.comparison span{display:block;color:var(--muted);font-size:11px}.comparison strong{font-size:15px}.list{margin:0;padding:0;list-style:none}.list li{padding:8px 0;border-bottom:1px solid var(--line)}.list li:last-child{border:0}.list strong{display:block}.list span{color:var(--muted);font-size:12px}.table-wrap{overflow-x:auto;background:var(--surface);border:1px solid var(--line);border-radius:10px}table{width:100%;border-collapse:collapse;min-width:760px;font-size:11px}th,td{padding:9px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{font-size:10px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);background:#f8fafc}tr:last-child td{border-bottom:0}.num{text-align:right;white-space:nowrap}.campaign{max-width:300px}.campaign strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.campaign small{display:block;color:var(--muted);font-size:10px;margin-top:2px}.badge{display:inline-block;border-radius:999px;padding:3px 7px;font-size:10px;font-weight:800;white-space:nowrap}.badge.risk{background:#fff0f0;color:var(--red)}.badge.attention{background:#fff7e5;color:var(--amber)}.badge.gain{background:#edf8f1;color:var(--green)}.badge.neutral{background:#f0f3f7;color:var(--muted)}.empty{padding:22px;text-align:center;color:var(--muted)}.funnel{display:grid;gap:7px;max-width:820px;margin:0 auto}.funnel-stage{width:var(--stage);margin:0 auto;text-align:center;background:linear-gradient(90deg,#356df3,#79a1ff);color:#fff;padding:12px 16px;min-height:58px;display:flex;flex-direction:column;justify-content:center;clip-path:polygon(2% 0,98% 0,88% 100%,12% 100%)}.funnel-stage strong{font-size:18px}.funnel-stage span{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.04em}.funnel-stage small{font-size:10px;opacity:.9}.note{font-size:11px;color:var(--muted);margin:8px 0 0}.footer{border-top:1px solid var(--line);margin-top:28px;padding-top:12px;color:var(--muted);font-size:11px;display:flex;justify-content:space-between;gap:16px}.no-data{border:1px dashed #c8d1df;background:#fbfcfe;color:var(--muted);padding:13px 15px;border-radius:8px}@media(max-width:720px){main{padding:22px 15px}.masthead{display:block}.meta{text-align:left;margin-top:12px}.kpis{grid-template-columns:repeat(2,1fr)}.kpi:nth-child(2n){border-right:0}.kpi{border-bottom:1px solid var(--line)}.grid-two{grid-template-columns:1fr}.comparison{grid-template-columns:repeat(2,1fr)}.summary .facts{display:block}.fact{margin-top:10px}.footer{display:block}.footer span{display:block;margin-top:4px}}
  @media print{body{background:#fff}main{max-width:none;padding:0}.panel,.summary,.table-wrap{break-inside:avoid;box-shadow:none}.masthead{padding-top:0}.no-print{display:none}}
</style></head><body><main>
  <header class="masthead"><div><div class="brand">Meta BI · Central de decisão</div><h1>Relatório Executivo</h1><div class="meta" style="text-align:left">Leitura analítica de mídia paga para gestores e liderança.</div></div><div class="meta"><div><strong>Conta</strong><br>${escapeHtml(accountLabel)}</div><div style="margin-top:6px"><strong>Período</strong><br>${escapeHtml(periodLabel)}</div><div style="margin-top:6px"><strong>Gerado em</strong><br>${escapeHtml(generatedAt)}</div></div></header>
  <section><div class="summary"><h2>${escapeHtml(status)}</h2><p>${escapeHtml(!hasCurrentData ? `Sem dados no período selecionado. Dados disponíveis até ${availableLabel}.` : `Foram investidos ${fmt.money(totals.gastos)} e gerados ${fmt.int(totals.resultados)} resultados, com custo médio de ${totals.cpl > 0 ? fmt.money(totals.cpl) : "—"}.`)}</p><p>${escapeHtml(interpretation)}</p><div class="facts"><div class="fact"><span>Maior contribuição</span><strong>${escapeHtml(topContributor?.campaign_name || "Não disponível")}</strong></div><div class="fact"><span>Principal atenção</span><strong>${escapeHtml(mainRisk && diagnosisFor(mainRisk).tone !== "neutral" ? mainRisk.campaign_name : "Nenhuma sinalizada")}</strong></div><div class="fact"><span>Dados disponíveis até</span><strong>${escapeHtml(availableLabel)}</strong></div></div></div></section>
  <section><h2 class="section-title">Principais números</h2><div class="kpis">${kpi("Investimento", metricValue(totals.gastos, fmt.money, hasCurrentData), deltaValue(totals.gastos, previousTotals.gastos))}${kpi("Resultados", metricValue(totals.resultados, fmt.int, hasCurrentData), deltaValue(totals.resultados, previousTotals.resultados))}${kpi("Leads", metricValue(totals.leads, fmt.int, hasCurrentData), deltaValue(totals.leads, previousTotals.leads))}${kpi("Conversas", metricValue(totals.conversas, fmt.int, hasCurrentData), deltaValue(totals.conversas, previousTotals.conversas))}${kpi("CPL", totals.cpl > 0 && hasCurrentData ? fmt.money(totals.cpl) : "—", deltaValue(totals.cpl, previousTotals.cpl))}${kpi("CTR", totals.ctr > 0 && hasCurrentData ? fmt.pct(totals.ctr) : "—", hasPreviousData && previousTotals.ctr > 0 ? `${totals.ctr >= previousTotals.ctr ? "↑" : "↓"} ${compactPp(totals.ctr, previousTotals.ctr)}` : "—")}</div></section>
  <section class="grid-two"><div class="panel"><h2 class="section-title">Comparação e interpretação</h2><div class="comparison"><div><span>Investimento</span><strong>${hasPreviousData ? deltaValue(totals.gastos, previousTotals.gastos) : "—"}</strong></div><div><span>Resultados</span><strong>${hasPreviousData ? deltaValue(totals.resultados, previousTotals.resultados) : "—"}</strong></div><div><span>CPL</span><strong>${hasPreviousData ? deltaValue(totals.cpl, previousTotals.cpl) : "—"}</strong></div><div><span>CTR</span><strong>${hasPreviousData && previousTotals.ctr > 0 ? `${totals.ctr >= previousTotals.ctr ? "↑" : "↓"} ${compactPp(totals.ctr, previousTotals.ctr)}` : "—"}</strong></div></div><p>${escapeHtml(improvement)}</p><p>${escapeHtml(deterioration)}</p></div><div class="panel"><h2 class="section-title">Diagnóstico</h2><ul class="list"><li><strong>${fmt.int(riskCount)} campanhas com atenção prioritária</strong><span>Sem resultado ou CPL acima da referência consolidada.</span></li><li><strong>${fmt.int(opportunityCount)} oportunidades identificadas</strong><span>Eficiência abaixo da referência com volume mínimo observado.</span></li><li><strong>Próxima leitura</strong><span>Investigar as campanhas sinalizadas antes de decidir qualquer mudança de orçamento.</span></li></ul></div></section>
  <section><h2 class="section-title">Desempenho das campanhas</h2><div class="table-wrap"><table><thead><tr><th>Campanha</th><th class="num">Investimento</th><th class="num">Leads</th><th class="num">Conversas</th><th class="num">CPL</th><th class="num">CTR</th><th>Diagnóstico</th></tr></thead><tbody>${campaignTable}</tbody></table></div><p class="note">Exibindo as 10 campanhas com maior investimento no período. Valores de leads e conversas são eventos atribuídos pelos exports atuais.</p></section>
  <section><h2 class="section-title">Funil de campanhas</h2><div class="panel"><div class="funnel">${funnelHtml}</div><p class="note">Funil consolidado: Impressões → Cliques → Resultados (leads + conversas). Vendas e etapas de CRM não foram incluídas porque não há fonte confiável nos exports atuais.</p></div></section>
  <section><h2 class="section-title">Próximos passos</h2><div class="panel"><ul class="list"><li><strong>Investigar campanhas sem resultado</strong><span>Verificar criativo, público, configuração e janela de atribuição antes de qualquer decisão.</span></li><li><strong>Comparar os maiores desvios de CPL</strong><span>Priorizar as campanhas com custo acima da referência consolidada.</span></li><li><strong>Reconhecer as melhores eficiências</strong><span>Avaliar se as campanhas com oportunidade mantêm volume e qualidade nos próximos períodos.</span></li></ul></div></section>
  <footer class="footer"><span>Meta BI · relatório gerado a partir dos dados reais disponíveis no momento da exportação.</span><span>Sem uso de IA/LLM nesta interpretação.</span></footer>
</main></body></html>`;
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => { try { win.print(); } catch { /* sem-op */ } }, 700);
}

function renderCampaignPerformanceTable(cRows) {
  if (!ui.campaignPerfTableBody) return;

  const baseRows = buildCampaignPerformanceRows(cRows);
  const term = state.campaignTableSearch;
  const filtered = term
    ? baseRows.filter((r) => String(r.campaign_name || "").toLowerCase().includes(term))
    : baseRows;
  const sorted = [...filtered].sort((a, b) => {
    const by = state.campaignSortBy;
    const dir = state.campaignSortDir === "asc" ? 1 : -1;
    const va = Number.isFinite(Number(a[by])) ? Number(a[by]) : 0;
    const vb = Number.isFinite(Number(b[by])) ? Number(b[by]) : 0;
    return (va - vb) * dir;
  });
  state.campaignTableFilteredRows = sorted;
  updateCampaignSortHeaders();

  if (!sorted.length) {
    ui.campaignPerfTableBody.innerHTML = "";
    ui.campaignPerfEmpty?.classList.remove("hidden");
    ui.campaignPerfMeta.textContent = "0 campanhas";
    return;
  }

  ui.campaignPerfEmpty?.classList.add("hidden");
  const total = sorted.length;
  const pageRows = sorted;

  ui.campaignPerfTableBody.innerHTML = pageRows
    .map((r) => {
      const badge = cplBadgeMeta(r);
      return `
      <tr>
        <td title="${escapeHtml(r.campaign_name)}">${escapeHtml(r.campaign_name)}</td>
        <td class="right">${fmt.money(r.gastos)}</td>
        <td class="right">${fmt.int(r.leads_form)}</td>
        <td class="right">${fmt.int(r.conversas_iniciadas)}</td>
        <td class="right">
          ${r.cpl > 0 ? fmt.money(r.cpl) : "-"}
          <span class="cpl-badge ${badge.className}">${badge.label}</span>
        </td>
      </tr>`;
    })
    .join("");

  ui.campaignPerfMeta.textContent = `Exibindo ${total} de ${total} campanhas`;
}

function buildCompanyInvestmentRows(accountRows, prevMonthAccountRows = []) {
  const map = new Map();
  const prevMap = new Map();

  for (const r of prevMonthAccountRows || []) {
    const id = String(r.ad_account_id || "").trim();
    if (!id) continue;
    prevMap.set(id, (prevMap.get(id) || 0) + num(r.spend));
  }

  for (const r of accountRows || []) {
    const id = String(r.ad_account_id || "").trim();
    if (!id) continue;
    if (!map.has(id)) {
      const meta = state.accountMap.get(id);
      map.set(id, {
        ad_account_id: id,
        account_name: String(meta?.account_name || id),
        investimento: 0,
      });
    }
    map.get(id).investimento += num(r.spend);
  }

  return [...map.values()]
    .map((r) => {
      const prev = prevMap.get(r.ad_account_id) || 0;
      const delta = prev > 0 ? safeDiv(r.investimento - prev, prev) : null;
      return {
        ...r,
        prev_month: prev,
        delta_pct: delta,
      };
    })
    .sort((a, b) => b.investimento - a.investimento);
}

function renderCompanySpendTable(accountRows, prevMonthAccountRows = []) {
  if (!ui.companySpendTableBody) return;
  const rows = buildCompanyInvestmentRows(accountRows, prevMonthAccountRows);

  if (!rows.length) {
    ui.companySpendTableBody.innerHTML = "";
    ui.companySpendEmpty?.classList.remove("hidden");
    if (ui.companySpendMeta) ui.companySpendMeta.textContent = "0 empresas";
    return;
  }

  ui.companySpendEmpty?.classList.add("hidden");
  const topRows = rows.slice(0, 100);
  ui.companySpendTableBody.innerHTML = topRows
    .map((r, idx) => {
      let compHtml = "-";
      if (r.delta_pct !== null) {
        const up = r.delta_pct > 0;
        const down = r.delta_pct < 0;
        const cls = up ? "cmp-up" : down ? "cmp-down" : "cmp-flat";
        const arrow = up ? "↑" : down ? "↓" : "→";
        compHtml = `<span class="cmp-badge ${cls}">${arrow} ${fmt.pct(Math.abs(r.delta_pct))}</span>`;
      } else if (r.investimento > 0) {
        compHtml = `<span class="cmp-badge cmp-flat">Novo</span>`;
      }
      return `
      <tr>
        <td>${idx + 1}</td>
        <td title="${escapeHtml(r.account_name)}">${escapeHtml(compactCompanyName(r.account_name))}</td>
        <td class="right">${fmt.money(r.investimento)}</td>
        <td class="right">${compHtml}</td>
      </tr>`;
    })
    .join("");

  if (ui.companySpendMeta) {
    ui.companySpendMeta.textContent = `Exibindo ${topRows.length} de ${rows.length} empresas`;
  }
}

function renderAgeIntelligence(accountRows) {
  if (!ui.ageInsightSummary || !ui.ageDistributionRows || !ui.agePerfTableBody) return;

  const ageRows = filterCampaignAgeRows(accountRows);
  const agePerfRows = buildAgePerformanceRows(ageRows);
  const ageOptions = agePerfRows.map((r) => normalizeAgeBucket(r.age));

  if (!agePerfRows.length) {
    ui.ageInsightSummary.innerHTML = `<p class="muted-line">Sem dados de idade no período selecionado.</p>`;
    ui.ageDistributionRows.innerHTML = "";
    ui.agePerfTableBody.innerHTML = "";
    if (ui.agePerfMeta) ui.agePerfMeta.textContent = "0 faixas etárias";
    if (ui.ageBucketFilter) {
      ui.ageBucketFilter.innerHTML = `<option value="all">Todas as faixas</option>`;
      ui.ageBucketFilter.value = "all";
      state.selectedAgeBucket = "all";
    }
    if (ui.ageCreativeTableBody) ui.ageCreativeTableBody.innerHTML = "";
    if (ui.ageCreativeMeta) ui.ageCreativeMeta.textContent = "0 criativos";
    ui.ageCreativeEmpty?.classList.remove("hidden");
    ui.agePerfEmpty?.classList.remove("hidden");
    return;
  }

  ui.agePerfEmpty?.classList.add("hidden");
  if (ui.ageBucketFilter) {
    ui.ageBucketFilter.innerHTML = `<option value="all">Todas as faixas</option>${ageOptions
      .map((age) => `<option value="${escapeHtml(age)}">${escapeHtml(age)}</option>`)
      .join("")}`;
    if (!["all", ...ageOptions].includes(state.selectedAgeBucket)) {
      state.selectedAgeBucket = "all";
    }
    ui.ageBucketFilter.value = state.selectedAgeBucket;
  }

  const totalSpend = agePerfRows.reduce((acc, r) => acc + r.spend, 0);
  const totalImpressions = agePerfRows.reduce((acc, r) => acc + r.impressions, 0);
  const totalReach = agePerfRows.reduce((acc, r) => acc + r.reach, 0);
  const totalClicks = agePerfRows.reduce((acc, r) => acc + r.clicks, 0);
  const topAge = [...agePerfRows].sort((a, b) => b.spend - a.spend)[0];
  const cpmTotal = safeDiv(totalSpend * 1000, totalImpressions);
  const freqTotal = safeDiv(totalImpressions, totalReach);
  const cpcTotal = safeDiv(totalSpend, totalClicks);

  ui.ageInsightSummary.innerHTML = `
    <div class="age-summary-item">
      <span>Faixa com maior investimento</span>
      <strong>${escapeHtml(topAge.age)}</strong>
      <small>${fmt.money(topAge.spend)} (${fmt.pct(topAge.spendShare)})</small>
    </div>
    <div class="age-summary-item">
      <span>Investimento total</span>
      <strong>${fmt.money(totalSpend)}</strong>
      <small>${fmt.int(totalImpressions)} impressões</small>
    </div>
    <div class="age-summary-item">
      <span>CPM médio</span>
      <strong>${fmt.money(cpmTotal)}</strong>
      <small>custo por mil impressões</small>
    </div>
    <div class="age-summary-item">
      <span>Cliques e CPC</span>
      <strong>${fmt.int(totalClicks)} cliques</strong>
      <small>${cpcTotal ? fmt.money(cpcTotal) : "-"} por clique | Freq. ${freqTotal ? freqTotal.toFixed(2).replace(".", ",") : "-"}</small>
    </div>
  `;

  const maxSpend = Math.max(...agePerfRows.map((r) => r.spend), 1);
  ui.ageDistributionRows.innerHTML = agePerfRows
    .map(
      (r) => `
      <div class="age-bar-row">
        <div class="age-bar-head">
          <span class="age-chip">${escapeHtml(r.age)}</span>
          <strong>${fmt.money(r.spend)}</strong>
          <small>${fmt.pct(r.spendShare)}</small>
        </div>
        <div class="age-bar-track">
          <i class="age-bar-fill" style="width:${Math.max(3, safeDiv(r.spend, maxSpend) * 100)}%"></i>
        </div>
      </div>`,
    )
    .join("");

  ui.agePerfTableBody.innerHTML = agePerfRows
    .map(
      (r) => `
      <tr>
        <td><span class="age-chip">${escapeHtml(r.age)}</span></td>
        <td class="right">${fmt.money(r.spend)}</td>
        <td class="right">${fmt.pct(r.spendShare)}</td>
        <td class="right">${fmt.int(r.impressions)}</td>
        <td class="right">${fmt.int(r.reach)}</td>
        <td class="right">${fmt.int(r.clicks)}</td>
        <td class="right">${r.frequency ? r.frequency.toFixed(2).replace(".", ",") : "-"}</td>
        <td class="right">${r.cpm ? fmt.money(r.cpm) : "-"}</td>
      </tr>`,
    )
    .join("");

  if (ui.agePerfMeta) {
    ui.agePerfMeta.textContent = `${agePerfRows.length} faixas etárias | ${state.startDate} até ${state.endDate}`;
  }

  const creativeRows = sortAgeCreativeRows(buildAgeCreativeRows(ageRows, state.selectedAgeBucket)).slice(0, 40);
  updateAgeCreativeSortHeaders();
  if (!creativeRows.length) {
    if (ui.ageCreativeTableBody) ui.ageCreativeTableBody.innerHTML = "";
    if (ui.ageCreativeMeta) ui.ageCreativeMeta.textContent = "0 criativos";
    ui.ageCreativeEmpty?.classList.remove("hidden");
    return;
  }

  ui.ageCreativeEmpty?.classList.add("hidden");
  if (ui.ageCreativeTableBody) {
    ui.ageCreativeTableBody.innerHTML = creativeRows
      .map((r) => {
        const imageLink = r.image_url || "";
        const imageHtml = imageLink
          ? `<a href="${escapeHtml(imageLink)}" target="_blank" rel="noopener noreferrer">
               <span class="macro-thumb-wrap">
                 <img src="${escapeHtml(imageLink)}" alt="Criativo" class="macro-thumb" />
                 <span class="macro-lupa">🔍</span>
               </span>
             </a>`
          : `<span class="muted-line">sem imagem</span>`;
        return `
          <tr>
            <td>${imageHtml}</td>
            <td title="${escapeHtml(r.ad_name)}">${escapeHtml(r.ad_name)}</td>
            <td title="${escapeHtml(r.campaign_name)}">${escapeHtml(r.campaign_name)}</td>
            <td class="right">${fmt.int(r.leads)}</td>
            <td class="right">${fmt.int(r.clicks)}</td>
            <td class="right">${fmt.money(r.spend)}</td>
            <td class="right">${r.cpl ? fmt.money(r.cpl) : "-"}</td>
            <td class="right">${fmt.pct(r.ctr)}</td>
          </tr>`;
      })
      .join("");
  }
  if (ui.ageCreativeMeta) {
    const labelAge = state.selectedAgeBucket === "all" ? "todas as faixas" : state.selectedAgeBucket;
    ui.ageCreativeMeta.textContent = `Top ${creativeRows.length} criativos por leads | faixa: ${labelAge}`;
  }
}

function buildAdPerformanceRows(cRows) {
  const map = new Map();
  for (const r of cRows) {
    const adId = r.ad_id || r.adid || null;
    const adsetId = r.adset_id || "sem_adset";
    // Separa por anúncio + conjunto para evitar misturar criativo repetido em conjuntos diferentes.
    const key = `${adId || `campaign_${r.campaign_id || "sem_id"}`}__${adsetId}`;
    if (!map.has(key)) {
      map.set(key, {
        ad_id: adId || "",
        ad_name: r.ad_name || r.adname || r.campaign_name || key,
        campaign_name: r.campaign_name || r.campaign_id || "-",
        adset_id: r.adset_id || "",
        adset_name: r.adset_name || r.adset_id || "-",
        image_url_meta: r.image_url_meta || "",
        image_url:
          r.image_url ||
          r.thumbnail_url ||
          r.ad_image_url ||
          (adId ? state.adImageByAdId.get(String(adId).trim()) || "" : ""),
        gastos: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        leads_form: 0,
        conversas_iniciadas: 0,
      });
    }
    const item = map.get(key);
    const incomingCampaignName = String(r.campaign_name || r.campaign_id || "").trim();
    if (incomingCampaignName && item.campaign_name !== incomingCampaignName) {
      const names = new Set(
        String(item.campaign_name || "")
          .split("|")
          .map((v) => v.trim())
          .filter(Boolean),
      );
      names.add(incomingCampaignName);
      item.campaign_name = [...names].slice(0, 2).join(" | ");
    }
    const candidateImage =
      r.image_url ||
      r.thumbnail_url ||
      r.ad_image_url ||
      (adId ? state.adImageByAdId.get(String(adId).trim()) || "" : "");
    if (r.image_url_meta && !item.image_url_meta) item.image_url_meta = r.image_url_meta;
    if (candidateImage) {
      const keepCurrent = item.image_url || "";
      if (!keepCurrent || (isLocalAdImagePath(candidateImage) && !isLocalAdImagePath(keepCurrent))) {
        item.image_url = candidateImage;
      }
    }
    item.gastos += num(r.spend);
    item.impressions += num(r.impressions);
    item.reach += num(r.reach);
    item.clicks += clickValue(r);
    item.leads_form += actionValue(r.actions, LEADS_FORM_ACTION);
    item.conversas_iniciadas += messagingValue(r.actions);
  }

  const totalSpend = [...map.values()].reduce((acc, r) => acc + num(r.gastos), 0);

  return [...map.values()]
    .map((r) => ({
      ...r,
      investmentShare: safeDiv(r.gastos, totalSpend),
      frequency: safeDiv(r.impressions, r.reach),
      resultados: totalResultados(r.leads_form, r.conversas_iniciadas),
      cpl: custoPorResultado(r.gastos, r.leads_form, r.conversas_iniciadas),
    }))
    .sort((a, b) => b.gastos - a.gastos);
}

function renderMacroTable(cRows) {
  if (!ui.macroTableBody) return;

  const rows = buildAdPerformanceRows(cRows);
  const sorted = [...rows].sort((a, b) => {
    const by = state.macroSortBy;
    const dir = state.macroSortDir === "asc" ? 1 : -1;
    const va = Number.isFinite(Number(a[by])) ? Number(a[by]) : 0;
    const vb = Number.isFinite(Number(b[by])) ? Number(b[by]) : 0;
    return (va - vb) * dir;
  });
  updateMacroSortHeaders();

  if (!sorted.length) {
    ui.macroTableBody.innerHTML = "";
    ui.macroEmpty?.classList.remove("hidden");
    return;
  }
  ui.macroEmpty?.classList.add("hidden");

  ui.macroTableBody.innerHTML = sorted
    .slice(0, 200)
    .map((r) => {
      const imageLink = r.image_url || r.thumbnail_url || r.ad_image_url || "";
      const imageHtml = imageLink
        ? `<a href="${escapeHtml(imageLink)}" target="_blank" rel="noopener noreferrer">
             <span class="macro-thumb-wrap">
               <img src="${escapeHtml(imageLink)}" alt="Criativo" class="macro-thumb" />
               <span class="macro-lupa">🔍</span>
             </span>
           </a>`
        : `<span class="muted-line">não disponível</span>`;
      const badge = cplBadgeMeta(r);
      const cplBadge = `<span class="cpl-badge ${badge.className}">${badge.label}</span>`;
      return `
      <tr>
        <td title="${escapeHtml(r.ad_name)}">${escapeHtml(r.ad_name)}</td>
        <td title="${escapeHtml(r.campaign_name || "-")}">${escapeHtml(r.campaign_name || "-")}</td>
        <td title="${escapeHtml(r.adset_name)}">${escapeHtml(r.adset_name || "-")}</td>
        <td>${imageHtml}</td>
        <td class="right">${fmt.money(r.gastos)}</td>
        <td class="right">${fmt.int(r.leads_form)}</td>
        <td class="right">${fmt.int(r.conversas_iniciadas)}</td>
        <td class="right">${r.cpl > 0 ? fmt.money(r.cpl) : "-"} ${cplBadge}</td>
      </tr>`;
    })
    .join("");
}

function updateMacroSortHeaders() {
  if (!ui.macroSortHeaders?.length) return;
  ui.macroSortHeaders.forEach((th) => {
    const key = th.dataset.macroSort;
    const arrow = th.querySelector(".sort-arrow");
    if (!arrow || !key) return;
    if (state.macroSortBy === key) {
      th.classList.add("active");
      arrow.textContent = state.macroSortDir === "desc" ? "↓" : "↑";
    } else {
      th.classList.remove("active");
      arrow.textContent = "↕";
    }
  });
}

function updateCampaignSortHeaders() {
  if (!ui.campaignSortHeaders?.length) return;
  ui.campaignSortHeaders.forEach((th) => {
    const key = th.dataset.sort;
    const arrow = th.querySelector(".sort-arrow");
    if (!arrow || !key) return;
    if (state.campaignSortBy === key) {
      th.classList.add("active");
      arrow.textContent = state.campaignSortDir === "desc" ? "↓" : "↑";
    } else {
      th.classList.remove("active");
      arrow.textContent = "↕";
    }
  });
}

function updateLeadsSortHeaders() {
  if (!ui.leadsSortHeaders?.length) return;
  ui.leadsSortHeaders.forEach((th) => {
    const key = th.dataset.leadsSort;
    const arrow = th.querySelector(".sort-arrow");
    if (!arrow || !key) return;
    if (state.leadsSortBy === key) {
      th.classList.add("active");
      arrow.textContent = state.leadsSortDir === "desc" ? "↓" : "↑";
    } else {
      th.classList.remove("active");
      arrow.textContent = "↕";
    }
  });
}

function updateAgeCreativeSortHeaders() {
  if (!ui.ageCreativeSortHeaders?.length) return;
  ui.ageCreativeSortHeaders.forEach((th) => {
    const key = th.dataset.ageSort;
    const arrow = th.querySelector(".sort-arrow");
    if (!arrow || !key) return;
    if (state.ageCreativeSortBy === key) {
      th.classList.add("active");
      arrow.textContent = state.ageCreativeSortDir === "desc" ? "↓" : "↑";
    } else {
      th.classList.remove("active");
      arrow.textContent = "↕";
    }
  });
}

function groupSeries(cRows, granularity, field) {
  const map = new Map();
  for (const r of cRows) {
    const key = granularity === "month" ? String(r.date_start).slice(0, 7) : r.date_start;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(r);
  }

  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, rows]) => {
      let value = 0;
      if (field === "leads") {
        value = rows.reduce((acc, r) => acc + actionValue(r.actions, LEADS_FORM_ACTION), 0);
      } else if (field === "cost") {
        value = rows.reduce((acc, r) => acc + num(r.spend), 0);
      }
      return { key, value };
    });
}

function parseLeadsAnswers(raw) {
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw);
    return obj && typeof obj === "object" ? obj : {};
  } catch {
    return {};
  }
}

function answerByPattern(row, patterns) {
  const norm = (v) =>
    String(v || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  const answers = parseLeadsAnswers(row.answers_json);
  const keys = Object.keys(answers || {});
  for (const key of keys) {
    const normKey = norm(key);
    if (patterns.some((p) => normKey.includes(norm(p)))) {
      return String(answers[key] ?? "").trim();
    }
  }
  return "";
}

function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function yesLike(value) {
  const n = normalizeText(value);
  return n.startsWith("sim") || n === "yes" || n.includes("quero");
}

function detectLeadSource(row) {
  const blob = normalizeText(`${row.source_tag || ""} ${row.campaign_name || ""} ${row.form_name || ""}`);
  if (blob.includes("fiat")) return "fiat";
  if (blob.includes("consor")) return "consorcio";
  return "geral";
}

function normalizeTagKey(raw) {
  const k = normalizeText(raw).replace(/\s+/g, "_");
  if (!k) return "";
  if (k.includes("consor")) return "consorcio";
  if (k.includes("fiat")) return "fiat";
  return k;
}

function tagInfoFromKey(tagKey) {
  if (tagKey === "fiat") return { label: "FIAT", className: "tag-fiat" };
  if (tagKey === "consorcio") return { label: "Consórcio", className: "tag-consorcio" };
  const clean = String(tagKey || "outros").replace(/[_-]+/g, " ").trim();
  const label = clean
    .split(" ")
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
  return { label: label || "Outros", className: "tag-default" };
}

function leadIdentityKey(row) {
  return String(row.contact_key || row.email_norm || row.phone_norm || row.lead_uid || "").trim();
}

function sourceTagsForRow(row) {
  const keys = new Set();
  const source = detectLeadSource(row);
  if (source !== "geral") keys.add(source);
  const raw = normalizeTagKey(row.source_tag || "");
  if (raw) keys.add(raw);
  if (!keys.size) keys.add("outros");
  return [...keys];
}

function buildLeadSourceIndex(rows) {
  const map = new Map();
  for (const row of rows) {
    const id = leadIdentityKey(row);
    if (!id) continue;
    if (!map.has(id)) map.set(id, new Set());
    const set = map.get(id);
    for (const tag of sourceTagsForRow(row)) set.add(tag);
  }
  return map;
}

function tagsForLead(row, sourceIndex) {
  const id = leadIdentityKey(row);
  const tags = (id && sourceIndex.get(id)) ? [...sourceIndex.get(id)] : sourceTagsForRow(row);
  return tags.map((t) => tagInfoFromKey(t));
}

function leadFormAnswers(row) {
  return {
    faixaCarta: answerByPattern(row, [
      "faixa_de_valor_de_carta_de_credito",
      "faixa de valor de carta de credito",
      "valor da carta de credito",
      "valor carta",
    ]),
    objetivo: answerByPattern(row, [
      "para_qual_objetivo_voce_busca_o_consorcio",
      "para qual objetivo voce busca o consorcio",
      "seu interesse no consorcio hoje e",
      "o que pretende comprar",
      "objetivo",
    ]),
    lanceDisponivel: answerByPattern(row, [
      "voce possui algum valor para ofertar como lance",
      "possui algum valor para ofertar como lance",
    ]),
    lanceAgora: answerByPattern(row, [
      "pretende ofertar algum valor de lance ou entrada neste momento",
      "pretende ofertar algum valor de lance",
    ]),
    prazo: answerByPattern(row, [
      "quando_pretende_contratar_o_consorcio",
      "quando pretende contratar o consorcio",
      "proximos_30_dias",
      "próximos 30 dias",
    ]),
    fiatQuando: answerByPattern(row, [
      "voce pretende adquirir um fiat quando",
      "pretende adquirir um fiat quando",
    ]),
    fiatAte30: answerByPattern(row, [
      "voce pretende adquirir um fiat em ate trinta dias",
      "pretende adquirir um fiat em ate trinta dias",
      "adquirir um fiat em ate trinta dias",
    ]),
    cpf: answerByPattern(row, [
      "cpf_(brazil)",
      "cpf (brazil)",
      "cpf",
    ]),
    modeloFiat: answerByPattern(row, [
      "qual_modelo_fiat",
      "qual modelo fiat",
      "qual_veiculo_fiat",
      "qual veiculo fiat",
    ]),
  };
}

function filterLeadsRows() {
  let rows = filteredLeadsRowsForSelectors();
  if (state.selectedLeadsCampaign !== "all") {
    rows = rows.filter((r) => String(r.campaign_id || "") === state.selectedLeadsCampaign);
  }
  if (state.selectedLeadsTag !== "all") {
    rows = rows.filter((r) => sourceTagsForRow(r).includes(state.selectedLeadsTag));
  }
  return rows;
}

function renderLeadsAnswerCards() {
  if (!ui.leadsAnswersGrid) return;
  const rows = filterLeadsRows();
  if (!rows.length) {
    ui.leadsAnswersGrid.innerHTML = `
      <article class="kpi-card">
        <h3>Leads Qualificados</h3>
        <p>0</p>
        <span class="kpi-delta neutral">Sem dados no período</span>
      </article>`;
    return;
  }

  const uniqLeads = new Set(rows.map((r) => String(r.lead_uid || ""))).size;
  const hotCount = rows.filter((r) => classifyLeadFromAnswers(r).temperatura === "Quente").length;
  const cpfCount = rows.filter((r) => String(leadFormAnswers(r).cpf || "").replace(/\D/g, "").length >= 11).length;
  const ate30Count = rows.filter((r) => {
    const ans = leadFormAnswers(r);
    const quando = normalizeText(ans.fiatQuando);
    const ate30 = normalizeText(ans.fiatAte30);
    return yesLike(ate30) || quando.includes("agora") || quando.includes("30 dias") || quando.includes("ate 30") || quando.includes("até 30");
  }).length;
  const qualified = rows.filter((r) => String(r.lead_status || "").toLowerCase() === "complete").length;
  const cityMap = new Map();
  for (const r of rows) {
    const city = String(r.cidade_atendimento || "").trim();
    if (!city) continue;
    cityMap.set(city, (cityMap.get(city) || 0) + 1);
  }
  const topCity = [...cityMap.entries()].sort((a, b) => b[1] - a[1])[0];
  const topCityLabel = topCity ? `${topCity[0]} (${topCity[1]})` : "Sem cidade";

  const pct = (value, total) => (total > 0 ? `${((value / total) * 100).toFixed(1)}% do total` : "Sem base");
  const cards = [
    { label: "Leads Únicos", value: fmt.int(uniqLeads), note: `${fmt.int(rows.length)} eventos` },
    { label: "Leads quentes", value: fmt.int(hotCount), note: pct(hotCount, rows.length) },
    { label: "CPF preenchido", value: fmt.int(cpfCount), note: pct(cpfCount, rows.length) },
    { label: "Compra em até 30 dias", value: fmt.int(ate30Count), note: pct(ate30Count, rows.length) },
    { label: "Top cidade", value: topCityLabel, note: `${cityMap.size} cidades no período` },
    { label: "Leads completos", value: fmt.int(qualified), note: pct(qualified, rows.length) },
  ];

  ui.leadsAnswersGrid.innerHTML = cards
    .map(
      (k, i) => `
      <article class="kpi-card" style="animation-delay:${i * 50}ms">
        <h3>${k.label}</h3>
        <p>${k.value}</p>
        <span class="kpi-delta neutral">${k.note}</span>
      </article>`,
    )
    .join("");
}

function classifyLeadFromAnswers(row) {
  const source = detectLeadSource(row);
  const ans = leadFormAnswers(row);

  if (source === "fiat") {
    const quando = normalizeText(ans.fiatQuando);
    const ate30 = normalizeText(ans.fiatAte30);
    const cpfDigits = String(ans.cpf || "").replace(/\D/g, "");
    const hasCpf = cpfDigits.length >= 11;

    const agoraSignal = quando.includes("agora") || quando.includes("imediat");
    const prazo30Signal =
      yesLike(ate30) ||
      quando.includes("30 dias") ||
      quando.includes("ate 30") ||
      quando.includes("até 30");
    const prazoMorno = quando.includes("45") || quando.includes("60") || quando.includes("90") || quando.includes("mes");

    let score = 0;
    if (agoraSignal) score += 40;
    if (prazo30Signal) score += 35;
    if (hasCpf) score += 30;
    else if (prazoMorno) score += 15;
    else if (quando) score += 8;
    score = Math.min(score, 100);

    let temperatura = "Frio";
    let tempClass = "temp-cold";
    if (agoraSignal || prazo30Signal || hasCpf) {
      temperatura = "Quente";
      tempClass = "temp-hot";
    } else if (prazoMorno) {
      temperatura = "Morno";
      tempClass = "temp-warm";
    }

    return {
      score,
      temperatura,
      tempClass,
      oportunidade: temperatura === "Quente" ? "Alta" : "Normal",
    };
  }

  const prazo = normalizeText(ans.prazo);
  const possuiLance = ans.lanceDisponivel;
  const ofertaAgora = ans.lanceAgora;
  const prazo30 = prazo.includes("30 dias") || prazo.includes("ate 30") || prazo.includes("até 30");
  const sinalLance = yesLike(possuiLance) || yesLike(ofertaAgora);
  const hotSignal = sinalLance || prazo30;

  let score = 0;
  if (yesLike(possuiLance)) score += 40;
  if (yesLike(ofertaAgora)) score += 40;
  if (prazo30) score += 25;
  else if (prazo.includes("mes")) score += 12;
  else if (prazo) score += 6;
  score = Math.min(score, 100);

  let temperatura = "Frio";
  let tempClass = "temp-cold";
  if (hotSignal) {
    temperatura = "Quente";
    tempClass = "temp-hot";
  } else if (prazo.includes("mes") || prazo.includes("45") || prazo.includes("60")) {
    temperatura = "Morno";
    tempClass = "temp-warm";
  }

  return { score, temperatura, tempClass, oportunidade: hotSignal ? "Alta" : "Normal" };
}

function renderLeadsQualifiedTable() {
  if (!ui.leadsQualifiedTableBody) return;
  const rows = filterLeadsRows();
  const accountRows = filterAccountRows();
  const campaignRows = filterCampaignRows(accountRows);
  const leadsInsights = campaignRows.reduce((acc, r) => acc + actionValue(r.actions, LEADS_FORM_ACTION), 0);
  if (!rows.length) {
    ui.leadsQualifiedTableBody.innerHTML = "";
    ui.leadsQualifiedEmpty?.classList.remove("hidden");
    if (ui.leadsListMeta) ui.leadsListMeta.textContent = `Leads (Form) Insights: ${fmt.int(leadsInsights)} | Leads na lista: 0`;
    return;
  }
  ui.leadsQualifiedEmpty?.classList.add("hidden");
  const uniqueListLeads = new Set(rows.map((r) => String(r.lead_uid || `${r.email || ""}_${r.created_time || ""}`))).size;
  if (ui.leadsListMeta) {
    ui.leadsListMeta.textContent = `Leads (Form) Insights: ${fmt.int(leadsInsights)} | Leads na lista: ${fmt.int(uniqueListLeads)}`;
  }

  const list = [...rows].map((r) => ({ row: r, eval: classifyLeadFromAnswers(r) }));
  const sourceIndex = buildLeadSourceIndex(rows);
  const tempRank = { Quente: 3, Morno: 2, Frio: 1 };
  const dir = state.leadsSortDir === "asc" ? 1 : -1;
  list.sort((a, b) => {
    const by = state.leadsSortBy;
    if (by === "score") return (num(a.eval.score) - num(b.eval.score)) * dir;
    if (by === "temperatura") return ((tempRank[a.eval.temperatura] || 0) - (tempRank[b.eval.temperatura] || 0)) * dir;
    if (by === "tag") {
      const at = tagsForLead(a.row, sourceIndex).map((x) => x.label).join(" | ");
      const bt = tagsForLead(b.row, sourceIndex).map((x) => x.label).join(" | ");
      return at.localeCompare(bt, "pt-BR") * dir;
    }
    const an = String(a.row.nome || a.row.email || a.row.telefone || "");
    const bn = String(b.row.nome || b.row.email || b.row.telefone || "");
    return an.localeCompare(bn, "pt-BR") * dir;
  });
  updateLeadsSortHeaders();

  const toWaLink = (rawPhone) => {
    const digits = String(rawPhone || "").replace(/\D/g, "");
    if (!digits) return "";
    const full = digits.length <= 11 ? `55${digits}` : digits;
    return `https://wa.me/${full}`;
  };

  ui.leadsQualifiedTableBody.innerHTML = list
    .map(({ row, eval: ev }, idx) => {
      const nome = String(row.nome || row.email || row.telefone || "Sem nome");
      const cidade = String(row.cidade_atendimento || "-");
      const phone = String(row.telefone || row.phone_norm || "");
      const wa = toWaLink(phone);
      const form = leadFormAnswers(row);
      const tags = tagsForLead(row, sourceIndex);
      const tagsHtml = tags.map((t) => `<span class="tag-chip ${t.className}">${escapeHtml(t.label)}</span>`).join("");
      const detailId = `lead-detail-${idx}`;
      return `
        <tr class="lead-main-row">
          <td title="${escapeHtml(nome)}">
            <button class="lead-name-btn" type="button" data-target="${detailId}">
              ${escapeHtml(nome)}
            </button>
          </td>
          <td><span class="temp-badge ${ev.tempClass}">${ev.temperatura}</span></td>
          <td class="right">${fmt.int(ev.score)}</td>
          <td><div class="tag-list">${tagsHtml}</div></td>
        </tr>
        <tr id="${detailId}" class="lead-detail-row hidden">
          <td colspan="4">
            <div class="lead-detail">
              <div class="lead-detail-list">
                <span class="lead-city">Cidade: <strong>${escapeHtml(cidade)}</strong></span>
                <span><strong>Faixa carta:</strong> ${escapeHtml(form.faixaCarta || "-")}</span>
                <span><strong>Objetivo:</strong> ${escapeHtml(form.objetivo || "-")}</span>
                <span><strong>Possui lance:</strong> ${escapeHtml(form.lanceDisponivel || "-")}</span>
                <span><strong>Lance/entrada agora:</strong> ${escapeHtml(form.lanceAgora || "-")}</span>
                <span><strong>Prazo:</strong> ${escapeHtml(form.prazo || "-")}</span>
                <span><strong>Modelo FIAT:</strong> ${escapeHtml(form.modeloFiat || "-")}</span>
                <span><strong>FIAT quando:</strong> ${escapeHtml(form.fiatQuando || "-")}</span>
                <span><strong>FIAT até 30 dias:</strong> ${escapeHtml(form.fiatAte30 || "-")}</span>
                <span><strong>CPF:</strong> ${String(form.cpf || "").replace(/\D/g, "").length >= 11 ? "Preenchido" : "Não preenchido"}</span>
              </div>
              <div>
                ${
                  wa
                    ? `<a class="wa-link" href="${wa}" target="_blank" rel="noopener noreferrer" title="Conversar no WhatsApp">
                       <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
                         <path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.71 1.916.81 2.049c.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232"/>
                       </svg>
                       <span>WhatsApp</span>
                     </a>`
                    : `<span class="muted-line">WhatsApp indisponível</span>`
                }
              </div>
            </div>
          </td>
        </tr>`;
    })
    .join("");

  ui.leadsQualifiedTableBody.querySelectorAll(".lead-name-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-target");
      if (!target) return;
      const row = document.getElementById(target);
      if (!row) return;
      row.classList.toggle("hidden");
    });
  });
}

function renderLeadsChart(cRows) {
  if (!ui.leadGranularity || !ui.leadsChart) return;
  const gran = ui.leadGranularity.value;
  const s = groupSeries(cRows, gran, "leads");
  drawSingleSeries(ui.leadsChart, s.map((x) => x.value), "#20b486", gran === "month" ? "bar" : "line");
}

function renderCostChart(cRows) {
  const gran = ui.costGranularity.value;
  const s = groupSeries(cRows, gran, "cost");
  drawSingleSeries(ui.costChart, s.map((x) => x.value), "#4b67f2", gran === "month" ? "bar" : "line");
}

function renderFunnel(t) {
  if (!ui.funnelStages) return;
  const metricHelp = {
    "Lead": "Lead: contato captado por formulário (Lead Form) no período selecionado.",
    "MQL": "MQL: lead qualificado por marketing, com sinais de interesse/fit para avançar no funil.",
    "SQL": "SQL: lead qualificado para vendas, com maior prontidão comercial.",
    "Oportunidade": "Oportunidade: lead com chance real de fechamento (ex.: sinal financeiro/comercial).",
    "Cliente": "Cliente: oportunidade que foi convertida em venda/fechamento.",
    "Visitante (Impressões)": "Visitante por Impressões: total de impressões dos anúncios no período.",
    "Visitante (Alcance)": "Visitante por Alcance: total de pessoas alcançadas no período.",
    "Visitante (Cliques)": "Visitante por Cliques: total de cliques no período.",
  };
  const leadRows = filterLeadsRows();
  const uniqueMap = new Map();
  for (const r of leadRows) {
    const key = String(r.lead_uid || r.contact_key || r.email_norm || r.phone_norm || `${r.email || ""}_${r.created_time || ""}`);
    const prev = uniqueMap.get(key);
    const ts = String(r.created_time || "");
    if (!prev || ts > String(prev.created_time || "")) uniqueMap.set(key, r);
  }
  const uniqueLeads = [...uniqueMap.values()];
  const leadCount = Math.max(0, Math.round(num(t.leads)));

  let mqlCount = 0;
  let sqlCount = 0;
  let oppCount = 0;
  let clientCount = 0;

  for (const row of uniqueLeads) {
    const ev = classifyLeadFromAnswers(row);
    const status = normalizeText(row.lead_status);
    const clienteSignal =
      status.includes("cliente") ||
      status.includes("converted") ||
      status.includes("ganho") ||
      status.includes("closed") ||
      status.includes("sale");

    if (ev.score >= 12) mqlCount += 1;
    if (ev.temperatura === "Quente") sqlCount += 1;
    if (ev.oportunidade === "Alta") oppCount += 1;
    if (clienteSignal) clientCount += 1;
  }

  const sampleSize = uniqueLeads.length;
  if (leadCount > 0 && sampleSize > 0) {
    const mqlRatio = safeDiv(mqlCount, sampleSize);
    const sqlRatio = safeDiv(sqlCount, sampleSize);
    const oppRatio = safeDiv(oppCount, sampleSize);
    const clientRatio = safeDiv(clientCount, sampleSize);

    mqlCount = Math.round(leadCount * mqlRatio);
    sqlCount = Math.round(leadCount * sqlRatio);
    oppCount = Math.round(leadCount * oppRatio);
    clientCount = Math.round(leadCount * clientRatio);
  } else if (leadCount === 0) {
    mqlCount = 0;
    sqlCount = 0;
    oppCount = 0;
    clientCount = 0;
  }

  const visitorMetric = state.funnelVisitorMetric || "impressions";
  const visitorLabel =
    visitorMetric === "reach" ? "Visitante (Alcance)" : visitorMetric === "clicks" ? "Visitante (Cliques)" : "Visitante (Impressões)";
  const visitorValue = visitorMetric === "reach" ? t.reach : visitorMetric === "clicks" ? t.clicks : t.impressions;

  mqlCount = Math.min(mqlCount, leadCount);
  sqlCount = Math.min(sqlCount, mqlCount);
  oppCount = Math.min(oppCount, sqlCount);
  clientCount = Math.min(clientCount, oppCount);

  const stages = [
    { label: visitorLabel, value: visitorValue, color: "vis" },
    { label: "Lead", value: leadCount, color: "lead" },
    { label: "MQL", value: mqlCount, color: "mql" },
    { label: "SQL", value: sqlCount, color: "sql" },
    { label: "Oportunidade", value: oppCount, color: "opp" },
    { label: "Cliente", value: clientCount, color: "cli" },
  ];

  ui.funnelStages.innerHTML = stages
    .map((s, idx) => {
      const prev = idx > 0 ? stages[idx - 1].value : 0;
      const rate = idx > 0 ? safeDiv(s.value, prev) : 0;
      const note = idx === 0 ? "Base do funil" : `${fmt.pct(rate)} da etapa anterior`;
      const helpText = metricHelp[s.label] || "Métrica do funil de conversão.";
      return `
      <article class="funnel-card funnel-${s.color}">
        <h3>
          ${s.label}
          <span class="metric-help" title="${escapeHtml(helpText)}" aria-label="${escapeHtml(helpText)}" tabindex="0">?</span>
        </h3>
        <p>${fmt.int(s.value)}</p>
        <span class="funnel-note">${note}</span>
      </article>`;
    })
    .join("");
}

function refreshChartCampaignFilter() {
  const base = filterAccountRows();
  const accounts = new Set(base.map((r) => r.ad_account_id));
  const days = new Set(base.map((r) => r.date));
  const rows = state.campaignsRaw.filter((r) => accounts.has(r.ad_account_id) && days.has(r.date_start));
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.campaign_id)) map.set(r.campaign_id, r.campaign_name || r.campaign_id);
  }
  const opts = [...map.entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  ui.chartCampaignFilter.innerHTML = `<option value=\"all\">Todas as campanhas</option>${opts
    .map(([id, name]) => `<option value=\"${id}\">${String(name).slice(0, 60)}</option>`)
    .join("")}`;
  if (![...map.keys(), "all"].includes(state.selectedCampaign)) {
    state.selectedCampaign = "all";
  }
  ui.chartCampaignFilter.value = state.selectedCampaign;
}

function refreshChartAdsetFilter() {
  const base = filterAccountRows();
  const accounts = new Set(base.map((r) => r.ad_account_id));
  const days = new Set(base.map((r) => r.date));
  let rows = state.campaignsRaw.filter((r) => accounts.has(r.ad_account_id) && days.has(r.date_start));
  if (state.selectedCampaign !== "all") {
    rows = rows.filter((r) => r.campaign_id === state.selectedCampaign);
  }

  const map = new Map();
  for (const r of rows) {
    if (!r.adset_id) continue;
    if (!map.has(r.adset_id)) map.set(r.adset_id, r.adset_name || r.adset_id);
  }
  const opts = [...map.entries()].sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  ui.chartAdsetFilter.innerHTML = `<option value=\"all\">Todos os conjuntos</option>${opts
    .map(([id, name]) => `<option value=\"${id}\">${String(name).slice(0, 60)}</option>`)
    .join("")}`;
  if (![...map.keys(), "all"].includes(state.selectedAdset)) {
    state.selectedAdset = "all";
  }
  ui.chartAdsetFilter.value = state.selectedAdset;
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawOverviewMainChart(canvas, series) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(canvas.clientWidth, 320);
  const height = Math.max(canvas.clientHeight, 120);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const styles = getComputedStyle(document.body);
  const line = styles.getPropertyValue("--line").trim() || "#e9eef6";
  const text = styles.getPropertyValue("--text").trim() || "#0f172a";
  const muted = styles.getPropertyValue("--muted").trim() || "#6b7280";
  const surface = styles.getPropertyValue("--surface").trim() || "#ffffff";
  const dark = document.body.getAttribute("data-theme") === "dark";
  const pad = { left: 54, right: 44, top: 30, bottom: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  if (!series.length || plotW <= 0 || plotH <= 0) return;

  const maxSpend = Math.max(...series.map((r) => r.spend), 1);
  const maxRes = Math.max(...series.map((r) => r.leads), ...series.map((r) => r.convs), 1);
  const step = plotW / Math.max(series.length, 1);
  const barW = Math.max(8, Math.min(step * 0.52, 34));

  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const y = pad.top + (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
    ctx.font = "10px Manrope";
    ctx.fillStyle = muted;
    ctx.textAlign = "right";
    ctx.fillText(new Intl.NumberFormat("pt-BR", {notation: "compact", maximumFractionDigits: 1}).format(maxSpend * (1 - i / 4)), pad.left - 8, y + 3);
    ctx.textAlign = "left";
    ctx.fillText(Math.round(maxRes * (1 - i / 4)).toString(), width - pad.right + 8, y + 3);
  }

  series.forEach((row, i) => {
    const x = pad.left + i * step + step / 2;
    const h = (row.spend / maxSpend) * plotH;
    const y = pad.top + plotH - h;
    const grad = ctx.createLinearGradient(0, y, 0, pad.top + plotH);
    grad.addColorStop(0, dark ? "rgba(160,167,177,.55)" : "rgba(80,91,107,.55)");
    grad.addColorStop(1, dark ? "rgba(160,167,177,.12)" : "rgba(80,91,107,.12)");
    ctx.fillStyle = grad;
    roundRect(ctx, x - barW / 2, y, barW, h, 7);
    ctx.fill();
  });

  function point(row, i, field) {
    const x = pad.left + i * step + step / 2;
    const y = pad.top + plotH - (row[field] / maxRes) * plotH;
    return { x, y };
  }

  function drawLine(field, color) {
    ctx.beginPath();
    series.forEach((row, i) => {
      const p = point(row, i, field);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();

    series.forEach((row, i) => {
      const p = point(row, i, field);
      ctx.beginPath();
      ctx.fillStyle = surface;
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.stroke();
    });
  }

  drawLine("leads", dark ? "#f1f2f4" : "#202833");
  drawLine("convs", dark ? "#63cba4" : "#19764f");

  const tickCount = Math.min(series.length, width < 800 ? 4 : 7);
  ctx.font = "11px Manrope";
  ctx.fillStyle = muted;
  ctx.textAlign = "center";
  for (let i = 0; i < tickCount; i += 1) {
    const idx = Math.round((i * (series.length - 1)) / Math.max(tickCount - 1, 1));
    const x = pad.left + idx * step + step / 2;
    const d = series[idx].date;
    ctx.fillText(`${d.slice(8, 10)}/${d.slice(5, 7)}`, x, height - 14);
  }

  ctx.textAlign = "left";
  ctx.fillStyle = text;
  ctx.font = "700 12px Manrope";
  ctx.fillText("Investimento", pad.left, 18);
  ctx.fillStyle = muted;
  ctx.fillText("Leads e conversas", width - 150, 18);
}

function sparklineSvg(values) {
  const clean = values.map(num);
  if (clean.length < 2) return "";
  const min = Math.min(...clean);
  const max = Math.max(...clean);
  const points = clean
    .map((value, index) => {
      const x = (index / (clean.length - 1)) * 100;
      const y = 28 - safeDiv(value - min, max - min || 1) * 22;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return `<svg class="metric-sparkline" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}"/></svg>`;
}

function recommendationFor(row, medianCost, medianResults) {
  if (row.resultados === 0 && row.gastos > 0) return { tone: "risk", label: "Revisar", detail: "Investimento sem resultado" };
  if (medianCost > 0 && row.cpl > medianCost * 1.25) return { tone: "risk", label: "Reduzir", detail: "Custo acima da mediana" };
  if (row.resultados >= Math.max(1, medianResults) && (!medianCost || row.cpl <= medianCost * 0.9)) {
    return { tone: "gain", label: "Aumentar", detail: "Volume eficiente" };
  }
  if (row.frequency > 3.5) return { tone: "attention", label: "Renovar", detail: "Frequência elevada" };
  return { tone: "stable", label: "Manter", detail: "Dentro da faixa atual" };
}

function buildOperationalAlerts(campaignRows, prevTotals = null) {
  const rows = buildCampaignPerformanceRows(campaignRows).filter((row) => row.gastos > 0);
  const costs = rows.map((row) => row.cpl).filter((value) => value > 0).sort((a, b) => a - b);
  const results = rows.map((row) => row.resultados).filter((value) => value > 0).sort((a, b) => a - b);
  const medianCost = percentile(costs, 0.5);
  const medianResults = percentile(results, 0.5);
  const alerts = [];

  const noResult = rows.filter((row) => row.resultados === 0).sort((a, b) => b.gastos - a.gastos);
  const highCost = rows.filter((row) => medianCost > 0 && row.cpl > medianCost * 1.25).sort((a, b) => b.cpl - a.cpl);
  const highFrequency = rows.filter((row) => row.frequency > 3.5).sort((a, b) => b.frequency - a.frequency);
  const scale = rows.filter((row) => row.resultados >= Math.max(1, medianResults) && (!medianCost || row.cpl <= medianCost * 0.9));

  if (noResult.length) alerts.push({ tone: "risk", title: "Investimento sem resultado", count: noResult.length, entity: "campanhas", detail: `${fmt.money(noResult.reduce((sum, row) => sum + row.gastos, 0))} investidos nessas campanhas.` });
  if (highCost.length) alerts.push({ tone: "risk", title: "Custo por resultado acima da referência", count: highCost.length, entity: "campanhas", detail: `Referência do período: ${fmt.money(medianCost)}.` });
  if (highFrequency.length) alerts.push({ tone: "attention", title: "Frequência acima do recomendado", count: highFrequency.length, entity: "campanhas", detail: "Considere renovar criativos ou ampliar o público." });
  if (prevTotals) {
    const current = aggregate(campaignRows, filterAccountRows());
    const resultDelta = pctDelta(totalResultados(current.leads, current.conversas), prevTotals.resultados || 0);
    if (resultDelta !== null && resultDelta < -0.1) alerts.push({ tone: "attention", title: "Queda no volume de resultados", count: Math.abs(resultDelta), entity: "comparação", detail: `${Math.abs(resultDelta * 100).toFixed(1).replace(".", ",")}% abaixo do período anterior.` });
  }
  if (scale.length) alerts.push({ tone: "gain", title: "Oportunidades de escala identificadas", count: scale.length, entity: "campanhas", detail: "Bom volume com custo abaixo da mediana." });

  return { alerts, medianCost, medianResults };
}

function alertIcon(tone) {
  if (tone === "gain") return '<svg viewBox="0 0 24 24"><path d="m5 16 5-5 3 3 6-7"/><path d="M15 7h4v4"/></svg>';
  if (tone === "attention") return '<svg viewBox="0 0 24 24"><path d="M12 4 3 20h18Z"/><path d="M12 9v5m0 3h.01"/></svg>';
  return '<svg viewBox="0 0 24 24"><path d="m5 18 5-6 4 3 5-9"/><path d="M15 6h4v4"/></svg>';
}

function renderAlertItems(target, alerts, compact = false) {
  if (!target) return;
  target.innerHTML = alerts.length
    ? alerts.map((alert) => `<div class="alert-item ${alert.tone}"><span class="alert-item-icon">${alertIcon(alert.tone)}</span><div><strong>${escapeHtml(alert.title)}</strong><span>${typeof alert.count === "number" && alert.entity !== "comparação" ? `${fmt.int(alert.count)} ${alert.entity}` : escapeHtml(alert.detail)}</span>${compact ? "" : `<small>${escapeHtml(alert.detail)}</small>`}</div><span class="alert-arrow">›</span></div>`).join("")
    : '<div class="empty-state"><strong>Nenhum alerta crítico</strong><span>Os indicadores disponíveis estão dentro das referências do período.</span></div>';
}

function renderOverviewDashboard(campaignRows, accountRows, prevMonthAccountRows = [], prevTotals = null) {
  const daily = buildDailySeries(campaignRows);
  const totals = aggregate(campaignRows, accountRows);
  const companyGroups = new Map();
  for (const row of campaignRows) {
    const key = String(row.ad_account_id || "");
    if (!companyGroups.has(key)) companyGroups.set(key, []);
    companyGroups.get(key).push(row);
  }
  window.MediaWorkspace?.update({
    totals, daily,
    companies: [...companyGroups].map(([id, rows]) => ({
      id, name: state.accountMap.get(id)?.account_name || id || "Conta sem identificação",
      ...aggregate(rows, []),
    })),
  });
  const resultTotal = totalResultados(totals.leads, totals.conversas);
  const resultDelta = pctDelta(resultTotal, prevTotals?.resultados ?? 0);
  const costDelta = pctDelta(totals.cpl, prevTotals?.cpl ?? 0);
  const spendDelta = pctDelta(totals.gastos, prevTotals?.gastos ?? 0);
  const hasComparison = Boolean(prevTotals?.gastos || prevTotals?.resultados);

  let health = "neutral";
  let healthTitle = "Performance sem base comparativa";
  let healthCopy = "Os indicadores abaixo representam somente o período selecionado.";
  if (hasComparison) {
    if (resultDelta !== null && resultDelta >= 0 && (costDelta === null || costDelta <= 0.05)) {
      health = "good";
      healthTitle = "Performance boa";
    } else if ((resultDelta !== null && resultDelta < -0.1) || (costDelta !== null && costDelta > 0.15)) {
      health = "risk";
      healthTitle = "Performance exige atenção";
    } else {
      health = "attention";
      healthTitle = "Performance estável";
    }

    const resultText = resultDelta === null
      ? "resultados sem base"
      : `resultados ${resultDelta >= 0 ? "subiram" : "caíram"} ${Math.abs(resultDelta * 100).toFixed(1).replace(".", ",")}%`;
    const costText = costDelta === null
      ? "custo sem base"
      : `custo por resultado ${costDelta <= 0 ? "caiu" : "subiu"} ${Math.abs(costDelta * 100).toFixed(1).replace(".", ",")}%`;
    healthCopy = `${resultText}; ${costText} versus o período anterior.`;
  }

  if (ui.overviewHealthPanel) ui.overviewHealthPanel.dataset.health = health;
  if (ui.overviewHealthTitle) ui.overviewHealthTitle.textContent = healthTitle;
  if (ui.overviewHealthCopy) ui.overviewHealthCopy.textContent = healthCopy;

  if (ui.overviewPeriodSummary) {
    const start = state.startDate ? new Date(`${state.startDate}T00:00:00`).toLocaleDateString("pt-BR") : "-";
    const end = state.endDate ? new Date(`${state.endDate}T00:00:00`).toLocaleDateString("pt-BR") : "-";
    ui.overviewPeriodSummary.textContent = `${start} - ${end}`;
  }

  if (!daily.length) {
    ui.overviewMainEmpty?.classList.remove("hidden");
    const ctx = ui.overviewMainChart?.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, ui.overviewMainChart.width, ui.overviewMainChart.height);
  } else {
    ui.overviewMainEmpty?.classList.add("hidden");
    drawOverviewMainChart(ui.overviewMainChart, daily);
  }

  if (ui.overviewExecutiveSummary) {
    const cards = [
      { label: "Investimento", value: fmt.money(totals.gastos), delta: spendDelta, inverse: false, neutral: true, icon: "$", trend: daily.map((row) => row.spend) },
      { label: "Resultados", value: fmt.int(resultTotal), delta: resultDelta, inverse: false, icon: "↗", trend: daily.map((row) => row.leads + row.convs) },
      { label: "Custo por resultado", value: totals.cpl ? fmt.money(totals.cpl) : "-", delta: costDelta, inverse: true, icon: "÷", trend: daily.map((row) => safeDiv(row.spend, row.leads + row.convs)) },
    ];
    ui.overviewExecutiveSummary.innerHTML = cards
      .map(
        (c) => {
          const isPositive = c.delta !== null && (c.inverse ? c.delta <= 0 : c.delta >= 0);
          const deltaClass = c.neutral || c.delta === null ? "neutral" : isPositive ? "positive" : "negative";
          return `
        <article class="overview-kpi-card overview-summary-item">
          <span class="overview-kpi-symbol">${c.icon}</span>
          <span class="overview-kpi-label">${c.label}</span>
          <strong>${c.value}</strong>
          <small class="overview-metric-delta ${deltaClass}">${fmtDelta(c.delta)}</small>
          ${sparklineSvg(c.trend)}
        </article>`;
        },
      )
      .join("");
  }

  if (ui.overviewMixBars) {
    ui.overviewMixBars.innerHTML = [
      { label: "Leads de formulário", value: totals.leads },
      { label: "Conversas iniciadas", value: totals.conversas },
    ]
      .map(
        (r) => `
        <div class="overview-result-item">
          <span>${r.label}</span>
          <strong>${fmt.int(r.value)}</strong>
        </div>`,
      )
      .join("");
  }

  const campaignPerformance = buildCampaignPerformanceRows(campaignRows).filter((row) => row.gastos > 0);
  const positiveCosts = campaignPerformance.map((row) => row.cpl).filter((value) => value > 0).sort((a, b) => a - b);
  const positiveResults = campaignPerformance.map((row) => row.resultados).filter((value) => value > 0).sort((a, b) => a - b);
  const medianCost = percentile(positiveCosts, 0.5);
  const medianResults = percentile(positiveResults, 0.5);

  const reduce = campaignPerformance
    .filter((row) => row.resultados === 0 || (medianCost > 0 && row.cpl > medianCost * 1.25))
    .sort((a, b) => b.gastos - a.gastos);
  const reduceIds = new Set(reduce.map((row) => row.campaign_id));
  const scale = campaignPerformance
    .filter((row) => !reduceIds.has(row.campaign_id) && row.resultados >= Math.max(1, medianResults) && (!medianCost || row.cpl <= medianCost * 0.9))
    .sort((a, b) => b.resultados - a.resultados || a.cpl - b.cpl);
  const scaleIds = new Set(scale.map((row) => row.campaign_id));
  const hold = campaignPerformance
    .filter((row) => !reduceIds.has(row.campaign_id) && !scaleIds.has(row.campaign_id))
    .sort((a, b) => b.resultados - a.resultados || b.gastos - a.gastos);

  const renderActionList = (target, rows) => {
    if (!target) return;
    target.innerHTML = rows.length
      ? rows.slice(0, 4).map((row) => `
          <div class="overview-action-item">
            <strong title="${escapeHtml(row.campaign_name)}">${escapeHtml(compactCompanyName(row.campaign_name, 28))}</strong>
            <span>${fmt.int(row.resultados)} resultados · ${row.cpl ? fmt.money(row.cpl) : "sem custo"}</span>
          </div>`).join("")
      : `<p class="overview-action-empty">Nenhuma campanha neste sinal.</p>`;
  };

  renderActionList(ui.overviewActionScale, scale);
  renderActionList(ui.overviewActionHold, hold);
  renderActionList(ui.overviewActionReduce, reduce);

  if (ui.overviewCompanyRank) {
    const companies = buildCompanyInvestmentRows(accountRows, prevMonthAccountRows).slice(0, 3);
    ui.overviewCompanyRank.innerHTML = companies.length
      ? companies
          .map(
            (r) => `
            <div class="overview-rank-row overview-company-row">
              <span class="rank-title" title="${escapeHtml(r.account_name)}">${escapeHtml(compactCompanyName(r.account_name, 32))}</span>
              <strong>${fmt.money(r.investimento)}</strong>
            </div>`,
          )
          .join("")
      : `<p class="muted-line">Sem empresas para exibir.</p>`;
  }

  if (ui.overviewCampaignRank) {
    const campaigns = campaignPerformance
      .sort((a, b) => b.resultados - a.resultados || b.gastos - a.gastos)
      .slice(0, 5);
    ui.overviewCampaignRank.innerHTML = campaigns.length
      ? campaigns
          .map(
            (r, idx) => `
            <div class="overview-rank-row">
              <span class="rank-index">${idx + 1}</span>
              <span class="rank-title" title="${escapeHtml(r.campaign_name)}">${escapeHtml(compactCompanyName(r.campaign_name, 42))}</span>
              <span class="overview-rank-metric"><strong>${fmt.int(r.resultados)}</strong><small>${r.cpl ? fmt.money(r.cpl) : "-"}</small></span>
            </div>`,
          )
          .join("")
      : `<p class="muted-line">Sem campanhas para exibir.</p>`;
  }

  const operational = buildOperationalAlerts(campaignRows, prevTotals);
  renderAlertItems(ui.overviewAlertList, operational.alerts.slice(0, 5), true);

  if (ui.overviewCampaignTableBody) {
    const rows = campaignPerformance.slice(0, 5);
    ui.overviewCampaignTableBody.innerHTML = rows.length
      ? rows.map((row) => {
          const recommendation = recommendationFor(row, operational.medianCost, operational.medianResults);
          return `<tr><td><span class="entity-name"><i class="status-dot ${recommendation.tone}"></i>${escapeHtml(row.campaign_name)}</span></td><td class="right">${fmt.money(row.gastos)}</td><td class="right">${fmt.int(row.resultados)}</td><td class="right">${row.cpl ? fmt.money(row.cpl) : "-"}</td><td class="right">${fmt.pct(safeDiv(row.clicks, row.impressions))}</td><td><span class="recommendation ${recommendation.tone}">${escapeHtml(recommendation.label)}</span></td></tr>`;
        }).join("")
      : '<tr><td colspan="6" class="empty-cell">Sem campanhas para o período selecionado.</td></tr>';
    if (ui.overviewCampaignMeta) ui.overviewCampaignMeta.textContent = `${campaignPerformance.length} campanhas com investimento no período.`;
  }
}

function renderAdsetTable(campaignRows) {
  if (!ui.adsetTableBody) return;
  const rows = buildAdsetPerformanceRows(campaignRows);
  const costs = rows.map((row) => row.cpl).filter((value) => value > 0).sort((a, b) => a - b);
  const results = rows.map((row) => row.resultados).filter((value) => value > 0).sort((a, b) => a - b);
  const medianCost = percentile(costs, 0.5);
  const medianResults = percentile(results, 0.5);
  ui.adsetTableEmpty?.classList.toggle("hidden", rows.length > 0);
  ui.adsetTableBody.innerHTML = rows.slice(0, 100).map((row) => {
    const recommendation = recommendationFor(row, medianCost, medianResults);
    return `<tr><td>${escapeHtml(row.adset_name)}</td><td class="right">${fmt.money(row.gastos)}</td><td class="right">${fmt.int(row.resultados)}</td><td class="right">${row.cpl ? fmt.money(row.cpl) : "-"}</td><td class="right">${fmt.int(row.reach)}</td><td class="right">${row.frequency.toFixed(2).replace(".", ",")}</td><td><span class="diagnostic ${recommendation.tone}">${escapeHtml(recommendation.detail)}</span></td></tr>`;
  }).join("");
  if (ui.adsetTableMeta) ui.adsetTableMeta.textContent = `${rows.length} conjuntos encontrados`;
}

function renderAdsTable(campaignRows) {
  if (!ui.adsTableBody) return;
  const rows = buildAdPerformanceRows(campaignRows);
  const costs = rows.map((row) => row.cpl).filter((value) => value > 0).sort((a, b) => a - b);
  const results = rows.map((row) => row.resultados).filter((value) => value > 0).sort((a, b) => a - b);
  const medianCost = percentile(costs, 0.5);
  const medianResults = percentile(results, 0.5);
  ui.adsTableEmpty?.classList.toggle("hidden", rows.length > 0);
  ui.adsTableBody.innerHTML = rows.slice(0, 120).map((row) => {
    const recommendation = recommendationFor(row, medianCost, medianResults);
    const image = row.image_url ? `<img class="entity-thumb" src="${escapeHtml(row.image_url)}" alt="" loading="lazy"/>` : '<span class="entity-thumb empty">—</span>';
    return `<tr><td>${image}</td><td>${escapeHtml(row.ad_name)}</td><td>${escapeHtml(row.campaign_name)}</td><td>${escapeHtml(row.adset_name)}</td><td class="right">${fmt.money(row.gastos)}</td><td class="right">${fmt.int(row.resultados)}</td><td class="right">${row.cpl ? fmt.money(row.cpl) : "-"}</td><td><span class="diagnostic ${recommendation.tone}">${escapeHtml(recommendation.detail)}</span></td></tr>`;
  }).join("");
  if (ui.adsTableMeta) ui.adsTableMeta.textContent = `${rows.length} anúncios encontrados`;
}

function renderAlerts(campaignRows, prevTotals) {
  const operational = buildOperationalAlerts(campaignRows, prevTotals);
  renderAlertItems(ui.alertsFullList, operational.alerts, false);
  if (ui.alertsSummary) {
    const counts = [
      { label: "Críticos", value: operational.alerts.filter((alert) => alert.tone === "risk").length, tone: "risk" },
      { label: "Atenção", value: operational.alerts.filter((alert) => alert.tone === "attention").length, tone: "attention" },
      { label: "Oportunidades", value: operational.alerts.filter((alert) => alert.tone === "gain").length, tone: "gain" },
    ];
    ui.alertsSummary.innerHTML = counts.map((item) => `<article class="alert-summary-card ${item.tone}"><span>${item.label}</span><strong>${fmt.int(item.value)}</strong><small>sinais ativos</small></article>`).join("");
  }
}

function renderSettings(accountRows) {
  if (ui.settingsAccountCount) ui.settingsAccountCount.textContent = fmt.int(state.accountOptions.length || state.accountIds.length);
  if (ui.settingsDataRange) ui.settingsDataRange.textContent = state.startDate && state.endDate ? `${new Date(`${state.startDate}T00:00:00`).toLocaleDateString("pt-BR")} — ${new Date(`${state.endDate}T00:00:00`).toLocaleDateString("pt-BR")}` : "Não definido";
  if (ui.settingsPipelineStatus) {
    const status = state.pipelineStatus?.status;
    ui.settingsPipelineStatus.textContent = status === "ok" ? "Atualizado" : status === "error" ? "Com erro" : "Indisponível";
  }
}

function render() {
  if (ui.kpiGrid) {
    ui.kpiGrid.classList.add("hidden");
  }

  const accountRows = filterAccountRows();
  const prevRange = previousPeriodRange(state.startDate, state.endDate);
  const prevAccountRows = filterAccountRowsByRange(prevRange.start, prevRange.end);
  const refDate = state.endDate || state.startDate;
  const prevMonth = previousMonthBounds(refDate);
  const prevMonthAccountRows = filterAccountRowsByRange(prevMonth.start, prevMonth.end);
  refreshChartCampaignFilter();
  refreshChartAdsetFilter();
  refreshLeadsTagFilter();
  refreshLeadsCampaignFilter();
  const campaignRows = filterCampaignRows(accountRows);
  const prevCampaignRows = filterCampaignRows(prevAccountRows);
  const totals = aggregate(campaignRows, accountRows);
  const prevTotals = aggregate(prevCampaignRows, prevAccountRows);

  renderKpis(totals, prevTotals);
  renderOverviewDashboard(campaignRows, accountRows, prevMonthAccountRows, prevTotals);
  renderDailyCombo(campaignRows);
  renderCampaignPerformanceTable(campaignRows);
  renderAdsetTable(campaignRows);
  renderAdsTable(campaignRows);
  renderCompanySpendTable(accountRows, prevMonthAccountRows);
  renderAgeIntelligence(accountRows);
  renderMacroTable(campaignRows);
  renderLeadsAnswerCards();
  renderLeadsQualifiedTable();
  renderLeadsChart(campaignRows);
  renderFunnel(totals);
  renderAlerts(campaignRows, prevTotals);
  renderSettings(accountRows);
}

async function boot() {
  try {
    const [accountsRaw, campaignsRaw, campaignAgeRaw, accountsDim, leadsRaw, pipelineStatus, accountRules] = await Promise.all([
      loadCsv(accountCsvPath),
      loadCsv(campaignCsvPath),
      loadCsv(campaignAgeCsvPath, true),
      loadCsv(accountsDimCsvPath, true),
      loadCsv(leadsEnrichedCsvPath, true),
      loadJson(pipelineStatusPath, true),
      loadJson("/api/account-rules"),
    ]);

    state.accountRules = accountRules;
    const filtered = applyAccountBlocklist(accountsRaw, campaignsRaw, accountsDim, leadsRaw, campaignAgeRaw);
    state.accountsRaw = filtered.accountsRaw;
    state.campaignsRaw = filtered.campaignsRaw;
    state.campaignAgeRaw = filtered.campaignAgeRaw;
    state.accountsDim = filtered.accountsDim;
    state.leadsRaw = filtered.leadsRaw;
    state.pipelineStatus = pipelineStatus;

    buildAccountMap();
    buildAdImageIndex();
    window.MonthlyCreatives.mount(document.getElementById("monthlyCreativesReport"), {
      rows: state.campaignsRaw,
      accounts: state.accountMap,
    });
    initTheme();
    initFullscreen();
    await initAuthControls();
    initTabs();
    window.MediaWorkspace?.init(render);
    applyTabPermissions();
    initAdminPanel();
    initMobileMenu();
    initAccountMultiPicker();
    initAiAssistant();
    initFilters();
    applyRangePreset();
    renderPipelineStatusBadge();
    render();
    window.addEventListener("resize", () => {
      if (window.innerWidth > 900) {
        ui.appShell?.classList.remove("menu-open");
      } else {
        ui.appShell?.classList.remove("sidebar-hidden");
      }
      render();
    });
  } catch (err) {
    ui.errorBox.classList.remove("hidden");
    ui.errorBox.textContent = `${err.message}. Rode: python -m src.app.secure_bi_server --host 127.0.0.1 --port 5500 e abra /web/index.html`;
  }
}

boot();


