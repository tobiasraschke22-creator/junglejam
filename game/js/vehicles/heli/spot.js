// Free landing spot for a helicopter: dry, level ground, no building / tree / wall under the skids, rotor clear of tall things.
// findHeliSpot searches rings around the wanted point and returns the nearest free spot (never starts a heli inside a building).
import { MAP } from '../../config.js';
import { ROTOR_R } from './model.js';

const HULL_R = 3.4;                       // skids + hull: nothing taller than 0.3 m inside this radius
const ROTOR_CLEAR = ROTOR_R + 0.8;        // rotor disc: nothing between 2.2 and 4.2 m above the ground inside this radius
const FOOT = [[0, 0]];
for (let a = 0; a < 8; a++) FOOT.push([Math.cos(a * Math.PI / 4) * 2.8, Math.sin(a * Math.PI / 4) * 2.8]);
const isRb = (c) => c.data && (c.data.vehicle || c.data.rbBody);
const _l = [];

/** Distance from (x,z) to the box bounds b (0 inside). */
const boxDist = (b, x, z) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));

/** Is (x,z) a usable helicopter spot right now (terrain, water, obstacles, map edge)? */
export function heliSpotFree(ctx, x, z) {
  const P = ctx.physics, edge = MAP.size / 2 - 10;
  if (Math.abs(x) > edge || Math.abs(z) > edge) return false;
  let mn = 1e9, mx = -1e9;
  for (const [dx, dz] of FOOT) { const h = P.heightAt(x + dx, z + dz); if (h < mn) mn = h; if (h > mx) mx = h; }
  if (mx - mn > 0.7 || mn < MAP.waterLevel + 1.0) return false;
  if (P.flood && P.flood.depthAt && P.flood.depthAt(x, z) > 0) return false;
  const gy = mx, cs = P.query(x - ROTOR_CLEAR, z - ROTOR_CLEAR, x + ROTOR_CLEAR, z + ROTOR_CLEAR, _l);
  for (const c of cs) {
    if (!c.active || isRb(c)) continue;
    const b = P.bounds(c), d = boxDist(b, x, z);
    if (d < HULL_R && b.maxY > gy + 0.3 && b.minY < gy + 3.2) return false;
    if (d < ROTOR_CLEAR && b.maxY > gy + 2.2 && b.minY < gy + 4.2) return false;
  }
  return true;
}

/**
 * Nearest free spot to (x, z). taken = [{x, z}] spots of other helicopters (kept 12 m apart).
 * Returns { x, z, yaw, moved } (moved = metres away from the wanted point); when nothing is free within 60 m the wanted point is
 * returned with moved = -1 so the caller can skip the spawn.
 */
export function findHeliSpot(ctx, x, z, yaw = 0, taken = []) {
  const apart = (px, pz) => !taken.some((t) => Math.hypot(t.x - px, t.z - pz) < 12);
  if (apart(x, z) && heliSpotFree(ctx, x, z)) return { x, z, yaw, moved: 0 };
  for (let r = 3; r <= 60; r += 3) {
    const n = Math.max(8, Math.round(r * 1.2)), a0 = r * 0.7;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (apart(px, pz) && heliSpotFree(ctx, px, pz)) return { x: px, z: pz, yaw, moved: r };
    }
  }
  return { x, z, yaw, moved: -1 };
}
