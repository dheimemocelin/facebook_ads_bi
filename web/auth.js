(function () {
  const SESSION_KEY = "bi_auth_session_simple_v1";
  const cfg = window.BI_AUTH || {};
  try {
    localStorage.removeItem("bi_auth_session_v2");
    localStorage.removeItem("bi_auth_session_v3");
    localStorage.removeItem("bi_auth_users_v2");
    localStorage.removeItem("bi_auth_users_v3");
  } catch {}

  function getBaseDir() {
    const p = window.location.pathname || "/";
    const idx = p.lastIndexOf("/");
    return idx >= 0 ? p.slice(0, idx + 1) : "/";
  }

  function loginUrl() {
    return `${getBaseDir()}login.html`;
  }

  function indexUrl() {
    return `${getBaseDir()}index.html`;
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  function isAuthenticated() {
    const s = getSession();
    return Boolean(s && s.ok === true);
  }

  function currentUser() {
    if (!isAuthenticated()) return null;
    return {
      username: cfg.username || "admin",
      role: "admin",
      tabs: ["overview", "leads", "custos", "macro"],
      mustChangePassword: false,
    };
  }

  function signIn(username, password) {
    const u = String(username || "").trim();
    const p = String(password || "");
    const ok = u === String(cfg.username || "admin") && p === String(cfg.password || "TroqueAgora_2026!");
    if (!ok) return { ok: false, error: "invalid_credentials" };
    saveSession({ ok: true, username: u });
    return { ok: true, mustChangePassword: false };
  }

  function signOut() {
    clearSession();
  }

  function ensureRouteGuard() {
    const path = (window.location.pathname || "").toLowerCase();
    const onLogin = path.endsWith("/login.html") || path.endsWith("login.html");
    const auth = isAuthenticated();

    if (onLogin) {
      if (auth) window.location.replace(indexUrl());
      return;
    }

    if (!auth) {
      const next = `${window.location.pathname}${window.location.search || ""}`;
      window.location.replace(`${loginUrl()}?next=${encodeURIComponent(next)}`);
    }
  }

  window.BIAuth = {
    isAuthenticated,
    currentUser,
    signIn,
    signOut,
    ensureRouteGuard,
    indexUrl,
    loginUrl,
  };

  ensureRouteGuard();
})();
