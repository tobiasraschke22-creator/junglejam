// Havelheide villages and the manor (Bauplan 19 E6 b): six Angerdoerfer (houses ring a green, the church stands beside it) and the Gutshof
// Rohrbach (manor house, barns, silo, courtyard walls). Pure placement data for PROPS ('townhouse' / 'barn' / 'silo' / 'wall', destruct/);
// every site is checked on the analytic terrain by hv-place.js. CHURCHES are static fieldstone churches drawn by hv-church.js.
import { mulberry32 } from '../../core/noise.js';
import { VILLAGES, SITES } from './sites.js';
import { facing, house, barn, fits, QUARTER, halfExt } from './hv-place.js';
import { havelHeight as hAt } from './terrain.js';
import { pathDistIn } from '../paths.js';
import { ROADS } from './roads.js';

export const CHURCHES = [];
const SIZES = [[12, 8], [12, 8], [12, 10], [14, 8], [12, 8]];
const wall = (x, z, len, rot, h = 1.5) => ({ type: 'wall', x, z, rot, len, h, material: 'stone' });

/** Church footprint (9 x 17 incl. the tower) beside the green: the first angle with 12 m clear of every road, flat enough. */
function church(v, placed, rnd) {
  for (let k = 0; k < 48; k++) {
    const a = rnd() * 6.283 + k * 0.7, R = 14 + (k % 4) * 5, x = v.x + Math.cos(a) * R, z = v.z + Math.sin(a) * R;
    if (pathDistIn(ROADS, x, z) < 12) continue;
    const rot = facing(x, z, v.x, v.z), p = { type: 'church', x, z, rot, w: 9, d: 17 };       // local +z (the tower) points to the green
    if (fits(p, placed, { road: 9, flat: 2.2, gap: 3 })) { CHURCHES.push({ x, z, rot, id: v.id }); return p; }
  }
  return null;
}

function village(v, placed) {
  const rnd = mulberry32(v.x * 31 + v.z * 17 + 5), out = [], cap = v.cap ?? 6;
  if (v.church) { const c = church(v, placed, rnd); if (c) placed.push(c); }
  for (const [rad, step] of [[v.r * 0.52, 19], [v.r * 0.8, 22]]) {
    const n = Math.round(6.283 * rad / step), a0 = rnd() * 6.283;
    for (let k = 0; k < n && out.length < cap; k++) {
      const a = a0 + (k / n) * 6.283 + (rnd() - 0.5) * 0.12, x = v.x + Math.cos(a) * rad, z = v.z + Math.sin(a) * rad;
      if (rnd() < 0.18) continue;
      const [w, d] = SIZES[Math.floor(rnd() * SIZES.length)], rot = facing(x, z, v.x, v.z);
      const p = rad > v.r * 0.7 && rnd() < 0.45 ? barn(x, z, rot, 14, 8) : house(x, z, rot, w, d);
      if (Math.hypot(x - v.x, z - v.z) + Math.hypot(...halfExt(p)) > v.r - 2) continue;   // stays on the flat pad
      if (fits(p, [...placed, ...out])) out.push(p);
    }
  }
  return out;
}

/** Gutshof Rohrbach: manor house north, stable south, barns left and right of the courtyard, silo, walls closing the courtyard corners. */
function manor(placed) {
  const S = SITES.gutshof, cx = S.x, cz = S.z + 4, out = [];
  const add = (p) => { if (fits(p, [...placed, ...out], { gap: 3, flat: 1.4 })) out.push(p); };
  add(house(cx, cz - 21, 0, 18, 10));
  add(barn(cx - 30, cz + 2, QUARTER, 16, 8));
  add(barn(cx + 30, cz + 2, -QUARTER, 16, 8));
  add(barn(cx, cz + 26, Math.PI, 20, 8));
  const wl = [[-13, 17, 10], [13, 17, 10], [-22, -10, 8], [22, -10, 8]];
  for (const [dx, dz, len] of wl) if (hAt(cx + dx, cz + dz) > 0.6) out.push(wall(cx + dx, cz + dz, len, 0));
  const sx = cx + 41, sz = cz - 16;
  if (fits({ type: 'silo', x: sx, z: sz, rot: 0, w: 6, d: 6 }, [...placed, ...out])) out.push({ type: 'silo', x: sx, z: sz, rot: 0 });
  return out;
}

export function buildVillages(placed) {
  const out = [];
  for (const v of VILLAGES) out.push(...village(v, [...placed, ...out]));
  out.push(...manor([...placed, ...out]));
  return out;
}
