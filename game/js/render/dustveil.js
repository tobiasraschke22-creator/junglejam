// Dust veil after close explosions (medium / high only): a full-screen DOM overlay (no WebGL draw call, no render pass).
// A blast near the camera thickens it, it then clears slowly (about 10 s). The centre stays lighter so aiming still works.
// Sits above the canvas and below the HUD. `bright` = scene brightness 0..1 (darker veil at dusk / night).
export function createDustVeil(ctx, { color = [150, 128, 100], bright = 1 } = {}) {
  if (ctx.quality?.key === 'low' || typeof document === 'undefined') return { update() {} };
  document.getElementById('dust-veil')?.remove();
  const k = 0.35 + 0.65 * bright, c = color.map((v) => Math.round(v * k)).join(',');
  const el = document.createElement('div');
  el.id = 'dust-veil';
  Object.assign(el.style, {
    position: 'fixed', inset: '0', zIndex: '5', pointerEvents: 'none', opacity: '0', display: 'none',
    background: `radial-gradient(ellipse at 50% 58%, rgba(${c},0.28) 0%, rgba(${c},0.62) 55%, rgba(${c},0.86) 100%), radial-gradient(circle at 20% 30%, rgba(${c},0.35), transparent 40%), radial-gradient(circle at 80% 70%, rgba(${c},0.35), transparent 45%)`,
  });
  document.body.appendChild(el);
  el.animate?.([{ backgroundPosition: '0% 0%, 0% 0%, 0% 0%' }, { backgroundPosition: '0% 0%, 6% 4%, -5% -3%' }], { duration: 9000, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });
  let v = 0, shown = false;
  ctx.events.on('explosion', (e) => {
    const p = e.position, cam = ctx.camera.position;
    if (!p) return;
    const R = e.radius ?? 5, reach = 10 + R * 1.6, d = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z);
    if (d >= reach) return;
    v = Math.min(0.9, v + Math.pow(1 - d / reach, 1.3) * Math.min(1, 0.35 + R / 7) * 0.8);
  });
  ctx.events.on('matchStart', () => { v = 0; });
  return {
    update(dt) {
      if (v <= 0) { if (shown) { el.style.display = 'none'; shown = false; } return; }
      v = Math.max(0, v - dt * (v > 0.5 ? 0.06 : 0.1));      // thick dust lingers, thin dust goes faster
      if (!shown) { el.style.display = 'block'; shown = true; }
      el.style.opacity = (v * 0.85).toFixed(3);
    },
  };
}
