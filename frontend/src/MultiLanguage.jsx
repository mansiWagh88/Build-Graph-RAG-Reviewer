import { useState } from "react";

const languages = ["Python", "JavaScript", "TypeScript", "C", "C++", "C#", "Go", "PHP"];
const box = { width: "100%", boxSizing: "border-box", padding: 12, borderRadius: 10, border: "1px solid #415a77", background: "#0d1b2a", color: "#e0e1dd", font: "inherit" };
const button = { ...box, width: "auto", cursor: "pointer", fontWeight: 700 };

export default function MultiLanguage({ apiUrl }) {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState("Python");
  const [code, setCode] = useState("");
  const [result, setResult] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(task) {
    if (!code.trim()) return setResult("Paste some code first.");
    setBusy(true);
    setResult("Please wait...");
    try {
      const response = await window.fetch(`${apiUrl}/api/code/multi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, code, task }),
      });
      if (!response.ok) throw new Error();
      setResult((await response.json()).result);
    } catch {
      setResult("Request failed. Try again shortly.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button style={{ ...button, position: "fixed", left: 20, bottom: 20, zIndex: 1000, borderRadius: 999 }} onClick={() => setOpen(true)}>Other languages</button>
      {open && (
        <div style={{ position: "fixed", inset: 0, zIndex: 1100, overflow: "auto", padding: 24, background: "rgba(10,20,32,.97)", color: "#e0e1dd", textAlign: "left" }}>
          <div style={{ maxWidth: 800, margin: "0 auto", display: "grid", gap: 12 }}>
            <h2 style={{ color: "#e0e1dd", margin: 0 }}>AI review and tests</h2>
            <select style={box} value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
              {languages.map((name) => <option key={name}>{name}</option>)}
            </select>
            <textarea style={{ ...box, minHeight: 220, fontFamily: "monospace" }} value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste your code here" />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button style={button} disabled={busy} onClick={() => run("review")}>AI review</button>
              <button style={button} disabled={busy} onClick={() => run("tests")}>Generate tests</button>
              <button style={button} onClick={() => setOpen(false)}>Close</button>
            </div>
            <pre style={{ ...box, whiteSpace: "pre-wrap" }}>{result}</pre>
          </div>
        </div>
      )}
    </>
  );
}