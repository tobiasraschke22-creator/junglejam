// Frontlinie Nord detail layer (Ausbaustufe 15 E4), shared placement helpers: building frames, site test for small props, road lookup.
// Pure data / maths on the analytic terrain, no geometry. Used by fences.js, yard-data.js, gravel.js and veg-detail.js.
import { pathDistIn } from '../paths.js';
import { RIVER, BASES, FLAGS, HELI_PADS, LANES, CROSS_PATHS } from './plan.js';
import { frontlineNordHeight as hAt } from './terrain.js';
import { BUILDINGS } from './buildings.js';
import { LANDMARKS } from './landmarks.js';

export { hAt };
export const ROADS = [...Object.values(LANES), ...CROSS_PATHS];
export const riverX = (z) => RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period);
export const hash2 = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

/** World point of building-local (lx, lz): local +z is the door side (same frame as the destruct/b-town*.js and b-barn.js props). */
export function loc(b, lx, lz) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot);
  return [b.x + lx * c + lz * s, b.z - lx * s + lz * c];
}
/** Local coordinates of a world point in the frame of building b. */
export function toLocal(b, x, z) {
  const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z;
  return [dx * c - dz * s, dx * s + dz * c];
}

/** True if (x, z) lies inside a building footprint grown by m metres. */
export function inBuilding(x, z, m) {
  for (const b of BUILDINGS) {
    if (Math.hypot(b.x - x, b.z - z) > 12 + m) continue;
    const [lx, lz] = toLocal(b, x, z);
    if (Math.abs(lx) < b.w / 2 + m && Math.abs(lz) < b.d / 2 + m) return true;
  }
  return false;
}

function segPoint(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return [ax + dx * t, az + dz * t];
}
/** Nearest point on any road polyline: [x, z, distance]. */
export function nearestRoadPoint(x, z) {
  let best = [x, z, Infinity];
  for (const line of ROADS) {
    for (let i = 0; i < line.length - 1; i++) {
      const [qx, qz] = segPoint(x, z, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]), d = Math.hypot(qx - x, qz - z);
      if (d < best[2]) best = [qx, qz, d];
    }
  }
  return best;
}

/** Small-prop site test. o: road (min distance to roads, 3), bm (margin around buildings, 1.2), flag (distance to posts, 12), slope (max height change over 1.6 m, 0.7). */
export function isFree(x, z, o = {}) {
  const h = hAt(x, z);
  if (h < 0.7 || Math.abs(x) > 400 || Math.abs(z) > 320) return false;
  if (Math.abs(x - riverX(z)) < RIVER.halfWidth + RIVER.bankWidth + 2) return false;
  if (Math.abs(hAt(x + 1.6, z) - h) + Math.abs(hAt(x, z + 1.6) - h) > (o.slope ?? 0.7)) return false;
  if (FLAGS.some((f) => Math.hypot(f.x - x, f.z - z) < (o.flag ?? 12))) return false;
  if (HELI_PADS.some((p) => Math.hypot(p.x - x, p.z - z) < 11)) return false;
  if (Object.values(BASES).some((p) => Math.hypot(p.x - x, p.z - z) < 28)) return false;
  if (LANDMARKS.some((l) => Math.hypot(l.x - x, l.z - z) < 5.5)) return false;
  if (inBuilding(x, z, o.bm ?? 1.2)) return false;
  return pathDistIn(ROADS, x, z) >= (o.road ?? 3);
}

/** Resample a polyline every `step` metres: [{ x, z, tx, tz, s }] (t = unit tangent, s = arc length). */
export function resample(line, step) {
  const out = [];
  let s = 0, next = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1], len = Math.hypot(bx - ax, bz - az);
    if (!len) continue;
    const tx = (bx - ax) / len, tz = (bz - az) / len;
    for (; next <= s + len; next += step) out.push({ x: ax + tx * (next - s), z: az + tz * (next - s), tx, tz, s: next });
    s += len;
  }
  return out;
}
