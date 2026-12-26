import { useEffect, useRef } from "react";

export default function Network() {
  const ref = useRef(null);
  const signedIn = sessionStorage.getItem("token");

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = { x: -999, y: -999 };
    let dots = [];
    let frame;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      const count = Math.min(90, Math.floor((canvas.width * canvas.height) / 16000));
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
      }));
    }

    function line(a, b, limit) {
      const gap = Math.hypot(a.x - b.x, a.y - b.y);
      if (gap > limit) return;
      ctx.strokeStyle = `rgba(119,141,169,${0.35 * (1 - gap / limit)})`;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      dots.forEach((d, i) => {
        d.x += d.vx;
        d.y += d.vy;
        if (d.x < 0 || d.x > canvas.width) d.vx *= -1;
        if (d.y < 0 || d.y > canvas.height) d.vy *= -1;
        ctx.fillStyle = "rgba(224,225,221,.8)";
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
        for (let j = i + 1; j < dots.length; j++) line(d, dots[j], 130);
        line(d, mouse, 180);
      });
      if (!still) frame = requestAnimationFrame(draw);
    }

    const move = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; };
    const restart = () => { cancelAnimationFrame(frame); resize(); draw(); };
    restart();
    window.addEventListener("resize", restart);
    window.addEventListener("pointermove", move);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", restart);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  if (signedIn) return null;

  return (
    <>
      <style>{`
        .net { position: fixed; inset: 0; z-index: 0; background: radial-gradient(circle at 80% 10%, #1b263b, #0d1b2a 45%, #0a1420); }
        body .land, body .auth-page { background: transparent; z-index: 1; }
      `}</style>
      <canvas className="net" ref={ref} aria-hidden="true" />
    </>
  );
}