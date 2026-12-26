import { useState } from "react";
import { createPortal } from "react-dom";

export function RecoveryCode({ apiUrl }) {
  async function create() {
    if (!window.confirm("Create a new recovery code? Any old code stops working.")) return;
    const response = await window.fetch(`${apiUrl}/api/code/recovery-code`, { method: "POST" });
    if (!response.ok) return window.alert("Recovery codes are only for username accounts.");
    const data = await response.json();
    window.prompt("Copy this code and keep it safe. It is shown only once.", data.code);
  }
  return <button className="btn" onClick={create}>Code</button>;
}

export function ForgotPassword({ apiUrl }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ username: "", code: "", password: "" });
  const [message, setMessage] = useState("");

  async function reset() {
    setMessage("Please wait...");
    try {
      const response = await fetch(`${apiUrl}/api/auth/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      setMessage(response.ok ? "Password changed. You can sign in now."
        : "Check your username and code. The password needs 8-64 characters.");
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
      <button type="button" onClick={() => setOpen(true)}>Forgot password?</button>
      {open && createPortal(
        <div style={{ position: "fixed", inset: 0, zIndex: 1300, display: "flex", padding: 20, background: "rgba(0,0,0,.75)" }}>
          <div className="auth-card" style={{ margin: "auto", width: "100%", maxWidth: 380 }}>
            <h1>Reset password</h1>
            {field("username", "Username")}
            {field("code", "Recovery code")}
            {field("password", "New password", "password")}
            <button type="button" className="primary" onClick={reset}>Change password</button>
            <button type="button" onClick={() => setOpen(false)}>Close</button>
            <p role="status">{message}</p>
          </div>
        </div>, document.body)}
    </>
  );
}