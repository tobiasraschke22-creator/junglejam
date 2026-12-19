// Gebirge villages: mud-brick compounds ('adobe' houses, adobe walls, cisterns) placed on the village terraces from a seeded spiral.
// Pure data (PROPS entries for js/destruct); the ground check uses the analytic terrain so nothing sits on a slope or on a road.
import { mulberry32 } from '../../core/noise.js';
import { pathDistIn } from '../paths.js';
import { VILLAGES, LANES, CROSS_PATHS, RIVER } from './plan.js';
import { gebirgeHeight } from './terrain.js';
import { AIRFIELDS } from './airfields.js';
import { runwayAt } from '../airfield.js';

const ROADS = [...Object.values(LANES), ...CROSS_PATHS];
const riverX = (z) => RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period);

/** Height spread under a yaw-rotated footprint (half sizes hx, hz). */
export function spread(x, z, hx, hz, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  let mn = Infinity, mx = -Infinity;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const h = gebirgeHeight(x + a * hx * c + b * hz * s, z - a * hx * s + b * hz * c);
    if (h < mn) mn = h; if (h > mx) mx = h;
  }
  return mx - mn;
}

/** True when a footprint is free: flat enough, off the roads and away from the river. */
export function fits(x, z, hx, hz, rot, maxSpread = 0.9, roadGap = 4.5) {
  const r = Math.hypot(hx, hz);
  if (runwayAt(AIRFIELDS, x, z, r + 12)) return false;                // nothing stands on or next to a runway
  return pathDistIn(ROADS, x, z) > r + roadGap && Math.abs(x - riverX(z)) > RIVER.halfWidth + RIVER.bankWidth + r + 2 && spread(x, z, hx, hz, rot) < maxSpread;
}

const face = (x, z, cx, cz) => Math.atan2(cx - x, cz - z);   // local +z (door side) looks at (cx, cz)

function cistern(out, x, z) {
  for (let i = 0; i < 8; i++) {                                   // octagon of low adobe walls
    const a = (i / 8) * Math.PI * 2 + 0.2;
    out.push({ type: 'wall', x: x + Math.cos(a) * 1.7, z: z + Math.sin(a) * 1.7, rot: -a + Math.PI / 2, len: 1.5, h: 1.1, material: 'adobe' });
  }
}

/** Props of one village (houses, courtyard walls, one cistern). */
export function villageProps(v, seed) {
  const rnd = mulberry32(seed), out = [], placed = [];
  const ok = (x, z, r) => placed.every((q) => Math.hypot(q[0] - x, q[1] - z) > q[2] + r + 1.5);
  let placedHouses = 0;
  for (let i = 0; i < 90 && placedHouses < v.n; i++) {
    const a = v.rot + i * 2.399 + (rnd() - 0.5) * 0.5;
    const d = 4 + Math.sqrt((i + 1) / 90) * (v.r - 4) * (0.7 + rnd() * 0.35);
    const x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d;
    const w = 6 + Math.floor(rnd() * 4), dp = 5 + Math.floor(rnd() * 3);
    const rot = face(x, z, v.x, v.z) + (rnd() - 0.5) * 0.7;
    const rr = Math.hypot(w, dp) / 2 + 0.6;
    if (!ok(x, z, rr) || !fits(x, z, w / 2 + 0.6, dp / 2 + 0.6, rot)) continue;
    out.push({ type: 'adobe', x, z, rot, w, d: dp });
    placed.push([x, z, rr]); placedHouses++;
    if (rnd() < 0.55) {                                              // courtyard wall behind the house (local -z side), with a gap
      const cz = -dp / 2 - 3.4, c = Math.cos(rot), s = Math.sin(rot);
      for (const [lx, len] of [[-w / 2 - 0.2, 4.5], [w / 2 + 0.2, 4.5]]) {
        const wx = x + lx * c + cz * s, wz = z - lx * s + cz * c;
        if (fits(wx, wz, 2.3, 0.4, rot, 1.1, 2)) out.push({ type: 'wall', x: wx, z: wz, rot, len, h: 1.9, material: 'adobe' });
      }
    }
  }
  const a0 = v.rot + 1.0;                                            // cistern near the village centre
  for (let k = 0; k < 8; k++) {
    const x = v.x + Math.cos(a0 + k * 0.8) * 3.2, z = v.z + Math.sin(a0 + k * 0.8) * 3.2;
    if (ok(x, z, 2.2) && fits(x, z, 2, 2, 0, 0.5, 3)) { cistern(out, x, z); break; }
  }
  return out;
}

export const VILLAGE_PROPS = VILLAGES.flatMap((v, i) => villageProps(v, 4000 + i * 37));
