// Havelheide placement toolkit (Bauplan 19 E6 b): site checks for buildings on the analytic terrain and the snapping rules of the
// town houses / barns (rotation = multiple of 90 degrees, outer wall faces on even world coordinates: AI nav cell centres are odd).
import { pathDistIn } from '../paths.js';
import { riverX, RIVER, BASES, FLAGS, LAKES, CANAL, PIT } from './plan.js';
import { ROADS, RAILS } from './roads.js';
import { havelHeight as hAt, AIRFIELDS } from './terrain.js';
import { ellipseE, nearestOn } from './geo.js';
import { onRunway } from '../airfield.js';

export const QUARTER = Math.PI / 2;
const LINES = [...ROADS, ...RAILS];

/** Half extents (world x, z) of a house with local size w x d after rotation by a multiple of 90 degrees. */
export const halfExt = (p) => (Math.abs(Math.round(p.rot / QUARTER)) % 2 === 1 ? [p.d / 2, p.w / 2] : [p.w / 2, p.d / 2]);

/** Rotation (multiple of 90 deg) whose local +z (door side) points from (x,z) toward (tx,tz). */
export function facing(x, z, tx, tz) {
  const dx = tx - x, dz = tz - z;
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? QUARTER : -QUARTER;
  return dz > 0 ? 0 : Math.PI;
}

/** Snap the centre so every outer wall face lies on an even world coordinate. */
export function aligned(type, x, z, rot, w, d, extra = {}) {
  const [hx, hz] = halfExt({ rot, w, d }), ev = (v, h) => 2 * Math.round((v + h) / 2) - h;
  return { type, x: ev(x, hx), z: ev(z, hz), rot, w, d, ...extra };
}
export const house = (x, z, rot, w = 12, d = 8) => aligned('townhouse', x, z, rot, w, d);
export const barn = (x, z, rot, w = 14, d = 8) => aligned('barn', x, z, rot, w, d);

/** Is (x, z) wet ground (any lake, canal, pit, river incl. banks)? m = extra margin in metres. */
export function wetAt(x, z, m = 0) {
  if (Math.abs(x - riverX(z)) < RIVER.halfWidth + RIVER.bankWidth + 4 + m) return true;
  for (const L of LAKES) if (ellipseE(L, x, z) < 1 + (14 + m) / Math.min(L.rx, L.ry)) return true;
  if (x > -40 && x < 1060 && z > -660 && z < -340 && nearestOn(CANAL.line, CANAL.cum, x, z).d < CANAL.halfWidth + CANAL.bankWidth + m) return true;
  return ellipseE(PIT, x, z) < 1.12;
}

/** Site check for a building p (kept off roads / rails / water / posts / bases / runways, flat, not overlapping `placed`). */
export function fits(p, placed, o = {}) {
  const [hx, hz] = halfExt(p), m = 1.5, road = o.road ?? 4.5;
  let mn = Infinity, mx = -Infinity;
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const x = p.x + (i / 2) * (hx + m), z = p.z + (j / 2) * (hz + m), h = hAt(x, z);
      mn = Math.min(mn, h); mx = Math.max(mx, h);
      if (h < 0.6 || pathDistIn(LINES, x, z) < road || wetAt(x, z)) return false;
    }
  }
  if (mx - mn > (o.flat ?? 0.9)) return false;
  const r = Math.hypot(hx, hz);
  if (FLAGS.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < (o.flag ?? 14) + r)) return false;
  if (Object.values(BASES).some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 36 + r)) return false;
  if (AIRFIELDS.some((F) => onRunway(F, p.x, p.z, 26 + r))) return false;
  return !placed.some((q) => {
    const [qx, qz] = halfExt(q);
    return Math.abs(q.x - p.x) < hx + qx + (o.gap ?? 4) && Math.abs(q.z - p.z) < hz + qz + (o.gap ?? 4);
  });
}
