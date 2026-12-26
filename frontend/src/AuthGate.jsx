import { ForgotPassword } from "./Recovery.jsx";
import { useState, useEffect, useRef } from "react";

const GOOGLE_CLIENT_ID = "411335291591-o3is7u3a3keubfnq53o7qsm05lcfgrtj.apps.googleusercontent.com";
const originalFetch = window.fetch.bind(window);

// Adds the token to every backend request
window.fetch = async (url, options = {}) => {
  const token = sessionStorage.getItem("token");
  if (!token || !String(url).includes("/api/code/")) return originalFetch(url, options);

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const response = await originalFetch(url, { ...options, headers });
  if (response.status === 401) {
    sessionStorage.removeItem("token");
    window.location.reload();
  }
  return response;
};

const styles = `
.auth-page { position: fixed; inset: 0; overflow: auto; display: flex; padding: 24px; box-sizing: border-box;
  background: radial-gradient(circle at top right, #174552, #0b1633 55%, #141b48); }
.auth-box { width: 100%; max-width: 420px; margin: auto; text-align: center; }
.auth-brand { color: #fff; font-size: 30px; font-weight: 800; margin-bottom: 20px; }
.auth-brand span { color: #35c98f; }
.auth-card { background: #fff; color: #0b1633; border-radius: 22px; padding: 36px 32px; display: grid; gap: 14px; }
.auth-card h1 { font-size: 24px; margin: 0; color: #0b1633; line-height: 1.3; }
.auth-card p { margin: 0 0 6px; }
.auth-google { display: flex; justify-content: center; min-height: 44px; }
.auth-card input, .auth-card button { font: inherit; padding: 14px 16px; border-radius: 12px;
  border: 1px solid #d5d8e3; background: #fff; color: #0b1633; box-sizing: border-box; width: 100%; }
.auth-card button { font-weight: 700; cursor: pointer; }
.auth-card button.primary { background: #0b7a53; border-color: #0b7a53; color: #fff; }
.auth-card button:disabled { opacity: .6; cursor: wait; }
.auth-card input:focus-visible, .auth-card button:focus-visible { outline: 3px solid #35c98f; outline-offset: 2px; }
.auth-card .auth-error { color: #b3261e; margin: 0; }

/* Graph viewer theme */
.auth-page { background: radial-gradient(circle at top right, #2a1d15, #0d1317 50%, #090d10); }
.auth-brand span { color: #d18a4d; }
.auth-hero li::before { color: #d18a4d; }
.auth-graph path { stroke: #d18a4d; }
.auth-graph circle { fill: #141c21; stroke: #d18a4d; }
.auth-card { background: #11181d; color: #eef2f4; border: 1px solid #263137; border-top: 4px solid #d18a4d; }
.auth-card h1 { color: #eef2f4; }
.auth-card p { color: #8fa0a8; }
.auth-card input, .auth-card button { background: #0d1317; color: #eef2f4; border-color: #2f3b42; }
.auth-card button.primary { background: linear-gradient(135deg, #e09a5c, #b96f35); border-color: #d18a4d; color: #111; }
.auth-card input:focus-visible, .auth-card button:focus-visible { outline-color: #d18a4d; }
.auth-card .auth-error { color: #ff8a80; }

.pw { position: relative; }
.auth-card .pw input { padding-right: 52px; }
.auth-card .pw button.eye { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); width: auto;
  padding: 8px; border: none; background: transparent; box-shadow: none; display: flex; color: #8fa0a8; }
`;

export default function AuthGate({ apiUrl, children }) {
  const token = sessionStorage.getItem("token");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const googleRef = useRef(null);
  const [show, setShow] = useState(false);

  async function send(path, body) {
    setBusy(true);
    setError("");
    try {
      const response = await originalFetch(`${apiUrl}/api/auth/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.ok) {
        const data = await response.json();
        sessionStorage.setItem("token", data.token);
        const jwt = body.credential || data.token;
        const claims = JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        sessionStorage.setItem("account", body.credential ? claims.email : claims.sub);
        window.location.reload();
        return;
      }
      if (path === "google") setError("Google sign-in failed. Please try again.");
      else if (response.status === 401) setError("Wrong username or password.");
      else if (response.status === 409) setError("That username is taken. Try another.");
      else if (response.status === 400) setError("Use 3-30 letters or numbers for the username and 8-64 characters for the password.");
      else setError(`The server returned error ${response.status}. Try again shortly.`);
    } catch {
      setError("Cannot reach the server. Wait a minute and try again.");
    } finally {
      setBusy(false);
    }
  }

  // Loads Google's script and draws the button
  useEffect(() => {
    if (token) return;
    const draw = () => {
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: ({ credential }) => send("google", { credential }),
      });
      window.google.accounts.id.renderButton(googleRef.current,
        { theme: "outline", size: "large", shape: "pill", text: "signin_with" });
    };
    if (window.google?.accounts) return draw();
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = draw;
    document.head.appendChild(script);
    return () => { script.onload = null; };
  }, []);

  if (token) return children;

  return (
    <div className="auth-page">
      <style>{styles}</style>
      <div className="auth-box">
        <div className="auth-brand">Graph<span>RAG</span>.</div>
        <form className="auth-card"
          onSubmit={(e) => { e.preventDefault(); send("login", { username: username.trim(), password }); }}>
          <h1>Sign in to review your code</h1>
          <p>Only you can see your code graph.</p>
          <div className="auth-google" ref={googleRef} />
          <input aria-label="Username" placeholder="Username" autoComplete="username"
            value={username} onChange={(e) => setUsername(e.target.value)} />
          <div className="pw">
            <input aria-label="Password" type={show ? "text" : "password"} placeholder="Password (8+ characters)"
              autoComplete="current-password" value={password}
              onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="eye" onClick={() => setShow(!show)}
              aria-label={show ? "Hide password" : "Show password"}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
                {!show && <path d="M4 4l16 16" />}
              </svg>
            </button>
          </div>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? "Please wait..." : "Sign in"}
          </button>
          <button type="button" disabled={busy}
            onClick={() => send("register", { username: username.trim(), password })}>
            Create account
          </button>
          <ForgotPassword apiUrl={apiUrl} />
          {error && <p className="auth-error" role="alert">{error}</p>}
        </form>
      </div>
    </div>
  );
}