import { el, svg } from "../utils/dom.js";

const icons = {
  overview: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>',
  campaigns: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5M4 19h16M7 16l4-5 3 2 4-6"/></svg>',
  sets: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14M5 12h14M5 18h9"/><circle cx="18" cy="18" r="2"/></svg>',
  ads: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 7 8-3 8 3v10l-8 3-8-3Z"/><path d="M4 7l8 3 8-3M12 10v10"/></svg>',
  creatives: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m20 15-4-4L7 20"/></svg>',
  audiences: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="10" r="2"/><path d="M3 19c0-3 2-5 6-5s6 2 6 5M15 15c3 0 5 1 6 4"/></svg>',
  conversions: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/><circle cx="6" cy="12" r="2"/></svg>',
  alerts: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>',
  reports: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l3 3v15H6zM15 3v4h4M9 12h6M9 16h6"/></svg>',
  settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/><path d="m4 13-1-2 1-2 2-2 2 1 2-1 1-2h2l1 2 2 1 2-1 2 2-1 2 1 2-2 2-2-1-2 1-1 2h-2l-1-2-2-1-2 1z"/></svg>'
};

const groups = [
  ["Visão Geral", [["Visão Geral", "overview", "overview"]]],
  ["Performance", [["Campanhas", "campaigns", "campaigns"], ["Conjuntos de anúncios", "sets", "adsets"], ["Anúncios", "ads", "ads"], ["Criativos", "creatives", "creatives"]]],
  ["Análise", [["Públicos", "audiences", "audiences"], ["Conversões", "conversions", "conversions"], ["Alertas", "alerts", "alerts"]]],
  ["Gestão", [["Relatórios", "reports", "reports"], ["Configurações", "settings", "settings"]]]
];

const storage = () => { try { return window.localStorage; } catch { return null; } };
const closeMobileSidebar = () => document.querySelector(".app-shell")?.classList.remove("sidebar-mobile-open");

export function Sidebar({ active = "overview", onNavigate }) {
  const shell = document.querySelector(".app-shell");
  const aside = el("aside", { className: "sidebar", attrs: { "aria-label": "Navegação principal" } });
  const collapseButton = el("button", { className: "sidebar-collapse", attrs: { type: "button", "aria-label": "Recolher menu", title: "Recolher menu" }, children: [svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>')] });
  const closeButton = el("button", { className: "sidebar-close", attrs: { type: "button", "aria-label": "Fechar menu", title: "Fechar menu" }, children: [svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>')] });
  const brand = el("div", { className: "brand", children: [el("span", { className: "brand-mark", text: "BI", attrs: { "aria-hidden": "true" } }), el("span", { className: "brand-copy", children: [el("strong", { className: "brand-name", text: "Meta BI" }), el("small", { className: "brand-subtitle", text: "Centro de decisão" })] }), collapseButton, closeButton] });

  brand.style.cursor = "pointer";
  brand.addEventListener("click", (e) => {
    if (e.target.closest(".sidebar-collapse") || e.target.closest(".sidebar-close")) return;
    closeMobileSidebar();
    onNavigate?.("overview");
  });

  if (storage()?.getItem("bi-sidebar-collapsed") === "true") shell?.classList.add("sidebar-collapsed");
  const updateCollapseLabel = () => { const collapsed = shell?.classList.contains("sidebar-collapsed") ?? false; collapseButton.setAttribute("aria-label", collapsed ? "Expandir menu" : "Recolher menu"); collapseButton.title = collapsed ? "Expandir menu" : "Recolher menu"; };
  updateCollapseLabel();
  collapseButton.addEventListener("click", () => { const collapsed = shell?.classList.toggle("sidebar-collapsed") ?? false; storage()?.setItem("bi-sidebar-collapsed", String(collapsed)); updateCollapseLabel(); });
  closeButton.addEventListener("click", closeMobileSidebar);

  const nav = el("nav", { className: "sidebar-nav", attrs: { "aria-label": "Navegação" } });
  groups.forEach(([label, items]) => {
    const group = el("div", { className: "nav-section", children: [el("span", { className: "nav-label", text: label })] });
    items.forEach(([name, icon, key]) => {
      const isActive = active === key;
      const button = el("button", { className: `nav-item${isActive ? " active" : ""}`, attrs: { type: "button", title: name, ...(isActive ? { "aria-current": "page" } : {}) }, children: [svg(icons[icon]), el("span", { text: name })] });
      button.addEventListener("click", () => { closeMobileSidebar(); onNavigate?.(key); });
      group.append(button);
    });
    nav.append(group);
  });
  const backdrop = el("button", { className: "sidebar-backdrop", attrs: { type: "button", "aria-label": "Fechar menu" } });
  backdrop.addEventListener("click", closeMobileSidebar);
  aside.append(brand, nav);
  shell?.append(backdrop);
  return aside;
}
