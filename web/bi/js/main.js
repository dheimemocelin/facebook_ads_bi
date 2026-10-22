import { createState, hideAccounts } from "./app/state.js";
import { bootstrap, resolveDates } from "./app/bootstrap.js?v=20260909a";
import { initTheme } from "./app/theme.js";
import { Sidebar } from "./components/Sidebar.js";
import { Topbar } from "./components/Topbar.js";
import { GlobalFilters } from "./components/GlobalFilters.js";
import { OverviewPage } from "./pages/OverviewPage.js";
import { CampaignsPage } from "./pages/CampaignsPage.js";
import { CreativesPage } from "./pages/CreativesPage.js";
import { ConversionsPage } from "./pages/ConversionsPage.js";
import { ReportsPage } from "./pages/ReportsPage.js";
import { EntityPage } from "./pages/EntityPage.js";
import { el } from "./utils/dom.js";

const root = document.querySelector("#app");
const state = createState();
const routes = new Set([
  "overview",
  "campaigns",
  "adsets",
  "ads",
  "creatives",
  "audiences",
  "conversions",
  "alerts",
  "reports",
  "settings",
]);

const titles = {
  overview: "Visão Geral",
  campaigns: "Campanhas",
  adsets: "Conjuntos de anúncios",
  ads: "Anúncios",
  creatives: "Criativos",
  audiences: "Públicos",
  conversions: "Conversões",
  alerts: "Alertas",
  reports: "Relatórios",
  settings: "Configurações",
};

function routeFromLocation() {
  const route = window.location.hash.slice(1).toLowerCase();
  return routes.has(route) ? route : "overview";
}

function dispatchPage(pageName, state, data, rerender) {
  switch (pageName) {
    case "overview":
      return OverviewPage({ state, data, onChange: rerender });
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
      return EntityPage({ page: pageName, state, data });
    default:
      return OverviewPage({ state, data, onChange: rerender });
  }
}

function rerender(next = {}) {
  Object.assign(state, next);
  render();
}

function navigate(page) {
  if (!routes.has(page)) return;
  if (window.location.hash !== `#${page}`) {
    window.history.pushState({ page }, "", `#${page}`);
  }
  rerender({ page });
}

function render() {
  if (!state.data) return;
  Object.assign(state, resolveDates(state, state.data));
  const currentTitle = titles[state.page] || titles.overview;
  document.title = `Meta BI — ${currentTitle}`;

  root.replaceChildren();
  root.append(Sidebar({ active: state.page, onNavigate: navigate }));

  const content = document.createElement("section");
  content.className = "content";
  const filters = GlobalFilters({ state, data: state.data, onChange: rerender });
  content.append(Topbar({ filters, title: currentTitle }));

  const page = dispatchPage(state.page, state, state.data, rerender);
  content.append(page);
  root.append(content);
}

window.addEventListener("popstate", () => rerender({ page: routeFromLocation() }));
window.addEventListener("hashchange", () => rerender({ page: routeFromLocation() }));

async function main() {
  try {
    initTheme();
    state.page = routeFromLocation();
    const result = await bootstrap();
    try {
      await result.campaignsReady;
    } catch (error) {
      if (state.data) state.data.loadingCampaigns = false;
      root.replaceChildren(
        el("div", {
          className: "error-state",
          text: `Não foi possível carregar campanhas: ${error.message}`,
        })
      );
      return;
    }
    try {
      await result.supplemental;
    } catch (error) {
      console.warn("Dados complementares indisponíveis:", error);
    }
    state.data = hideAccounts(result.data);
    render();
  } catch (error) {
    root.replaceChildren(
      el("div", {
        className: "error-state",
        text: `Não foi possível carregar o BI: ${error.message}`,
      })
    );
  }
}

main();
