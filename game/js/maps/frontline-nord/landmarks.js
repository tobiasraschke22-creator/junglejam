// Frontlinie Nord landmarks for the levolution events (Ausbaustufe 15 E8): silos beside barns on the farmland and a water tower between
// the town houses. Pure placement data for PROPS ('silo' = destruct/b-silo.js, 'watertower' = destruct/b-wtower.js). Every site is checked
// against the analytic terrain (flat, dry, off roads / river / posts / pads / bases) and against all buildings of buildings.js.
import { pathDistIn } from '../paths.js';
import { RIVER, BASES, FLAGS, HELI_PADS, LANES, CROSS_PATHS, TOWN } from './plan.js';
import { frontlineNordHeight as hAt } from './terrain.js';
import { BUILDINGS } from './buildings.js';

const ROADS = [...Object.values(LANES), ...CROSS_PATHS];
const riverX = (z) => RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period);
const radiusOf = (b) => Math.hypot(b.w / 2, b.d / 2);
const gapTo = (x, z, b) => Math.hypot(b.x - x, b.z - z) - radiusOf(b);   // distance from a point to the building's bounding circle

/** Site (x, z, radius r) free: flat, dry, 3 m clear of roads, off river / posts / pads / bases and every building. */
function free(x, z, r, placed) {
  let mn = Infinity, mx = -Infinity;
  for (let k = 0; k < 9; k++) {
    const a = (k / 8) * Math.PI * 2, px = k === 8 ? x : x + Math.cos(a) * r, pz = k === 8 ? z : z + Math.sin(a) * r, h = hAt(px, pz);
    if (h < 0.4) return false;
    mn = Math.min(mn, h); mx = Math.max(mx, h);
  }
  if (mx - mn > 0.8 || pathDistIn(ROADS, x, z) < r + 3) return false;
  if (Math.abs(x - riverX(z)) < RIVER.halfWidth + RIVER.bankWidth + r + 3) return false;
  if (FLAGS.some((f) => Math.hypot(f.x - x, f.z - z) < 18 + r)) return false;
  if (HELI_PADS.some((h) => Math.hypot(h.x - x, h.z - z) < 14 + r)) return false;
  if (Object.values(BASES).some((b) => Math.hypot(b.x - x, b.z - z) < 38 + r)) return false;
  return !BUILDINGS.some((b) => gapTo(x, z, b) < r + 2) && !placed.some((q) => Math.hypot(q.x - x, q.z - z) < r + 10);
}

/** Silos (radius 2.3 m) standing 7-9 m beside a barn, at most 3, preferably on the western farmland. */
function silos() {
  const out = [];
  const barns = BUILDINGS.filter((b) => b.type === 'barn').sort((a, b) => a.x - b.x);
  for (const b of barns) {
    if (out.length >= 3) break;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, d = radiusOf(b) + 8;
      const x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d;
      if (free(x, z, 3.4, out)) { out.push({ type: 'silo', x, z, rot: 0 }); break; }
    }
  }
  return out;
}

/** One water tower in the town: close to the centre, with a town house 3-8 m from its edge (the tower falls onto it). */
function waterTower() {
  const cx = (TOWN.x0 + TOWN.x1) / 2, cz = (TOWN.z0 + TOWN.z1) / 2;
  let best = null, bs = Infinity;
  for (let x = TOWN.x0 + 10; x <= TOWN.x1 - 10; x += 3) {
    for (let z = TOWN.z0 + 10; z <= TOWN.z1 - 10; z += 3) {
      if (!free(x, z, 4.4, [])) continue;
      const gap = Math.min(...BUILDINGS.filter((b) => b.type === 'townhouse').map((b) => gapTo(x, z, b)));
      if (gap > 8) continue;
      const s = Math.hypot(x - cx, z - cz);
      if (s < bs) { bs = s; best = { type: 'watertower', x, z, rot: 0 }; }
    }
  }
  return best ? [best] : [];
}

export const LANDMARKS = [...silos(), ...waterTower()];
