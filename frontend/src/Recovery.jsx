import { useState } from "react";
import { createPortal } from "react-dom";

const post = (send, url, body) => send(url, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export function RecoveryCode({ apiUrl }) {
  async function save() {
    const email = window.prompt("Enter your email for password reset:");
    if (!email) return;
    const response = await post(window.fetch, `${apiUrl}/api/code/recovery-email`, { email });
    window.alert(response.ok ? "Email saved."
      : "Could not save. Check the address. Google accounts do not need this.");
  }
  return <button className="btn" onClick={save}>Recovery email</button>;
}

export function ForgotPassword({ apiUrl }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ username: "", code: "", password: "" });
  const [message, setMessage] = useState("");

  async function submit(path, success) {
    setMessage("Please wait...");
    try {
      const response = await post(fetch, `${apiUrl}/api/auth/${path}`, form);
      setMessage(response.ok ? success : "Check the code and password (8-64 characters).");
      if (response.ok && path === "forgot") setSent(true);
    } catch {
      setMessage("Cannot reach the server.");
    }
  }

  const field = (name, label, type = "text") => (
    <input type={type} placeholder={label} aria-label={label} value={form[name]}
      onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
  );

  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setSent(false); setMessage(""); }}>Forgot password?</button>
      {open && createPortal(
        <div style={{ position: "fixed", inset: 0, zIndex: 1300, display: "flex", padding: 20, background: "rgba(0,0,0,.75)" }}>
          <div className="auth-card" style={{ margin: "auto", width: "100%", maxWidth: 380 }}>
            <h1>Reset password</h1>
            {field("username", "Username")}
            {sent && field("code", "6-digit code")}
            {sent && field("password", "New password", "password")}
            {sent ? (
              <button type="button" className="primary" onClick={() => submit("reset", "Password changed. You can sign in now.")}>Change password</button>
            ) : (
              <button type="button" className="primary" onClick={() => submit("forgot", "If this account has an email, a code was sent. Check Spam too.")}>Send code</button>
            )}
            <button type="button" onClick={() => setOpen(false)}>Close</button>
            <p role="status">{message}</p>
          </div>
        </div>, document.body)}
    </>
  );
}