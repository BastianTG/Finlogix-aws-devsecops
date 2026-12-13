const API_BASE = "/api/v1";
const REQUEST_TIMEOUT_MS = 10000;
const TOKEN_KEY = "finlogix.authToken";

let authToken = sessionStorage.getItem(TOKEN_KEY);

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

function describeError(err) {
  if (err && err.name === "AbortError") return "tiempo de espera agotado";
  return (err && err.message) || String(err);
}

function renderOutput(el, value, state = "idle") {
  if (!el) return;
  el.dataset.state = state;
  if (value === null || value === undefined) {
    el.textContent = "";
  } else if (typeof value === "string") {
    el.textContent = value;
  } else {
    el.textContent = JSON.stringify(value, null, 2);
  }
}

function setToken(token) {
  authToken = token || null;
  if (authToken) {
    sessionStorage.setItem(TOKEN_KEY, authToken);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }
  updateSessionUI();
}

function updateSessionUI() {
  const state = document.getElementById("session-state");
  const logoutBtn = document.getElementById("btn-logout");
  if (!state) return;

  if (authToken) {
    state.textContent = "Sesión activa";
    state.dataset.state = "success";
    if (logoutBtn) logoutBtn.disabled = false;
  } else {
    state.textContent = "Sin sesión";
    state.dataset.state = "idle";
    if (logoutBtn) logoutBtn.disabled = true;
  }
}

async function apiFetch(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(path, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function readBody(res) {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function withButtonState(button, fn) {
  if (!button) return fn();
  button.disabled = true;
  button.dataset.loading = "true";
  try {
    return await fn();
  } finally {
    button.disabled = false;
    delete button.dataset.loading;
  }
}

/* ------------------------------------------------------------------ */
/* Acciones                                                            */
/* ------------------------------------------------------------------ */

document.getElementById("btn-health").addEventListener("click", async (e) => {
  const button = e.currentTarget;
  const out = document.getElementById("health-output");
  renderOutput(out, "Consultando…", "loading");

  await withButtonState(button, async () => {
    try {
      const res = await apiFetch("/health");
      const body = await readBody(res);
      const detail = typeof body === "string" ? body : JSON.stringify(body);
      renderOutput(out, `${res.status}: ${detail}`, res.ok ? "success" : "error");
    } catch (err) {
      renderOutput(out, `Error: ${describeError(err)}`, "error");
    }
  });
});

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const out = document.getElementById("auth-output");
  const payload = Object.fromEntries(new FormData(form).entries());

  renderOutput(out, "Autenticando…", "loading");

  await withButtonState(button, async () => {
    try {
      const res = await apiFetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await readBody(res);
      const token = data && typeof data === "object" ? data.token : null;

      if (res.ok && token) {
        setToken(token);
        renderOutput(out, "Autenticación correcta.", "success");
        form.reset();
      } else {
        renderOutput(out, `Respuesta (${res.status}): ${JSON.stringify(data)}`, "error");
      }
    } catch (err) {
      renderOutput(out, `Error de red: ${describeError(err)}`, "error");
    }
  });
});

document.getElementById("btn-liquidaciones").addEventListener("click", async (e) => {
  const button = e.currentTarget;
  const out = document.getElementById("liquidaciones-output");
  renderOutput(out, "Cargando…", "loading");

  await withButtonState(button, async () => {
    try {
      const headers = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;

      const res = await apiFetch(`${API_BASE}/liquidaciones`, { headers });
      const data = await readBody(res);

      if (res.status === 401) {
        setToken(null);
        renderOutput(out, "Sesión expirada o no autorizada. Inicia sesión nuevamente.", "error");
        return;
      }

      renderOutput(out, data, res.ok ? "success" : "error");
    } catch (err) {
      renderOutput(out, `Error: ${describeError(err)}`, "error");
    }
  });
});

document.getElementById("btn-logout").addEventListener("click", () => {
  setToken(null);
  renderOutput(document.getElementById("auth-output"), "Sesión cerrada.", "idle");
  renderOutput(document.getElementById("liquidaciones-output"), "", "idle");
});

/* ------------------------------------------------------------------ */
/* Inicialización                                                      */
/* ------------------------------------------------------------------ */

updateSessionUI();
