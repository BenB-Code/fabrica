// Gerbe de confettis sur un canvas plein écran. Un seul effet à la fois,
// réservé aux réussites (badge, partie gagnée).

const COLORS = ['#1F4DFF', '#F5B82E', '#12A66A', '#E0384B', '#15233B', '#7FC4EA'];

export function confettis(canvas, { count = 110, origin = { x: 0.5, y: 0.35 } } = {}) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const g = canvas.getContext('2d'); g.scale(dpr, dpr);
  const parts = Array.from({ length: count }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9; const v = 360 + Math.random() * 520;
    return { x: w * origin.x, y: h * origin.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 6 + Math.random() * 6, h: 3 + Math.random() * 4, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14, c: COLORS[(Math.random() * COLORS.length) | 0], life: 1.3 + Math.random() * 0.9 };
  });
  canvas.hidden = false;
  let last = performance.now(); let t = 0;
  const step = (now) => {
    const dt = Math.min(0.04, (now - last) / 1000); last = now; t += dt;
    g.clearRect(0, 0, w, h); let alive = 0;
    for (const p of parts) {
      if (t > p.life) continue; alive++;
      p.vy += 980 * dt; p.vx *= 0.992; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.min(1, (p.life - t) * 2.5); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore();
    }
    if (alive) requestAnimationFrame(step); else { g.clearRect(0, 0, w, h); canvas.hidden = true; }
  };
  requestAnimationFrame(step);
}
