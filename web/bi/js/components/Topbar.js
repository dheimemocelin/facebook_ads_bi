import { el, svg } from "../utils/dom.js";
import { toggleTheme } from "../app/theme.js";

export function Topbar({ filters, title = "Visão Geral" }) {
  const menuButton = el("button", { className: "mobile-menu-button", attrs: { type: "button", "aria-label": "Abrir menu", title: "Abrir menu", "aria-expanded": "false" }, children: [svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>')] });
  const themeButton = el("button", { className: "icon-button", attrs: { type: "button", "aria-label": "Alternar tema", title: "Alternar tema" }, children: [svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z"/></svg>')] });
  const bell = el("button", { className: "icon-button", attrs: { type: "button", "aria-label": "Notificações", title: "Notificações" }, children: [svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>')] });
  const fullscreen = el("button", { className: "icon-button", attrs: { type: "button", "aria-label": "Tela cheia", title: "Tela cheia" }, children: [svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5"/></svg>')] });
  const logout = el("button", { className: "icon-button", attrs: { id: "logoutButton", type: "button", "aria-label": "Sair", title: "Sair" }, children: [svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9"/></svg>')] });
  const header = el("header", { className: "topbar", attrs: { "aria-label": `Barra superior — ${title}` }, children: [menuButton, el("h1", { className: "topbar-title", text: title }), filters, el("div", { className: "topbar-actions", attrs: { "aria-label": "Ações da conta" }, children: [fullscreen, themeButton, bell, logout] })] });

  menuButton.addEventListener("click", () => {
    const shell = document.querySelector(".app-shell");
    const open = shell?.classList.toggle("sidebar-mobile-open") ?? false;
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    menuButton.title = open ? "Fechar menu" : "Abrir menu";
  });
  themeButton.addEventListener("click", toggleTheme);
  const updateFullscreen = () => {
    const active = Boolean(document.fullscreenElement);
    fullscreen.setAttribute("aria-label", active ? "Sair da tela cheia" : "Tela cheia");
    fullscreen.title = active ? "Sair da tela cheia" : "Tela cheia";
    fullscreen.replaceChildren(svg(`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${active ? "M9 9H4v5M15 9h5v5M20 15v5h-5M4 15v5h5" : "M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5"}"/></svg>`));
  };
  fullscreen.addEventListener("click", async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { /* navegador pode bloquear fullscreen */ } updateFullscreen(); });
  document.addEventListener("fullscreenchange", updateFullscreen);
  logout.addEventListener("click", async () => { await window.BIAuth?.signOut(); window.location.replace("../login.html"); });
  return header;
}
