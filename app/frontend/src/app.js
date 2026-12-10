const API_BASE = "/api/v1";
let authToken = null;

document.getElementById("btn-health").addEventListener("click", async () => {
  const out = document.getElementById("health-output");
  try {
    const res = await fetch("/health");
    out.textContent = `${res.status}: ${await res.text()}`;
  } catch (err) {
    out.textContent = `Error: ${err.message}`;
  }
});

document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const out = document.getElementById("auth-output");
  const formData = new FormData(e.target);
  const payload = Object.fromEntries(formData.entries());

  try {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (res.ok && data.token) {
      authToken = data.token;
      out.textContent = "Autenticación correcta.";
    } else {
      out.textContent = `Respuesta (${res.status}): ${JSON.stringify(data)}`;
    }
    e.target.reset();
  } catch (err) {
    out.textContent = `Error de red: ${err.message}`;
  }
});

document.getElementById("btn-liquidaciones").addEventListener("click", async () => {
  const out = document.getElementById("liquidaciones-output");
  try {
    const headers = {};
    if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

    const res = await fetch(`${API_BASE}/liquidaciones`, { headers });
    const data = await res.json();
    out.textContent = JSON.stringify(data, null, 2);
  } catch (err) {
    out.textContent = `Error: ${err.message}`;
  }
});