const storageKey = "bi-v2-theme";
function storage() { try { return window.localStorage; } catch { return null; } }
function preferredTheme() { const saved = storage()?.getItem(storageKey); if (saved === "light" || saved === "dark") return saved; const media = window.matchMedia?.("(prefers-color-scheme: dark)"); return media?.matches ? "dark" : "light"; }
export function applyTheme(theme) { const next = theme === "dark" ? "dark" : "light"; document.documentElement.dataset.theme = next; storage()?.setItem(storageKey, next); }
export function initTheme() { applyTheme(preferredTheme()); }
export function toggleTheme() { applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"); }
