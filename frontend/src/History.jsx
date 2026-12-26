import { useState } from "react";

const authFetch = window.fetch;

// Saves every successful analysis
window.fetch = async (url, options) => {
  const response = await authFetch(url, options);
  const path = String(url);
  if (response.ok && (path.endsWith("/api/code/analyze") || path.endsWith("/api/code/analyze-project"))) {
    const content = path.endsWith("-project") ? JSON.parse(options.body).projectPath : options.body;
    authFetch(path.replace(/analyze(-project)?$/, "history"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    }).catch(() => {});
  }
  return response;
};

const button = { padding: "8px 16px", borderRadius: 999, border: "none", background: "#0b7a53", color: "#fff", fontWeight: 700, cursor: "pointer" };

export default function History({ apiUrl }) {
  const [items, setItems] = useState(null);
  const [message, setMessage] = useState("");

  async function open() {
    setMessage("Loading...");
    setItems([]);
    try {
      const response = await window.fetch(`${apiUrl}/api/code/history`);
      if (!response.ok) throw new Error();
      const data = await response.json();
      setItems(data);
      setMessage(data.length ? "" : "No history yet.");
    } catch {
      setMessage("Could not load history.");
    }
  }

  return (
    <>
      <button style={{ ...button, position: "fixed", bottom: 144, right: 24, zIndex: 1000 }} onClick={open}>History</button>
      {items && (
        <div style={{ position: "fixed", top: 0, bottom: 0, right: 0, width: "min(420px, 100%)", overflow: "auto", zIndex: 1100, padding: 20, boxSizing: "border-box", background: "#fff", color: "#0b1633", textAlign: "left" }}>
          <button style={button} onClick={() => setItems(null)}>Close</button>
          <h2 style={{ color: "#0b1633" }}>Your history</h2>
          <p>{message}</p>
          {items.map((item) => (
            <div key={item.createdAt} style={{ borderTop: "1px solid #d5d8e3", padding: "12px 0" }}>
              <strong>{new Date(item.createdAt).toLocaleString()}</strong>
              <pre style={{ whiteSpace: "pre-wrap", maxHeight: 120, overflow: "auto" }}>{item.content}</pre>
              <button style={button} onClick={() => navigator.clipboard.writeText(item.content)}>Copy</button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}