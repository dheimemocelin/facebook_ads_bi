const accountCsvPath = "../data/gold/exports/fact_account_daily.csv";
const campaignCsvPath = "../data/gold/exports/fact_campaign_daily.csv";
const accountsDimCsvPath = "../data/gold/exports/dim_adaccounts.csv";
const leadsEnrichedCsvPath = "../data/gold/exports/leads_consorcio_enriched.csv";
const GROQ_CHAT_ENDPOINT = "http://localhost:8001/api/groq/chat";
const CACHE_BUSTER = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const LEADS_FORM_ACTION = "onsite_conversion.lead_grouped";
const MESSAGING_STARTED_ACTION = "onsite_conversion.messaging_conversation_started_7d";
const MESSAGING_ACTION_PRIMARY = "onsite_conversion.total_messaging_connection";
const MESSAGING_ACTION_FALLBACK = "onsite_conversion.messaging_conversation_started_7d";

  const state = {
  accountsRaw: [],
  campaignsRaw: [],
  accountsDim: [],
  accountMap: new Map(),
  selectedAccount: "all",
  selectedCampaign: "all",
  selectedLeadsCampaign: "all",
  selectedAdset: "all",
  rangeDays: "7",
  startDate: "",
  endDate: "",
  activeTab: "overview",
  campaignTableSearch: "",
  campaignTablePage: 1,
  campaignTablePageSize: 12,
  campaignTableViewAll: false,
  campaignTableFilteredRows: [],
  campaignSortBy: "gastos",
  campaignSortDir: "desc",
  macroSortBy: "gastos",
  macroSortDir: "desc",
  leadsSortBy: "score",
  leadsSortDir: "desc",
  accountIds: [],
  funnelVisitorMetric: "impressions",
  allowedTabs: ["overview", "leads", "custos", "macro"],
  currentUserRole: "viewer",
};

const ui = {
  appShell: document.querySelector(".app-shell"),
  menuToggle: document.getElementById("menuToggle"),
  menuOverlay: document.getElementById("menuOverlay"),
  investmentTotalText: document.getElementById("investmentTotalText"),
  accountFilter: document.getElementById("accountFilter"),
  quickAccountFilter: document.getElementById("quickAccountFilter"),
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
  campaignSearch: document.getElementById("campaignSearch"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
  viewAllBtn: document.getElementById("viewAllBtn"),
  campaignPerfTableBody: document.getElementById("campaignPerfTableBody"),
  campaignSortHeaders: document.querySelectorAll(".sortable-th"),
  macroSortHeaders: document.querySelectorAll(".macro-sortable-th"),
  leadsSortHeaders: document.querySelectorAll(".leads-sortable-th"),
  campaignPerfMeta: document.getElementById("campaignPerfMeta"),
  campaignPrevPage: document.getElementById("campaignPrevPage"),
  campaignNextPage: document.getElementById("campaignNextPage"),
  campaignPerfEmpty: document.getElementById("campaignPerfEmpty"),
  macroTableBody: document.getElementById("macroTableBody"),
  macroEmpty: document.getElementById("macroEmpty"),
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
  leadsListMeta: document.getElementById("leadsListMeta"),
  leadGranularity: document.getElementById("leadGranularity"),
  costGranularity: document.getElementById("costGranularity"),
  leadsChart: document.getElementById("leadsChart"),
  costChart: document.getElementById("costChart"),
    funnelStages: document.getElementById("funnelStages"),
    funnelVisitorMetric: document.getElementById("funnelVisitorMetric"),
  themeToggle: document.getElementById("themeToggle"),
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

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const safeDiv = (a, b) => (b ? a / b : 0);

const fmt = {
  money: (v) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v),
  int: (v) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(v),
  pct: (v) => `${(v * 100).toFixed(2)}%`,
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

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function compactAccountName(accountId) {
  const meta = state.accountMap.get(accountId);
  if (!meta) return accountId;

  const base = String(meta.account_name || accountId)
    .split("[")[0]
    .replace(/\s+/g, " ")
    .trim();
  const shortBase = base.length > 30 ? `${base.slice(0, 30)}...` : base;
  const suffix = accountId.replace("act_", "").slice(-6);
  return `${shortBase} (${suffix})`;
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

function applyTheme(theme) {
  const normalized = theme === "dark" ? "dark" : "light";
  document.body.setAttribute("data-theme", normalized);
  localStorage.setItem("bi_theme", normalized);
  ui.themeToggle.textContent = normalized === "dark" ? "☀️" : "🌙";
}

function initTheme() {
  const saved = localStorage.getItem("bi_theme");
  applyTheme(saved || "light");
  ui.themeToggle.addEventListener("click", () => {
    const current = document.body.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
    render();
  });
}

function initAuthControls() {
  const user = window.BIAuth?.currentUser ? window.BIAuth.currentUser() : null;
  if (user?.tabs?.length) {
    state.allowedTabs = user.tabs;
  }
  state.currentUserRole = user?.role || "viewer";
  if (ui.adminBtn) {
    const isAdmin = user && user.role === "admin";
    ui.adminBtn.classList.toggle("hidden", !isAdmin);
    ui.adminBtn.addEventListener("click", () => {
      if (!isAdmin) return;
      state.activeTab = "admin";
      render();
    });
  }
  ui.logoutBtn?.addEventListener("click", () => {
    if (window.BIAuth?.signOut) window.BIAuth.signOut();
    const path = window.location.pathname || "";
    const base = path.slice(0, path.lastIndexOf("/") + 1);
    window.location.replace(`${base}login.html`);
  });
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
  const allTabs = (window.BIAuth?.allowedTabs || ["overview", "leads", "custos", "macro"]).filter((t) => t !== "admin");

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
  ui.tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      if (!state.allowedTabs.includes(tab)) return;
      state.activeTab = tab;
      ui.tabButtons.forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
      ui.panels.forEach((p) => p.classList.toggle("active", p.dataset.panel === tab));
      ui.appShell?.classList.remove("menu-open");
      render();
    });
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

async function askGroq(question) {
  const response = await fetch(GROQ_CHAT_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      history: aiState.history.slice(-8),
    }),
  });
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
  state.accountIds = [...new Set(state.accountsRaw.map((r) => r.ad_account_id))]
    .sort((a, b) => compactAccountName(a).localeCompare(compactAccountName(b), "pt-BR"));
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
    state.selectedAccount = ui.accountFilter.value;
    state.campaignTablePage = 1;
    applyRangePreset();
    if (ui.quickAccountFilter) ui.quickAccountFilter.value = state.selectedAccount;
    render();
  });

  ui.rangeFilter.addEventListener("change", () => {
    state.rangeDays = ui.rangeFilter.value;
    state.campaignTablePage = 1;
    applyRangePreset();
    if (ui.quickRangeFilter) ui.quickRangeFilter.value = state.rangeDays;
    render();
  });

  ui.startDate.addEventListener("change", () => {
    state.rangeDays = "custom";
    ui.rangeFilter.value = "custom";
    if (ui.quickRangeFilter) ui.quickRangeFilter.value = "custom";
    state.startDate = ui.startDate.value;
    state.campaignTablePage = 1;
    if (ui.quickStartDate) ui.quickStartDate.value = state.startDate;
    render();
  });

  ui.endDate.addEventListener("change", () => {
    state.rangeDays = "custom";
    ui.rangeFilter.value = "custom";
    if (ui.quickRangeFilter) ui.quickRangeFilter.value = "custom";
    state.endDate = ui.endDate.value;
    state.campaignTablePage = 1;
    if (ui.quickEndDate) ui.quickEndDate.value = state.endDate;
    render();
  });

  if (ui.quickAccountFilter) {
    ui.quickAccountFilter.addEventListener("change", () => {
      state.selectedAccount = ui.quickAccountFilter.value;
      ui.accountFilter.value = state.selectedAccount;
      state.campaignTablePage = 1;
      applyRangePreset();
      render();
    });
  }
  if (ui.quickRangeFilter) {
    ui.quickRangeFilter.addEventListener("change", () => {
      state.rangeDays = ui.quickRangeFilter.value;
      ui.rangeFilter.value = state.rangeDays;
      state.campaignTablePage = 1;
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
      state.campaignTablePage = 1;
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
      state.campaignTablePage = 1;
      render();
    });
  }

  if (ui.leadGranularity) ui.leadGranularity.addEventListener("change", render);
  ui.costGranularity.addEventListener("change", render);
  ui.chartCampaignFilter.addEventListener("change", () => {
    state.selectedCampaign = ui.chartCampaignFilter.value;
    state.campaignTablePage = 1;
    refreshChartAdsetFilter();
    render();
  });
  ui.chartAdsetFilter.addEventListener("change", () => {
    state.selectedAdset = ui.chartAdsetFilter.value;
    state.campaignTablePage = 1;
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
          <body style="margin:0;padding:20px;font-family:Arial,sans-serif;">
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
  if (ui.campaignSearch) {
    ui.campaignSearch.addEventListener("input", () => {
      state.campaignTableSearch = ui.campaignSearch.value.trim().toLowerCase();
      state.campaignTablePage = 1;
      render();
    });
  }
  if (ui.campaignPrevPage) {
    ui.campaignPrevPage.addEventListener("click", () => {
      state.campaignTablePage = Math.max(1, state.campaignTablePage - 1);
      render();
    });
  }
  if (ui.campaignNextPage) {
    ui.campaignNextPage.addEventListener("click", () => {
      state.campaignTablePage += 1;
      render();
    });
  }
  if (ui.viewAllBtn) {
    ui.viewAllBtn.addEventListener("click", () => {
      state.campaignTableViewAll = !state.campaignTableViewAll;
      state.campaignTablePage = 1;
      ui.viewAllBtn.textContent = state.campaignTableViewAll ? "Paginar" : "Ver Tudo";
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
        state.campaignTablePage = 1;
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

function refreshLeadsCampaignFilter() {
  if (!ui.leadsCampaignFilter) return;
  let rows = [...(state.leadsRaw || [])];
  if (state.startDate) rows = rows.filter((r) => String(r.lead_date || "").slice(0, 10) >= state.startDate);
  if (state.endDate) rows = rows.filter((r) => String(r.lead_date || "").slice(0, 10) <= state.endDate);
  if (state.selectedAccount !== "all") {
    const campSet = campaignIdsForCurrentAccountWindow();
    rows = rows.filter((r) => {
      const accOk = String(r.ad_account_id || "") === String(state.selectedAccount);
      const campOk = campSet.has(String(r.campaign_id || "").trim());
      return accOk || campOk;
    });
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

function campaignIdsForCurrentAccountWindow() {
  if (state.selectedAccount === "all") return new Set();
  let rows = [...state.campaignsRaw];
  rows = rows.filter((r) => String(r.ad_account_id || "") === String(state.selectedAccount));
  if (state.startDate) rows = rows.filter((r) => String(r.date_start || "").slice(0, 10) >= state.startDate);
  if (state.endDate) rows = rows.filter((r) => String(r.date_start || "").slice(0, 10) <= state.endDate);
  return new Set(rows.map((r) => String(r.campaign_id || "").trim()).filter(Boolean));
}

function renderAccountFilterOptions(searchTerm) {
  const q = String(searchTerm || "").toLowerCase();
  const filteredIds = q
    ? state.accountIds.filter((id) => compactAccountName(id).toLowerCase().includes(q))
    : state.accountIds;

  ui.accountFilter.innerHTML = `<option value="all">Todas as contas</option>${filteredIds
    .map((id) => `<option value="${id}">${compactAccountName(id)}</option>`)
    .join("")}`;
  if (ui.quickAccountFilter) {
    ui.quickAccountFilter.innerHTML = ui.accountFilter.innerHTML;
  }

  if (!filteredIds.includes(state.selectedAccount)) {
    state.selectedAccount = "all";
  }
  ui.accountFilter.value = state.selectedAccount;
  if (ui.quickAccountFilter) ui.quickAccountFilter.value = state.selectedAccount;
}

function filterAccountRowsBase() {
  let rows = [...state.accountsRaw];
  if (state.selectedAccount !== "all") {
    rows = rows.filter((r) => r.ad_account_id === state.selectedAccount);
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
  const clicks = cRows.reduce((acc, r) => acc + actionValue(r.actions, "link_click"), 0);
  const leadCostWeighted = cRows.reduce((acc, r) => {
    const rowLeads = actionValue(r.actions, LEADS_FORM_ACTION);
    const rowCpr = actionValue(r.cost_per_action_type, LEADS_FORM_ACTION);
    if (rowLeads <= 0 || rowCpr <= 0) return acc;
    return acc + rowLeads * rowCpr;
  }, 0);
  const convCostWeighted = cRows.reduce((acc, r) => {
    const rowConvs = messagingValue(r.actions);
    const rowCpr = messagingCostValue(r.cost_per_action_type);
    if (rowConvs <= 0 || rowCpr <= 0) return acc;
    return acc + rowConvs * rowCpr;
  }, 0);

  return {
    gastos: spend,
    leads,
    conversas: convs,
    thruplays: cRows.reduce((acc, r) => acc + thruplaysValue(r.actions), 0),
    impressions,
    reach,
    clicks,
    cpl: leads > 0 && leadCostWeighted > 0 ? safeDiv(leadCostWeighted, leads) : (leads > 0 ? safeDiv(spend, leads) : safeDiv(spend, convs)),
    custoConversa: convs > 0 && convCostWeighted > 0 ? safeDiv(convCostWeighted, convs) : safeDiv(spend, convs),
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

function buildCampaignPerformanceRows(cRows) {
  const map = new Map();
  for (const r of cRows) {
    const id = r.campaign_id || "sem_id";
    if (!map.has(id)) {
      map.set(id, {
        campaign_id: id,
        campaign_name: r.campaign_name || id,
        gastos: 0,
        leads_form: 0,
        conversas_iniciadas: 0,
      });
    }
    const item = map.get(id);
    item.gastos += num(r.spend);
    item.leads_form += actionValue(r.actions, LEADS_FORM_ACTION);
    item.conversas_iniciadas += actionValue(r.actions, MESSAGING_STARTED_ACTION);
  }

  const rows = [...map.values()].map((r) => ({
    ...r,
    cpl: r.leads_form > 0 ? safeDiv(r.gastos, r.leads_form) : safeDiv(r.gastos, r.conversas_iniciadas),
  }));

  rows.sort((a, b) => b.gastos - a.gastos);
  return rows;
}

function cplBadgeMeta(row, q1, q2) {
  if ((!row.leads_form && !row.conversas_iniciadas) || row.cpl <= 0) {
    return { label: "Sem resultado", className: "cpl-mid" };
  }
  if (row.cpl <= q1) return { label: "Baixo", className: "cpl-low" };
  if (row.cpl <= q2) return { label: "Médio", className: "cpl-mid" };
  return { label: "Alto", className: "cpl-high" };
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
  const headers = ["Anúncio", "Gastos", "Leads (Form)", "Conversas", "Custo por Resultado"];
  const maxRows = 50;
  const exportRows = rows.slice(0, maxRows);
  const rowH = 30;
  const pad = 16;
  const widths = [520, 180, 150, 140, 190];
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
    const cells = [
      ad,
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
  const maxRows = 120;
  const exportRows = rows.slice(0, maxRows);
  const htmlRows = exportRows
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.ad_name)}</td>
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
          body { font-family: Arial, sans-serif; margin: 18px; }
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
    if (ui.campaignPrevPage) ui.campaignPrevPage.disabled = true;
    if (ui.campaignNextPage) ui.campaignNextPage.disabled = true;
    return;
  }

  ui.campaignPerfEmpty?.classList.add("hidden");
  const cplValues = sorted.map((r) => r.cpl).filter((v) => v > 0).sort((a, b) => a - b);
  const q1 = percentile(cplValues, 1 / 3);
  const q2 = percentile(cplValues, 2 / 3);

  const total = sorted.length;
  const pageSize = state.campaignTablePageSize;
  const maxPage = state.campaignTableViewAll ? 1 : Math.max(1, Math.ceil(total / pageSize));
  state.campaignTablePage = Math.min(state.campaignTablePage, maxPage);
  const page = state.campaignTablePage;
  const start = state.campaignTableViewAll ? 0 : (page - 1) * pageSize;
  const end = state.campaignTableViewAll ? total : start + pageSize;
  const pageRows = sorted.slice(start, end);

  ui.campaignPerfTableBody.innerHTML = pageRows
    .map((r) => {
      const badge = cplBadgeMeta(r, q1, q2);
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

  const shownStart = total ? start + 1 : 0;
  const shownEnd = Math.min(end, total);
  ui.campaignPerfMeta.textContent = `Exibindo ${shownStart}-${shownEnd} de ${total} campanhas`;
  if (ui.campaignPrevPage) ui.campaignPrevPage.disabled = state.campaignTableViewAll || page <= 1;
  if (ui.campaignNextPage) ui.campaignNextPage.disabled = state.campaignTableViewAll || page >= maxPage;
}

function buildAdPerformanceRows(cRows) {
  const map = new Map();
  for (const r of cRows) {
    const adId = r.ad_id || r.adid || null;
    const key = adId || `campaign_${r.campaign_id || "sem_id"}`;
    if (!map.has(key)) {
      map.set(key, {
        ad_id: adId || "",
        ad_name: r.ad_name || r.adname || r.campaign_name || key,
        image_url: r.image_url || r.thumbnail_url || r.ad_image_url || "",
        gastos: 0,
        leads_form: 0,
        conversas_iniciadas: 0,
      });
    }
    const item = map.get(key);
    item.gastos += num(r.spend);
    item.leads_form += actionValue(r.actions, LEADS_FORM_ACTION);
    item.conversas_iniciadas += actionValue(r.actions, MESSAGING_STARTED_ACTION);
  }

  return [...map.values()]
    .map((r) => ({
      ...r,
      cpl: r.leads_form > 0 ? safeDiv(r.gastos, r.leads_form) : safeDiv(r.gastos, r.conversas_iniciadas),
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

  const cplValues = sorted.map((r) => r.cpl).filter((v) => v > 0).sort((a, b) => a - b);
  const mid = cplValues.length ? cplValues[Math.floor(cplValues.length / 2)] : 0;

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
      const cplBadge =
        r.cpl <= 0
          ? `<span class="cpl-badge cpl-mid">Sem resultado</span>`
          : r.cpl <= mid
            ? `<span class="cpl-badge cpl-low">Baixo</span>`
            : `<span class="cpl-badge cpl-high">Alto</span>`;
      return `
      <tr>
        <td title="${escapeHtml(r.ad_name)}">${escapeHtml(r.ad_name)}</td>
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
  };
}

function filterLeadsRows() {
  let rows = [...(state.leadsRaw || [])];
  if (state.startDate) rows = rows.filter((r) => String(r.lead_date || "").slice(0, 10) >= state.startDate);
  if (state.endDate) rows = rows.filter((r) => String(r.lead_date || "").slice(0, 10) <= state.endDate);

  if (state.selectedAccount !== "all") {
    const campSet = campaignIdsForCurrentAccountWindow();
    rows = rows.filter((r) => {
      const accOk = String(r.ad_account_id || "") === String(state.selectedAccount);
      const campOk = campSet.has(String(r.campaign_id || "").trim());
      return accOk || campOk;
    });
  }
  if (state.selectedCampaign !== "all") {
    rows = rows.filter((r) => String(r.campaign_id || "") === state.selectedCampaign);
  }
  if (state.selectedLeadsCampaign !== "all") {
    rows = rows.filter((r) => String(r.campaign_id || "") === state.selectedLeadsCampaign);
  }
  if (state.selectedAdset !== "all") {
    rows = rows.filter((r) => String(r.adset_id || "") === state.selectedAdset);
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
  const interestedNow = rows.filter((r) =>
    answerByPattern(r, ["interesse no consorcio", "interesse no consórcio"]).toLowerCase().includes("simula"),
  ).length;
  const hasBid = rows.filter((r) =>
    answerByPattern(r, ["valor para ofertar como lance"]).toLowerCase().startsWith("sim"),
  ).length;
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
    { label: "Quer simulação agora", value: fmt.int(interestedNow), note: pct(interestedNow, rows.length) },
    { label: "Possui lance (Sim)", value: fmt.int(hasBid), note: pct(hasBid, rows.length) },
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
  const toNorm = (v) =>
    String(v || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const yesLike = (txt) => {
    const n = toNorm(txt);
    return n.startsWith("sim") || n === "yes" || n.includes("quero");
  };

  const prazo = toNorm(
    answerByPattern(row, [
      "quando_pretende_contratar_o_consorcio",
      "quando pretende contratar o consorcio",
      "proximos_30_dias",
      "próximos 30 dias",
    ]),
  );
  const possuiLance = answerByPattern(row, ["voce possui algum valor para ofertar como lance", "possui algum valor para ofertar como lance"]);
  const ofertaAgora = answerByPattern(
    row,
    ["pretende ofertar algum valor de lance ou entrada neste momento", "pretende ofertar algum valor de lance"],
  );

  const prazo30 = prazo.includes("30 dias") || prazo.includes("ate 30") || prazo.includes("até 30");
  const sinalLance = yesLike(possuiLance) || yesLike(ofertaAgora);
  const hotSignal = sinalLance || prazo30;

  let score = 0;
  if (yesLike(possuiLance)) score += 40;
  if (yesLike(ofertaAgora)) score += 40;
  if (prazo30) score += 25;
  else if (prazo.includes("mes") || prazo.includes("mês")) score += 12;
  else if (prazo) score += 6;
  score = Math.min(score, 100);

  let temperatura = "Frio";
  let tempClass = "temp-cold";
  if (hotSignal) {
    temperatura = "Quente";
    tempClass = "temp-hot";
  } else if (prazo.includes("mes") || prazo.includes("mês") || prazo.includes("45") || prazo.includes("60")) {
    temperatura = "Morno";
    tempClass = "temp-warm";
  }

  const oportunidade = hotSignal ? "Alta" : "Normal";
  return { score, temperatura, tempClass, oportunidade };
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
  const tempRank = { Quente: 3, Morno: 2, Frio: 1 };
  const dir = state.leadsSortDir === "asc" ? 1 : -1;
  list.sort((a, b) => {
    const by = state.leadsSortBy;
    if (by === "score") return (num(a.eval.score) - num(b.eval.score)) * dir;
    if (by === "temperatura") return ((tempRank[a.eval.temperatura] || 0) - (tempRank[b.eval.temperatura] || 0)) * dir;
    if (by === "tag") return "Consórcio Autovema".localeCompare("Consórcio Autovema", "pt-BR") * dir;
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
      const tagLabel = "Consórcio Autovema";
      const tagClass = "tag-consorcio";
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
          <td><span class="tag-chip ${tagClass}">${escapeHtml(tagLabel)}</span></td>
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
  const toNorm = (v) =>
    String(v || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  const yesLike = (txt) => {
    const n = toNorm(txt);
    return n.startsWith("sim") || n === "yes" || n.includes("quero");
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
    const prazo = toNorm(
      answerByPattern(row, [
        "quando_pretende_contratar_o_consorcio",
        "quando pretende contratar o consorcio",
        "proximos_30_dias",
        "próximos 30 dias",
      ]),
    );
    const possuiLance = answerByPattern(row, [
      "voce possui algum valor para ofertar como lance",
      "possui algum valor para ofertar como lance",
    ]);
    const ofertaAgora = answerByPattern(row, [
      "pretende ofertar algum valor de lance ou entrada neste momento",
      "pretende ofertar algum valor de lance",
    ]);
    const interesse = answerByPattern(row, ["interesse no consorcio", "interesse no consórcio"]);

    const hasQualInfo = Boolean(
      String(prazo || "").trim() ||
        String(possuiLance || "").trim() ||
        String(ofertaAgora || "").trim() ||
        String(interesse || "").trim(),
    );
    const prazo30 = prazo.includes("30 dias") || prazo.includes("ate 30") || prazo.includes("até 30");
    const prazoAte90 = prazo30 || prazo.includes("60") || prazo.includes("90") || prazo.includes("3 mes") || prazo.includes("3 mês");
    const hasMoneySignal = yesLike(possuiLance) || yesLike(ofertaAgora);
    const interesseQuente = toNorm(interesse).includes("simula") || toNorm(interesse).includes("compr") || toNorm(interesse).includes("contrat");
    const hotSignal = prazo30 || hasMoneySignal;
    const status = toNorm(row.lead_status);
    const clienteSignal =
      status.includes("cliente") ||
      status.includes("converted") ||
      status.includes("ganho") ||
      status.includes("closed") ||
      status.includes("sale");

    if (hasQualInfo && (interesseQuente || prazoAte90 || hasMoneySignal)) mqlCount += 1;
    if (hotSignal) sqlCount += 1;
    if (hasMoneySignal) oppCount += 1;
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

function render() {
  if (ui.kpiGrid) {
    const hideKpisInLeads = state.activeTab === "leads" || state.activeTab === "admin";
    ui.kpiGrid.classList.toggle("hidden", hideKpisInLeads);
  }

  const accountRows = filterAccountRows();
  const prevRange = previousPeriodRange(state.startDate, state.endDate);
  const prevAccountRows = filterAccountRowsByRange(prevRange.start, prevRange.end);
  refreshChartCampaignFilter();
  refreshChartAdsetFilter();
  refreshLeadsCampaignFilter();
  const campaignRows = filterCampaignRows(accountRows);
  const prevCampaignRows = filterCampaignRows(prevAccountRows);
  const totals = aggregate(campaignRows, accountRows);
  const prevTotals = aggregate(prevCampaignRows, prevAccountRows);

  renderKpis(totals, prevTotals);
  renderDailyCombo(campaignRows);
  renderCampaignPerformanceTable(campaignRows);
  renderMacroTable(campaignRows);
  renderLeadsAnswerCards();
  renderLeadsQualifiedTable();
  renderLeadsChart(campaignRows);
  renderCostChart(campaignRows);
  renderFunnel(totals);
}

async function boot() {
  try {
    const [accountsRaw, campaignsRaw, accountsDim, leadsRaw] = await Promise.all([
      loadCsv(accountCsvPath),
      loadCsv(campaignCsvPath),
      loadCsv(accountsDimCsvPath, true),
      loadCsv(leadsEnrichedCsvPath, true),
    ]);

    state.accountsRaw = accountsRaw;
    state.campaignsRaw = campaignsRaw;
    state.accountsDim = accountsDim;
    state.leadsRaw = leadsRaw;

    buildAccountMap();
    initTheme();
    initAuthControls();
    initTabs();
    applyTabPermissions();
    initAdminPanel();
    initMobileMenu();
    initAiAssistant();
    initFilters();
    applyRangePreset();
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
    ui.errorBox.textContent = `${err.message}. Rode: python -m http.server 5500 e abra /web/index.html`;
  }
}

boot();











