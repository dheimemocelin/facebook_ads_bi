import assert from "node:assert/strict";

// Setup browser globals for Node.js testing
class MockClassList {
  constructor(element) {
    this.element = element;
    this.classes = new Set();
  }
  add(...names) { names.forEach((n) => this.classes.add(n)); this._sync(); }
  remove(...names) { names.forEach((n) => this.classes.delete(n)); this._sync(); }
  toggle(name) {
    const has = this.classes.has(name);
    if (has) this.classes.delete(name); else this.classes.add(name);
    this._sync();
    return !has;
  }
  contains(name) { return this.classes.has(name); }
  _sync() { this.element._className = [...this.classes].join(" "); }
}

class MockElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.attributes = new Map();
    this.listeners = new Map();
    this.style = {};
    this._className = "";
    this._textContent = "";
    this._classList = new MockClassList(this);
    this.getBoundingClientRect = () => ({ width: 800, height: 260, left: 0, top: 0, right: 800, bottom: 260 });
    this.clientWidth = 800;
    this.clientHeight = 260;
  }

  get className() { return this._className; }
  set className(val) {
    this._className = String(val || "");
    this._classList.classes = new Set(this._className.split(/\s+/).filter(Boolean));
  }

  get classList() { return this._classList; }

  get textContent() {
    if (this.children.length === 0) return this._textContent;
    return this.children.map((c) => (typeof c === "string" ? c : c.textContent)).join("");
  }
  set textContent(val) {
    this.children = [];
    this._textContent = String(val ?? "");
  }

  get innerHTML() { return this.textContent; }
  set innerHTML(val) {
    this.children = [];
    this._textContent = String(val ?? "");
    if (val && typeof val === "string" && val.includes("<")) {
      const child = new MockElement("svg-child");
      child.textContent = val;
      this.children.push(child);
    }
  }

  get firstElementChild() {
    return this.children.find((c) => c instanceof MockElement) || null;
  }

  setAttribute(name, val) { this.attributes.set(name, String(val)); }
  getAttribute(name) { return this.attributes.get(name) || null; }
  hasAttribute(name) { return this.attributes.has(name); }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }

  dispatchEvent(event) {
    const list = this.listeners.get(event.type) || [];
    list.forEach((fn) => fn(event));
  }

  append(...items) {
    items.forEach((item) => {
      if (item !== null && item !== undefined) {
        this.children.push(item);
      }
    });
  }

  prepend(...items) {
    items.reverse().forEach((item) => {
      if (item !== null && item !== undefined) {
        this.children.unshift(item);
      }
    });
  }

  replaceChildren(...items) {
    this.children = [];
    this.append(...items);
  }

  replaceWith(replacement) {
    this.children = [replacement];
  }

  contains(other) {
    if (other === this) return true;
    return this.children.some((c) => (c instanceof MockElement ? c.contains(other) : false));
  }

  closest(selector) {
    if (this._matches(selector)) return this;
    return null;
  }

  _matches(selector) {
    if (selector.startsWith(".")) {
      return this.classList.contains(selector.slice(1));
    }
    return this.tagName.toLowerCase() === selector.toLowerCase();
  }

  querySelector(selector) {
    const parts = selector.trim().split(/\s+/);
    if (parts.length > 1) {
      let currentNodes = [this];
      for (const part of parts) {
        const nextNodes = [];
        for (const node of currentNodes) {
          nextNodes.push(...node.querySelectorAll(part));
        }
        if (!nextNodes.length) return null;
        currentNodes = nextNodes;
      }
      return currentNodes[0] || null;
    }
    const all = this.querySelectorAll(selector);
    return all[0] || null;
  }

  querySelectorAll(selector) {
    const parts = selector.trim().split(/\s+/);
    if (parts.length > 1) {
      let currentNodes = [this];
      for (const part of parts) {
        const nextNodes = [];
        for (const node of currentNodes) {
          nextNodes.push(...node.querySelectorAll(part));
        }
        currentNodes = nextNodes;
      }
      return currentNodes;
    }

    const results = [];
    const check = (node) => {
      if (!(node instanceof MockElement)) return;
      if (node._matches(selector)) results.push(node);
      node.children.forEach(check);
    };
    this.children.forEach(check);
    return results;
  }

  // Helper for canvas
  getContext() {
    return {
      clearRect: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      fill: () => {},
      measureText: () => ({ width: 40 }),
      fillText: () => {},
      setLineDash: () => {},
      arc: () => {},
      scale: () => {},
    };
  }
}

class MockDocument {
  constructor() {
    this.appShell = new MockElement("div");
    this.appShell.className = "app-shell";
    this.app = new MockElement("main");
    this.app.id = "app";
    this.app.className = "app-shell";
    this.documentElement = new MockElement("html");
    this.body = new MockElement("body");
    this.body.append(this.app);
    this.title = "Meta BI";
  }

  createElement(tag) {
    return new MockElement(tag);
  }

  querySelector(selector) {
    if (selector === "#app" || selector === ".app-shell") return this.app;
    return this.body.querySelector(selector);
  }

  querySelectorAll(selector) {
    return this.body.querySelectorAll(selector);
  }

  addEventListener() {}
}

const mockDoc = new MockDocument();
globalThis.document = mockDoc;
globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.window = {
  location: { hash: "", search: "", pathname: "/web/bi/index.html" },
  history: {
    pushState: (state, title, url) => {
      window.location.hash = url;
    },
  },
  addEventListener: () => {},
  localStorage: {
    getItem: () => null,
    setItem: () => {},
  },
  BIAuth: {
    signOut: async () => {},
  },
  devicePixelRatio: 1,
};

// Now import the application modules
const { OverviewPage } = await import("../web/bi/js/pages/OverviewPage.js");
const { CampaignsPage } = await import("../web/bi/js/pages/CampaignsPage.js");
const { CreativesPage } = await import("../web/bi/js/pages/CreativesPage.js");
const { ConversionsPage } = await import("../web/bi/js/pages/ConversionsPage.js");
const { ReportsPage } = await import("../web/bi/js/pages/ReportsPage.js");
const { EntityPage } = await import("../web/bi/js/pages/EntityPage.js");
const { Sidebar } = await import("../web/bi/js/components/Sidebar.js");
const { Topbar } = await import("../web/bi/js/components/Topbar.js");
const { GlobalFilters } = await import("../web/bi/js/components/GlobalFilters.js");
const { createState } = await import("../web/bi/js/app/state.js");

console.log("Modules imported successfully.");

// Create test fixture data
const testData = {
  loadingCampaigns: false,
  accountNames: new Map([
    ["act_100", "Empresa Alpha"],
    ["act_200", "Empresa Beta"],
  ]),
  accounts: [
    { ad_account_id: "act_100", date: "2026-09-10", spend: 100, impressions: 1000, clicks: 50, reach: 500, frequency: 2 },
    { ad_account_id: "act_200", date: "2026-09-10", spend: 200, impressions: 2000, clicks: 100, reach: 1000, frequency: 2 },
  ],
  campaigns: [
    {
      ad_account_id: "act_100",
      campaign_id: "c1",
      campaign_name: "Campanha Alpha 1",
      date: "2026-09-10",
      date_start: "2026-09-10",
      spend: 100,
      impressions: 1000,
      clicks: 50,
      reach: 500,
      leads: 5,
      conversations: 2,
      results: 7,
      actions: [
        { action_type: "onsite_conversion.lead_grouped", value: 5 },
        { action_type: "onsite_conversion.total_messaging_connection", value: 2 },
      ],
    },
    {
      ad_account_id: "act_200",
      campaign_id: "c2",
      campaign_name: "Campanha Beta 1",
      date: "2026-09-10",
      date_start: "2026-09-10",
      spend: 200,
      impressions: 2000,
      clicks: 100,
      reach: 1000,
      leads: 10,
      conversations: 4,
      results: 14,
      actions: [
        { action_type: "onsite_conversion.lead_grouped", value: 10 },
        { action_type: "onsite_conversion.total_messaging_connection", value: 4 },
      ],
    },
  ],
  campaignAge: [
    {
      ad_account_id: "act_100",
      adset_id: "set_1",
      adset_name: "Conjunto Alpha",
      ad_id: "ad_1",
      ad_name: "Criativo Alpha",
      date_start: "2026-09-10",
      spend: 100,
      impressions: 1000,
      clicks: 50,
      reach: 500,
      leads: 5,
      conversations: 2,
      results: 7,
    },
  ],
  leads: [
    {
      ad_account_id: "act_100",
      lead_date: "2026-09-10",
      lead_status: "qualificado",
      cidade_atendimento: "Porto Velho",
      campaign_id: "c1",
      campaign_name: "Campanha Alpha 1",
      source: "meta_api",
    },
    {
      ad_account_id: "act_200",
      lead_date: "2026-09-10",
      lead_status: "em_aberto",
      cidade_atendimento: "Ji-Parana",
      campaign_id: "c2",
      campaign_name: "Campanha Beta 1",
      source: "meta_api",
    },
  ],
  pipelineStatus: { status: "ok" },
};

const baseState = createState();
baseState.startDate = "2026-09-01";
baseState.endDate = "2026-09-30";
baseState.previousStart = "2026-08-01";
baseState.previousEnd = "2026-08-31";

// Test 1: Verify Sidebar has all 10 navigation items
console.log("Checking Sidebar items...");
let navigatedRoute = null;
const sidebarEl = Sidebar({ active: "overview", onNavigate: (route) => { navigatedRoute = route; } });
assert.ok(sidebarEl, "Sidebar created");
const navButtons = sidebarEl.querySelectorAll(".nav-item");
assert.equal(navButtons.length, 10, "Sidebar must have exactly 10 navigation items");

const expectedRoutes = ["overview", "campaigns", "adsets", "ads", "creatives", "audiences", "conversions", "alerts", "reports", "settings"];
const navTexts = navButtons.map((b) => b.textContent.trim());
console.log("Sidebar buttons found:", navTexts);

// Test 2: Test rendering for each of the 10 routes
console.log("Testing render of all 10 routes...");

function renderRoute(route, state, data) {
  switch (route) {
    case "overview":
      return OverviewPage({ state, data, onChange: () => {} });
    case "campaigns":
      return CampaignsPage({ state, data });
    case "creatives":
      return CreativesPage({ state, data });
    case "conversions":
      return ConversionsPage({ state, data });
    case "reports":
      return ReportsPage({ state, data });
    case "adsets":
    case "ads":
    case "audiences":
    case "alerts":
    case "settings":
      return EntityPage({ page: route, state, data });
    default:
      throw new Error(`Unknown route: ${route}`);
  }
}

for (const route of expectedRoutes) {
  const state = { ...baseState, page: route };
  const pageEl = renderRoute(route, state, testData);
  assert.ok(pageEl, `Route ${route} should render an element`);

  // Verify no duplicate headers inside the page
  const headers = pageEl.querySelectorAll("header");
  if (route === "overview") {
    // Overview has no subheader (handled by Topbar)
    assert.equal(headers.length, 0, `Route ${route} should not have nested headers`);
  } else {
    // Other pages have exactly 1 header
    assert.equal(headers.length, 1, `Route ${route} should have exactly 1 header, found: ${headers.length}`);
  }

  // Specific check for audiences: only 1 table, no duplicate tables!
  if (route === "audiences") {
    const tables = pageEl.querySelectorAll("table");
    assert.equal(tables.length, 1, `Audiences must have exactly 1 table (Distribuição de públicos), found: ${tables.length}`);
    const tableHeader = pageEl.querySelector("h2");
    assert.equal(tableHeader?.textContent, "Distribuição de públicos", "Audiences table header must be 'Distribuição de públicos'");
  }

  // Specific check for conversions: must include funnel, charts, and lead insights
  if (route === "conversions") {
    const kpiGrid = pageEl.querySelector(".conversion-kpi-grid");
    assert.ok(kpiGrid, "Conversions must have conversion-kpi-grid");
  }

  // Specific check for reports: must have download button and reading block
  if (route === "reports") {
    const downloadBtn = pageEl.querySelector(".report-download");
    assert.ok(downloadBtn, "Reports must have download button");
    const reading = pageEl.querySelector(".report-reading-block");
    assert.ok(reading, "Reports must have reading block");
  }

  // Specific check for creatives: must have library summary and grid
  if (route === "creatives") {
    const library = pageEl.querySelector(".creatives-library");
    assert.ok(library, "Creatives must have creatives-library");
    const grid = pageEl.querySelector(".creative-grid");
    assert.ok(grid, "Creatives must have creative-grid");
  }

  console.log(`✓ Route ${route} rendered correctly`);
}

// Test 3: Test repeated switching between all 10 routes (no exceptions)
console.log("Testing rapid alternating between routes (stress test)...");
for (let cycle = 0; cycle < 5; cycle++) {
  for (const route of expectedRoutes) {
    const state = { ...baseState, page: route };
    const pageEl = renderRoute(route, state, testData);
    assert.ok(pageEl);
  }
}
console.log("✓ Rapid navigation cycle passed with 0 errors");

// Test 4: Global filters propagation
console.log("Testing filter propagation (account scoping and date range)...");
const filteredState = {
  ...baseState,
  selectedAccountId: "act_100",
  selectedAccountIds: ["act_100"],
  startDate: "2026-09-01",
  endDate: "2026-09-30",
};

// Check overview with single account filter
const overviewFiltered = renderRoute("overview", filteredState, testData);
assert.ok(overviewFiltered);

// Check audiences with single account filter
const audiencesFiltered = renderRoute("audiences", filteredState, testData);
const statElem = audiencesFiltered.querySelector(".entity-stat");
const leadStatStrong = statElem?.querySelector("strong");
// Out of 2 leads, only 1 belongs to act_100
assert.equal(leadStatStrong?.textContent, "1", "Filtered audiences should show 1 lead for act_100");

// Check empty date range (no data)
const emptyState = {
  ...baseState,
  startDate: "2020-01-01",
  endDate: "2020-01-02",
};
const audiencesEmpty = renderRoute("audiences", emptyState, testData);
const emptyStatElem = audiencesEmpty.querySelector(".entity-stat");
const emptyLeadStat = emptyStatElem?.querySelector("strong");
assert.equal(emptyLeadStat?.textContent, "0", "Empty period should show 0 leads");
assert.ok(audiencesEmpty.querySelector(".entity-empty"), "Empty period should render empty state");

console.log("✓ Filter propagation verified successfully");

// Test 5: GlobalFilters component mounting
console.log("Testing GlobalFilters component...");
let filterChanged = null;
const filtersEl = GlobalFilters({
  state: baseState,
  data: testData,
  onChange: (next) => { filterChanged = next; },
});
assert.ok(filtersEl, "GlobalFilters rendered");

// Test 6: Topbar component mounting
console.log("Testing Topbar component...");
const topbarEl = Topbar({ filters: filtersEl, title: "Visão Geral" });
assert.ok(topbarEl, "Topbar rendered");
assert.equal(topbarEl.querySelector(".topbar-title")?.textContent, "Visão Geral");

console.log("\n=========================================");
console.log("ALL DEV-01 ROUTING & CLEANUP TESTS PASSED!");
console.log("=========================================\n");

process.exit(0);
