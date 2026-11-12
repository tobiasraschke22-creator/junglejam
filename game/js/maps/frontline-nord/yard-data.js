// Frontlinie Nord small props (E4), placement data only: barrels, crate stacks, bins, tyre stacks, round hay bales, wood piles around
// the farmsteads and houses; laundry racks, mailboxes, street lamps in the town and flagpoles at the three posts. Every spot is checked
// with isFree (flat, dry, off roads / buildings / posts). clutter.js builds the solids, veg-detail.js hangs the cloth on LAUNDRY / FLAGPOLES.
import { mulberry32 } from '../../core/noise.js';
import { FLAGS } from './plan.js';
import { townMask } from './zones.js';
import { BUILDINGS } from './buildings.js';
import { loc, isFree, resample, ROADS, hash2 } from './detail-geo.js';

export const ITEMS = [];      // { kind: 'barrel'|'crate'|'bin'|'tyres'|'bale'|'pile'|'mailbox', x, z, rot, c }
export const LAUNDRY = [];    // { a: [x, z], b: [x, z], drop }
export const LAMPS = [];      // { x, z, dx, dz } (dx, dz = unit vector toward the road)
export const FLAGPOLES = [];  // { x, z, h, c } (c = cloth colour)

const BARREL_C = [[1.7, 0.7, 0.4], [0.35, 0.6, 1.5], [0.45, 1.25, 0.55], [1.3, 1.3, 1.3]];
const BIN_C = [[0.5, 0.75, 0.55], [0.55, 0.6, 0.65]];
const FLAG_C = [[2.3, 1.9, 0.4], [0.5, 1.7, 0.6], [2.0, 2.0, 1.9]];

/** Add item at building-local (lx, lz) when the world spot is free; returns whether it was added. */
function at(b, kind, lx, lz, rnd, extra = {}) {
  const [x, z] = loc(b, lx, lz);
  if (!isFree(x, z, { road: 1.6, bm: 0.5, flag: 10, slope: 1.0 }) || ITEMS.some((i) => Math.hypot(i.x - x, i.z - z) < 0.9)) return false;
  ITEMS.push({ kind, x, z, rot: rnd() * 6.28, ...extra });
  return true;
}

function farmYard(b, rnd) {
  const hw = b.w / 2, hd = b.d / 2, pick = () => (rnd() < 0.5 ? -1 : 1);
  const s = pick();
  if (b.type === 'barn') {
    for (let i = 0; i < 3; i++) at(b, 'bale', s * (hw + 1.8 + (i % 2) * 1.9), -hd + 1.5 + i * 2.2, rnd);                  // hay bales beside the long wall
    for (let i = 0; i < 2; i++) at(b, 'tyres', -s * (hw + 1.4), -hd + 1 + i * 2, rnd, { n: 2 + Math.floor(rnd() * 2) });
    at(b, 'pile', 0, -hd - 1.3, rnd);                                                                                      // wood pile at the back wall
    for (let i = 0; i < 3; i++) at(b, 'barrel', -s * (hw + 0.9), hd - 0.8 - i * 0.8, rnd, { c: BARREL_C[Math.floor(rnd() * 4)] });
    at(b, 'crate', s * (hw - 0.6), hd + 1.3, rnd, { n: 2 });
  } else {
    at(b, 'barrel', s * (hw + 0.9), hd - 1, rnd, { c: BARREL_C[Math.floor(rnd() * 4)] });
    at(b, 'barrel', s * (hw + 0.9), hd - 1.9, rnd, { c: BARREL_C[Math.floor(rnd() * 4)] });
    at(b, 'pile', -s * (hw + 1.4), -1, rnd);
    at(b, 'crate', -s * (hw - 0.5), hd + 1.2, rnd, { n: 3 });
    at(b, 'bin', s * (hw + 0.9), -hd + 1.2, rnd, { c: BIN_C[0] });
    const [ax, az] = loc(b, -s * (hw + 3.2), -hd + 1), [bx, bz] = loc(b, -s * (hw + 6.2), -hd + 1);                       // laundry rack: two posts, a line
    if (isFree(ax, az, { road: 2, bm: 0.5, flag: 10 }) && isFree(bx, bz, { road: 2, bm: 0.5, flag: 10 })) LAUNDRY.push({ a: [ax, az], b: [bx, bz], drop: 0.7 });
  }
}

function townYard(b, rnd) {
  const hw = b.w / 2, hd = b.d / 2, s = rnd() < 0.5 ? -1 : 1;
  at(b, 'mailbox', s * 1.7, hd + 2.9, rnd);
  at(b, 'bin', -s * (hw + 0.8), -hd * 0.3, rnd, { c: BIN_C[Math.floor(rnd() * 2)] });
  if (rnd() < 0.7) at(b, 'bin', -s * (hw + 0.8), hd * 0.1, rnd, { c: BIN_C[1] });
  if (rnd() < 0.5) at(b, 'barrel', s * (hw + 0.8), -hd + 1, rnd, { c: BARREL_C[Math.floor(rnd() * 4)] });
  if (rnd() < 0.35) at(b, 'crate', s * (hw + 0.9), hd - 1.2, rnd, { n: 2 });
  if (rnd() < 0.3) {
    const [ax, az] = loc(b, s * (hw + 2.5), -hd - 1), [bx, bz] = loc(b, s * (hw + 5.3), -hd - 1);
    if (isFree(ax, az, { road: 2, bm: 0.5 }) && isFree(bx, bz, { road: 2, bm: 0.5 })) LAUNDRY.push({ a: [ax, az], b: [bx, bz], drop: 0.65 });
  }
}

BUILDINGS.forEach((b, i) => {
  const rnd = mulberry32(6100 + i * 31);
  if (townMask(b.x, b.z) > 0.3) townYard(b, rnd); else farmYard(b, rnd);
});

// street lamps: every 24 m along the roads inside the town, alternating sides
ROADS.forEach((line, ri) => {
  resample(line, 24).forEach((p, i) => {
    if (townMask(p.x, p.z) < 0.7) return;
    const side = (i + ri) % 2 ? 1 : -1, nx = -p.tz * side, nz = p.tx * side, x = p.x + nx * 4.4, z = p.z + nz * 4.4;
    if (isFree(x, z, { road: 3.4, bm: 1.2, flag: 6 }) && !LAMPS.some((l) => Math.hypot(l.x - x, l.z - z) < 12)) LAMPS.push({ x, z, dx: -nx, dz: -nz });
  });
});

// flagpoles: four around the market square, two beside the other posts (ring radius 14 m, outside the cover)
FLAGS.forEach((f, fi) => {
  const n = fi === 2 ? 4 : 2;
  for (let i = 0; i < n; i++) {
    const a = (fi === 2 ? Math.PI / 4 : fi * 0.9) + (i * Math.PI * 2) / n + (hash2(fi, i) - 0.5) * 0.2, x = f.x + Math.cos(a) * 14, z = f.z + Math.sin(a) * 14;
    if (isFree(x, z, { road: 2.5, bm: 1, flag: 10, slope: 1.2 })) FLAGPOLES.push({ x, z, h: 7, c: FLAG_C[(fi + i) % 3], post: fi });
  }
});
