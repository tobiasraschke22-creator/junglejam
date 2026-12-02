// Altstadt: a sandstorm rolls over the old town. For about 40 s (5 s build-up, 30 s full, 5 s fading) the fog thickens to a few
// metres of sight, turns sand-coloured, the sun dims and a dust veil covers the screen; bots see only a third as far. Nothing is
// destroyed and nobody is hurt, so it never blocks play. The weather module rewrites fog density / colour and sun every frame,
// so this event scales them AFTER it (levoEvent.update runs after world.update).
import { ease } from './common.js';

const UP = 5, HOLD = 30, DOWN = 5, SAND = [0.82, 0.70, 0.5];

export function create(ctx, H) {
  const fog = ctx.scene.fog, sun = ctx.render.sun;   // (fog is always a FogExp2 on the city maps)
  let t = 0, veil = null, diff = null, diff0 = 0, dead = false, out = null;
  const base = { d: 0, r: 0, g: 0, b: 0, s: 0 };   // what the weather module wrote last (it rewrites fog / sun every frame; if it does not, we keep our own base)

  const level = () => (t < UP ? ease(t / UP) : t < UP + HOLD ? 1 : Math.max(0, ease(1 - (t - UP - HOLD) / DOWN)));
  function restore() {
    if (out) { fog.density = base.d; fog.color.setRGB(base.r, base.g, base.b); sun.intensity = base.s; out = null; }
    if (diff) diff.viewDist = diff0;
    veil?.remove(); veil = null;
  }
  return {
    delay: 170,
    title: 'SANDSTURM!',
    start() {
      veil = document.createElement('div');
      Object.assign(veil.style, {
        position: 'fixed', inset: '0', zIndex: '5', pointerEvents: 'none', opacity: '0',
        background: 'radial-gradient(ellipse at 50% 55%, rgba(206,176,128,0.35) 0%, rgba(196,162,112,0.7) 60%, rgba(180,146,98,0.9) 100%)',
      });
      document.body.appendChild(veil);
      diff = ctx.ai?.S?.diff || null; diff0 = diff ? diff.viewDist : 0;
      H.shake(0.05, 1.5);
    },
    update(dt) {
      if (dead) return true;
      try {
        t += dt;
        const k = level();
        if (!out || Math.abs(fog.density - out.d) > 1e-7 || Math.abs(sun.intensity - out.s) > 1e-6) {   // someone (weather) wrote fresh values: new base
          base.d = fog.density; base.r = fog.color.r; base.g = fog.color.g; base.b = fog.color.b; base.s = sun.intensity;
        }
        fog.density = base.d * (1 + 7 * k);
        fog.color.setRGB(base.r + (SAND[0] - base.r) * 0.85 * k, base.g + (SAND[1] - base.g) * 0.85 * k, base.b + (SAND[2] - base.b) * 0.85 * k);
        sun.intensity = base.s * (1 - 0.45 * k);
        out = { d: fog.density, s: sun.intensity };
        if (veil) veil.style.opacity = (0.6 * k).toFixed(3);
        if (diff) diff.viewDist = diff0 * (1 - 0.68 * k);
        if (t >= UP + HOLD + DOWN) { restore(); return true; }
      } catch (e) { dead = true; restore(); throw e; }
      return false;
    },
    finish() { restore(); },
  };
}
