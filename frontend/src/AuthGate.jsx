import { useState } from "react";

const originalFetch = window.fetch.bind(window);

// Adds the token to every backend request
window.fetch = async (url, options = {}) => {
  const token = sessionStorage.getItem("token");
  const isApi = String(url).includes("/api/code/");
  if (!token || !isApi) return originalFetch(url, options);

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const response = await originalFetch(url, { ...options, headers });

  if (response.status === 401) {
    sessionStorage.removeItem("token");
    window.location.reload();
  }
  return response;
};

export default function AuthGate({ apiUrl, children }) {
  const [token, setToken] = useState(sessionStorage.getItem("token"));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(action) {
    setBusy(true);
    setError("");
    try {
      const response = await originalFetch(`${apiUrl}/api/auth/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) {
        setError(action === "login"
          ? "Wrong username or password."
          : "Use a new username (3-30 letters or numbers) and a password of 8-64 characters.");
        return;
      }
      const data = await response.json();
      sessionStorage.setItem("token", data.token);
      setToken(data.token);
    } catch {
      setError("Cannot reach the server.");
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    sessionStorage.removeItem("token");
    window.location.reload();
  }

  if (token) {
    return (
      <>
        <button onClick={logout}
          style={{ position: "fixed", bottom: 16, right: 16, zIndex: 1000 }}>
          Log out
        </button>
        {children}
      </>
    );
  }

  return (
    <div style={{ maxWidth: 320, margin: "80px auto", display: "grid", gap: 12 }}>
      <h2>Sign in</h2>
      <input placeholder="Username" value={username}
        onChange={(e) => setUsername(e.target.value)} />
      <input type="password" placeholder="Password" value={password}
        onChange={(e) => setPassword(e.target.value)} />
      <button disabled={busy} onClick={() => submit("login")}>Log in</button>
      <button disabled={busy} onClick={() => submit("register")}>Create account</button>
      {error && <p style={{ color: "#ff8a80" }}>{error}</p>}
    </div>
  );
}