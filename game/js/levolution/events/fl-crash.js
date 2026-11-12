// Frontlinie Nord events 2 + 3 (silo, water tower): shared helpers. Direction of the fall (towards the nearest house or barn) and the
// damage when the tall structure comes down: crush everyone nearby (noScore), break walls and roofs of the neighbouring buildings.
import { coreOf, hurtArea, sound, v3 } from './common.js';

const HOUSES = ['townhouse', 'barn'];

/** Unit vector (dx, dz) from the structure towards the nearest building within 40 m, else a random direction. */
export function fallDirection(ctx, obj) {
  let best = null, bd = 40;
  for (const o of coreOf(ctx)?.objs || []) {
    if (!HOUSES.includes(o.type)) continue;
    const d = Math.hypot(o.x - obj.x, o.z - obj.z);
    if (d < bd) { bd = d; best = o; }
  }
  const a = Math.random() * Math.PI * 2;
  const dx = best ? best.x - obj.x : Math.cos(a), dz = best ? best.z - obj.z : Math.sin(a), l = Math.hypot(dx, dz) || 1;
  return { dx: dx / l, dz: dz / l, target: best };
}

/** Impact of a falling structure at `at` ({x, y, z} ground point). opts: { radius (crush), dmg, blast (structure radius), power }. */
export function impact(ctx, H, at, opts = {}) {
  const gy = at.y;
  hurtArea(ctx, at.x, at.z, opts.radius ?? 6.5, opts.dmg ?? 130, 'debris', { y: gy, hy: 8 });
  ctx.destruct.explode(v3(at.x, gy + 1.2, at.z), opts.blast ?? 8, opts.power ?? 650, null);   // wrecks the wall / roof parts next to it
  H.fx.cloud(at.x, gy + 1, at.z, 12, { speed: 5, up: 1.5, size0: 2, size1: 8, life: 5, alpha: 0.32, spread: 7 });
  H.shake(1.2, 1.8, at, 120);
  sound(ctx, 'levo_crash', at, 1); sound(ctx, 'debris_impact_heavy', at, 1);
}
