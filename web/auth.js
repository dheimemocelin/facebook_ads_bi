(function () {
  let cachedUser = null;

  function getBaseDir() {
    const p = window.location.pathname || "/";
    const idx = p.lastIndexOf("/");
    return idx >= 0 ? p.slice(0, idx + 1) : "/";
  }

  function loginUrl() {
    return `${getBaseDir()}login.html`;
  }

  function indexUrl() {
    if ((window.location.pathname || "").toLowerCase().endsWith("/web/login.html")) {
      return "/web/index.html";
    }
    return `${getBaseDir()}index.html`;
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { ok: false, status: response.status, ...data };
    return data;
  }

  async function refreshUser() {
    const out = await api("/api/auth/me", { method: "GET" });
    cachedUser = out?.ok ? out.user : null;
    return cachedUser;
  }

  function isAuthenticated() {
    return Boolean(cachedUser);
  }

  function currentUser() {
    return cachedUser;
  }

  async function signIn(username, password) {
    const out = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    cachedUser = out?.ok ? out.user : null;
    return out;
  }

  async function signOut() {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
    cachedUser = null;
  }

  async function ensureRouteGuard() {
    const path = (window.location.pathname || "").toLowerCase();
    const onLogin = path.endsWith("/login.html") || path.endsWith("login.html");
    const user = await refreshUser();

    if (onLogin) {
      if (user) {
        const requested = new URLSearchParams(window.location.search).get("next");
        const next = requested && requested.startsWith("/web/") ? requested : indexUrl();
        window.location.replace(next);
      }
      return;
    }

    if (!user) {
      const next = `${window.location.pathname}${window.location.search || ""}`;
      window.location.replace(`${loginUrl()}?next=${encodeURIComponent(next)}`);
    }
  }

  window.BIAuth = {
    ready: refreshUser(),
    isAuthenticated,
    currentUser,
    signIn,
    signOut,
    ensureRouteGuard,
    indexUrl,
    loginUrl,
    allowedTabs: ["overview", "campaigns", "adsets", "ads", "audiences", "conversions", "reports", "alerts", "settings"],
    getUsers: () => api("/api/admin/users"),
    manageUser: (payload) => api("/api/admin/users", { method: "POST", body: JSON.stringify(payload) }),
    changePassword: (currentPassword, password) => api("/api/auth/password", { method: "POST", body: JSON.stringify({ currentPassword, password }) }),
    listUsers: () => (cachedUser ? [cachedUser] : []),
    addUser: () => ({ ok: false, error: "server_managed_auth" }),
    resetUserPassword: () => ({ ok: false, error: "server_managed_auth" }),
    updateUserTabs: () => ({ ok: false, error: "server_managed_auth" }),
  };

  ensureRouteGuard();
})();
