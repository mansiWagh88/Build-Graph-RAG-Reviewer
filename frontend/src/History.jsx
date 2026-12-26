import { RecoveryCode } from "./Recovery.jsx";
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

const styles = `
.dock, .drawer { font-family: inherit; color: #eef2f4; box-sizing: border-box; text-align: left; }
.dock { position: fixed; right: 20px; bottom: 20px; z-index: 1000; width: 280px; padding: 14px; border-radius: 18px;
  background: rgba(17,24,29,.94); border: 1px solid rgba(119,141,169,.45); box-shadow: 0 16px 40px rgba(0,0,0,.55); backdrop-filter: blur(10px); }
.who { display: flex; align-items: center; gap: 12px; margin-bottom: 12px; }
.avatar { width: 40px; height: 40px; flex: none; border-radius: 50%; display: grid; place-items: center; font-weight: 800; color: #111; background: linear-gradient(135deg,#e0e1dd,#5c7a9c); }
.who small { display: block; color: #8fa0a8; }
.who strong { display: block; max-width: 195px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; }
.row { display: flex; gap: 8px; }
.btn { flex: 1; padding: 10px 14px; border-radius: 10px; font: inherit; font-weight: 700; cursor: pointer; border: 1px solid #415a77; background: #1b263b; color: #eef2f4; transition: background .15s; }
.btn:hover { border-color: #778da9; }
.btn.out { background: rgba(239,68,68,.14); border-color: rgba(239,68,68,.55); color: #ff8a80; }
.btn.out:hover { background: #c62828; color: #fff; }
.btn:focus-visible { outline: 3px solid #778da9; outline-offset: 2px; }
.drawer { position: fixed; top: 0; bottom: 0; right: 0; width: min(440px,100%); overflow: auto; z-index: 1100; padding: 22px; background: #0d1b2a; border-left: 1px solid rgba(119,141,169,.45); box-shadow: -20px 0 50px rgba(0,0,0,.6); }
.head { display: flex; align-items: center; justify-content: space-between; }
.head h2 { margin: 0; color: #eef2f4; }
.head .btn, .entry .btn { flex: none; padding: 7px 14px; }
.entry { margin-top: 14px; padding: 14px; border-radius: 14px; background: #1b263b; border: 1px solid #2c3e5a; }
.meta { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; color: #8fa0a8; }
.tag { color: #e0e1dd; font-weight: 800; }
.entry pre { white-space: pre-wrap; max-height: 130px; overflow: auto; padding: 10px; border-radius: 8px; background: #080c0e; color: #cfe3d8; font-size: 12px; }
`;

export default function History({ apiUrl }) {
  const [items, setItems] = useState(null);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState("");
  const [menu, setMenu] = useState(false);
  const account = sessionStorage.getItem("account") || "user";

  async function open() {
    setMessage("Loading...");
    setItems([]);
    try {
      const response = await window.fetch(`${apiUrl}/api/code/history`);
      if (!response.ok) throw new Error();
      const data = await response.json();
      setItems(data);
      setMessage(data.length ? "" : "No history yet. Analyze some code to start.");
    } catch {
      setMessage("Could not load history.");
    }
  }

  function logout() {
    sessionStorage.clear();
    window.location.reload();
  }

  return (
    <>
      <style>{styles}</style>
      <div className="dock">
        {menu && (
          <div className="menu">
            <small>Signed in as</small>
            <strong title={account}>{account}</strong>
            <button className="btn" onClick={() => { setMenu(false); open(); }}>History</button>
            <RecoveryCode apiUrl={apiUrl} />
            <button className="btn out" onClick={logout}>Log out</button>
          </div>
        )}
        <button className="orb" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Account menu">
          {account[0].toUpperCase()}
        </button>
      </div>
      {items && (
        <div className="drawer">
          <div className="head">
            <h2>Your history</h2>
            <button className="btn" onClick={() => setItems(null)}>Close</button>
          </div>
          <p>{message}</p>
          {items.map((item) => (
            <div className="entry" key={item.createdAt}>
              <div className="meta">
                <span className="tag">{item.content.startsWith("http") ? "REPOSITORY" : "JAVA CODE"}</span>
                <span>{new Date(item.createdAt).toLocaleString()}</span>
              </div>
              <pre>{item.content}</pre>
              <button className="btn" onClick={() => { navigator.clipboard.writeText(item.content); setCopied(item.createdAt); }}>
                {copied === item.createdAt ? "Copied" : "Copy"}
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}