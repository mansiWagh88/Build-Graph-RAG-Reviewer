import { useEffect, useState } from "react";

const styles = `
.land { position: fixed; inset: 0; overflow: auto; text-align: left; color: #eef2f4;
  background: radial-gradient(circle at 80% 10%, #121016, #09080c 45%, #050406); }
.land-in { max-width: 1100px; margin: 0 auto; padding: 24px; }
.land-nav { display: flex; justify-content: space-between; align-items: center; }
.land-brand { font-size: 26px; font-weight: 800; }
.land-brand span, .land h1 span { color: #8b3dd6; }
.land-btn { font: inherit; font-weight: 700; cursor: pointer; padding: 12px 24px; border-radius: 999px;
  border: 1px solid #8b3dd6; background: transparent; color: #eef2f4; }
.land-btn.main { background: linear-gradient(135deg, #a855f7, #8b3dd6); color: #111; font-size: 17px; }
.land-btn:hover { filter: brightness(1.15); }
.land-btn:focus-visible { outline: 3px solid #ede4fb; outline-offset: 3px; }
.land-hero { display: flex; flex-wrap: wrap; gap: 40px; align-items: center; padding: 56px 0; }
.land-hero > * { flex: 1 1 340px; }
.land h1 { color: #eef2f4; font-size: clamp(34px, 5vw, 56px); line-height: 1.1; margin: 0 0 18px; }
.land p { color: #9fb0b8; line-height: 1.6; }
.land svg { width: 100%; max-width: 440px; }
.land svg path { stroke: #8b3dd6; stroke-width: 2; fill: none; stroke-dasharray: 6 6; }
.land svg circle { fill: #121016; stroke: #8b3dd6; stroke-width: 3; }
.land svg text { fill: #eef2f4; font-size: 12px; font-weight: 700; text-anchor: middle; }
.land svg .changed { stroke: #67d69b; fill: #15281f; }
.land svg .hit { stroke: #ffb703; }
.land-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; }
.land-card { padding: 20px; border-radius: 18px; background: #121016; border: 1px solid #2a2233; border-top: 3px solid #8b3dd6; }
.land-card h3 { color: #ede4fb; margin: 0 0 6px; font-size: 17px; }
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
          <div className="land-links"><a href="#how">How it works</a><a href="#features">Features</a></div>
          <button className="land-btn" onClick={() => setStarted(true)}>Sign in</button>
        </div>

        <div className="land-hero">
          <div>
            <div className="land-pill">Graph-RAG Code Intelligence</div>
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

        <div className="land-steps" id="how">
          <div><b>1</b>Paste Java code or a GitHub link</div>
          <div><b>2</b>Explore the method graph</div>
          <div><b>3</b>Review and test with AI</div>
        </div>

        <div className="land-cards" id="features">
          {features.map(([title, text]) => (
            <div className="land-card" key={title}><h3>{title}</h3><p>{text}</p></div>
          ))}
        </div>
      </div>
    </div>
  );
}