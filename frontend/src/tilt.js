// Tilts cards toward the mouse
const targets = ".land-card, .auth-card, .mini-stat";
let last = null;

function reset() {
  if (last) last.style.transform = "";
  last = null;
}

if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.addEventListener("pointermove", (e) => {
    const card = e.target.closest?.(targets);
    if (card !== last) reset();
    if (!card) return;
    last = card;
    const box = card.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    const size = card.matches(".auth-card") ? 5 : 14;
    card.style.transform = `perspective(800px) rotateX(${-y * size}deg) rotateY(${x * size}deg) translateZ(8px)`;
  });
  document.addEventListener("pointerleave", reset);
}