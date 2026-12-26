import { useEffect, useState } from "react";

const styles = `
.land { position: fixed; inset: 0; overflow: auto; text-align: left; color: #eef2f4;
  background: radial-gradient(circle at 80% 10%, #33221a, #0d1317 45%, #090d10); }
.land-in { max-width: 1100px; margin: 0 auto; padding: 24px; }
.land-nav { display: flex; justify-content: space-between; align-items: center; }
.land-brand { font-size: 26px; font-weight: 800; }
.land-brand span, .land h1 span { color: #d18a4d; }
.land-btn { font: inherit; font-weight: 700; cursor: pointer; padding: 12px 24px; border-radius: 999px;
  border: 1px solid #d18a4d; background: transparent; color: #eef2f4; }
.land-btn.main { background: linear-gradient(135deg, #e09a5c, #b96f35); color: #111; font-size: 17px; }
.land-btn:hover { filter: brightness(1.15); }
.land-btn:focus-visible { outline: 3px solid #f0b27a; outline-offset: 3px; }
.land-hero { display: flex; flex-wrap: wrap; gap: 40px; align-items: center; padding: 56px 0; }
.land-hero > * { flex: 1 1 340px; }
.land h1 { color: #eef2f4; font-size: clamp(34px, 5vw, 56px); line-height: 1.1; margin: 0 0 18px; }
.land p { color: #9fb0b8; line-height: 1.6; }
.land svg { width: 100%; max-width: 440px; }
.land svg path { stroke: #d18a4d; stroke-width: 2; fill: none; stroke-dasharray: 6 6; }
.land svg circle { fill: #141c21; stroke: #d18a4d; stroke-width: 3; }
.land svg text { fill: #eef2f4; font-size: 12px; font-weight: 700; text-anchor: middle; }
.land svg .changed { stroke: #67d69b; fill: #15281f; }
.land svg .hit { stroke: #ed7257; }
.land-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; }
.land-card { padding: 20px; border-radius: 18px; background: #11181d; border: 1px solid #263137; border-top: 3px solid #d18a4d; }
.land-card h3 { color: #f0b27a; margin: 0 0 6px; font-size: 17px; }
.land-back { position: fixed; top: 16px; left: 16px; z-index: 1200; }
@media (prefers-reduced-motion: no-preference) {
  .land svg path { animation: flow 1.2s linear infinite; }
  .land svg .hit { animation: hit 2.4s ease-in-out infinite; }
  .land svg .late { animation-delay: .6s; }
  @keyframes flow { to { stroke-dashoffset: -24; } }
  @keyframes hit { 50% { fill: #4a211b; } }
}
`;

const features = [
  ["Dependency graph", "See which methods call each other."],
  ["Impact analysis", "Pick a method and find everything that depends on it."],
  ["Code review", "Rule-based checks and a Gemini AI review side by side."],
  ["Test generation", "Get Java test cases for your class."],
  ["Repository scan", "Analyze a public Java repository from GitHub."],
  ["Private history", "Only you can see your graph and past analyses."],
];

export default function Landing({ apiUrl, children }) {
  const signedIn = sessionStorage.getItem("token");
  const [started, setStarted] = useState(false);

  // Wakes the sleeping server early
  useEffect(() => {
    if (!signedIn) fetch(`${apiUrl}/api/auth/wake`).catch(() => {});
  }, []);

  if (signedIn) return children;

  if (started) {
    return (
      <>
        <style>{styles}</style>
        <button className="land-btn land-back" onClick={() => setStarted(false)}>&larr; Home</button>
        {children}
      </>
    );
  }

  return (
    <div className="land">
      <style>{styles}</style>
      <div className="land-in">
        <div className="land-nav">
          <div className="land-brand">Graph<span>RAG</span></div>
          <button className="land-btn" onClick={() => setStarted(true)}>Sign in</button>
        </div>

        <div className="land-hero">
          <div>
            <h1>Know what breaks <span>before you change it.</span></h1>
            <p>GraphRAG turns your Java code into a method graph, shows what a change can affect, and reviews it with AI.</p>
            <button className="land-btn main" onClick={() => setStarted(true)}>Get started &rarr;</button>
          </div>
          <svg viewBox="0 0 400 320" role="img" aria-label="Changing applyDiscount affects calculateTotal and placeOrder">
            <path d="M200 50 L90 165" /><path d="M200 50 L310 165" /><path d="M90 165 L90 275" />
            <circle className="hit late" cx="200" cy="50" r="42" /><text x="200" y="54">placeOrder</text>
            <circle className="hit" cx="90" cy="165" r="42" /><text x="90" y="169">total</text>
            <circle cx="310" cy="165" r="42" /><text x="310" y="169">pay</text>
            <circle className="changed" cx="90" cy="275" r="42" /><text x="90" y="279">discount</text>
          </svg>
        </div>

        <div className="land-steps">
          <div><b>1</b>Paste Java code or a GitHub link</div>
          <div><b>2</b>Explore the method graph</div>
          <div><b>3</b>Review and test with AI</div>
        </div>

        <div className="land-cards">
          {features.map(([title, text]) => (
            <div className="land-card" key={title}><h3>{title}</h3><p>{text}</p></div>
          ))}
        </div>
      </div>
    </div>
  );
}