// Gebirge land decoration (pure data, decoration only): prayer-flag-like strings (plain coloured cloth, no text) across the passes,
// ruined watchtowers on the ridge crests, low terrace retaining walls between the field strips, small rubble heaps at flags and passes.
// Built by decor-hard.js (poles, walls, towers) and world/mountain-cloth.js (cloth).
import { mulberry32 } from '../../core/noise.js';
import { pathDistIn } from '../paths.js';
import { PASSES, RIDGES, FLAGS, LANES, CROSS_PATHS, VILLAGES } from './plan.js';
import { spread, fits } from './villages.js';
import { gebirgeHeight as H } from './terrain.js';
import { fieldBelt, fieldPatch, fieldStripe } from './surface.js';
import { PROPS } from './layout.js';
import { AIRFIELDS } from './airfields.js';
import { runwayAt } from '../airfield.js';

const ROADS = [...Object.values(LANES), ...CROSS_PATHS];
const rnd = mulberry32(8200);

export const PRAYER = [];     // { a: [x, y, z], b: [x, y, z], pole: true }  string between two poles (y = top of the pole)
export const TOWERS = [];     // { x, z, yaw }
export const TERRACE = [];    // { x, z, yaw, len }  low retaining wall pieces
export const HEAPS = [];      // { x, z, yaw }

const propNear = (x, z, r) => PROPS.some((p) => Math.hypot(p.x - x, p.z - z) < (p.type === 'adobe' ? Math.hypot(p.w, p.d) / 2 : p.len ? p.len / 2 : 3) + r);

// prayer-flag strings: two strings along z, 5 m either side of the road, over each of the four ridge passes
for (const p of PASSES.slice(0, 4)) {
  for (const sx of [-1, 1]) {
    const x = p.x + sx * 5.5, ends = [-1, 1].map((e) => [x, p.z + e * 9]);
    if (!ends.every(([ex, ez]) => pathDistIn(ROADS, ex, ez) > 4 && spread(ex, ez, 0.6, 0.6, 0) < 1.6)) continue;
    PRAYER.push({ a: [ends[0][0], H(...ends[0]) + 5.6, ends[0][1]], b: [ends[1][0], H(...ends[1]) + 5.6, ends[1][1]], pole: true });
  }
}
// the village squares and the flag spots get a string as well (poles 6 m apart beside the flag)
for (const f of FLAGS) {
  const ends = [[f.x + 4.5, f.z - 6], [f.x + 4.5, f.z + 6]];
  if (!ends.every(([ex, ez]) => pathDistIn(ROADS, ex, ez) > 4 && spread(ex, ez, 0.6, 0.6, 0) < 1.2 && !propNear(ex, ez, 1.5))) continue;
  PRAYER.push({ a: [ends[0][0], H(...ends[0]) + 4.8, ends[0][1]], b: [ends[1][0], H(...ends[1]) + 4.8, ends[1][1]], pole: true });
}

// ruined watchtowers: first flat enough spot near points on the two main ridges
function spot(x, z, maxR) {
  for (let r = 0; r <= maxR; r += 3) for (let k = 0; k < Math.max(1, r * 1.2); k++) {
    const a = k * 2.4 + r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (spread(px, pz, 2.6, 2.6, 0) < 2.3 && pathDistIn(ROADS, px, pz) > 12 && !propNear(px, pz, 6) && !runwayAt(AIRFIELDS, px, pz, 14)) return [px, pz];
  }
  return null;
}
for (const R of RIDGES.slice(0, 2)) for (const t of [0.2, 0.5, 0.78]) {
  const i = Math.min(R.pts.length - 2, Math.floor(t * (R.pts.length - 1))), u = t * (R.pts.length - 1) - i;
  const [a, b] = [R.pts[i], R.pts[i + 1]], s = spot(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 14);
  if (s) TOWERS.push({ x: s[0], z: s[1], yaw: rnd() * 3.14 });
}

// terrace retaining walls: where the field stripes change downhill, a 3 m stone lip across the slope
for (const v of VILLAGES) {
  for (let x = v.x - v.r - 30; x <= v.x + v.r + 30; x += 2.7) for (let z = v.z - v.r - 30; z <= v.z + v.r + 30; z += 2.7) {
    const px = x + rnd() * 1.2, pz = z + rnd() * 1.2, d = Math.hypot(px - v.x, pz - v.z);
    if (d < v.r + 3 || d > v.r + 24 || fieldBelt(px, pz) * fieldPatch(px, pz) < 0.45) continue;
    const h = H(px, pz), gx = (H(px + 1, pz) - H(px - 1, pz)) / 2, gz = (H(px, pz + 1) - H(px, pz - 1)) / 2, g = Math.hypot(gx, gz);
    if (g < 0.12 || g > 0.7) continue;
    const dx = -gx / g, dz = -gz / g, qx = px + dx * 2.2, qz = pz + dz * 2.2;
    if (fieldStripe(px, pz, h) === fieldStripe(qx, qz, H(qx, qz))) continue;
    const wx = px + dx * 1.1, wz = pz + dz * 1.1;
    if (pathDistIn(ROADS, wx, wz) < 5 || propNear(wx, wz, 2) || runwayAt(AIRFIELDS, wx, wz, 12)) continue;
    TERRACE.push({ x: wx, z: wz, yaw: Math.atan2(-gx, -gz), len: 3 });
  }
}

// small rubble heaps near the flags and the pass bunkers
for (const p of [...FLAGS, ...PASSES.slice(0, 4)]) for (let k = 0; k < 2; k++) {
  const a = rnd() * 6.28, d = 8 + rnd() * 5, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
  if (fits(x, z, 1.2, 1.2, 0, 0.8, 3.5) && !propNear(x, z, 1.5)) HEAPS.push({ x, z, yaw: rnd() * 6.28 });
}
