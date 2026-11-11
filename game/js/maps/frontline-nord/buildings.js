// Frontlinie Nord buildings (Ausbaustufe 15, E3): enterable two-storey town houses in the east (plan.js TOWN block) and farmsteads
// with barns on the western farmland. Pure placement data for PROPS ('townhouse' = destruct/b-town.js, 'barn' = destruct/b-barn.js);
// the stairs, doors and floors are built there. Every site is checked against the analytic terrain: flat, off roads, off the river,
// off posts / bases / helicopter pads, no overlap. Rotations are multiples of 90 degrees (door and stair axes snap to the AI nav grid).
import { mulberry32 } from '../../core/noise.js';
import { pathDistIn } from '../paths.js';
import { RIVER, BASES, FLAGS, HELI_PADS, LANES, CROSS_PATHS, TOWN } from './plan.js';
import { frontlineNordHeight as hAt } from './terrain.js';

const ROADS = [...Object.values(LANES), ...CROSS_PATHS];
const riverX = (z) => RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period);
const QUARTER = Math.PI / 2;

/** Half extents (world x, z) of a house with local size w x d after rotation by a multiple of 90 degrees. */
const halfExt = (p) => (Math.abs(Math.round(p.rot / QUARTER)) % 2 === 1 ? [p.d / 2, p.w / 2] : [p.w / 2, p.d / 2]);

/** Rotation (multiple of 90 deg) whose local +z (the door side) points from (x,z) toward (tx,tz). */
function facing(x, z, tx, tz) {
  const dx = tx - x, dz = tz - z;
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? QUARTER : -QUARTER;
  return dz > 0 ? 0 : Math.PI;
}

/** Site check for a building (not yet in `placed`): flat, dry, off roads / river / posts / pads / bases. */
function fits(p, placed) {
  const [hx, hz] = halfExt(p), m = 1.5;
  let mn = Infinity, mx = -Infinity;
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const x = p.x + (i / 2) * (hx + m), z = p.z + (j / 2) * (hz + m), h = hAt(x, z);
      mn = Math.min(mn, h); mx = Math.max(mx, h);
      if (h < 0.4 || pathDistIn(ROADS, x, z) < 4.5) return false;
      if (Math.abs(x - riverX(z)) < RIVER.halfWidth + RIVER.bankWidth + 3) return false;
    }
  }
  if (mx - mn > 0.9) return false;
  const r = Math.hypot(hx, hz);
  if (FLAGS.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < 16 + r)) return false;
  if (HELI_PADS.some((h) => Math.hypot(h.x - p.x, h.z - p.z) < 14 + r)) return false;
  if (Object.values(BASES).some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 38 + r)) return false;
  return !placed.some((q) => {
    const [qx, qz] = halfExt(q);
    return Math.abs(q.x - p.x) < hx + qx + 4 && Math.abs(q.z - p.z) < hz + qz + 4;
  });
}

/** Snap a centre so that every outer wall face lies on an even world coordinate (AI nav cell centres are odd: no cell centre inside a wall). */
function aligned(type, x, z, rot, w, d) {
  const [hx, hz] = halfExt({ rot, w, d }), ev = (v, h) => 2 * Math.round((v + h) / 2) - h;
  return { type, x: ev(x, hx), z: ev(z, hz), rot, w, d };
}
const house = (x, z, rot, w = 12, d = 8) => aligned('townhouse', x, z, rot, w, d);
const barn = (x, z, rot, w = 14, d = 8) => aligned('barn', x, z, rot, w, d);

/** Town: candidate lattice (28 x 30 m) over the town block, each house faces the nearest road; some are skipped for gaps. */
function townHouses(rnd, placed) {
  const out = [];
  const nearestRoad = (x, z) => {
    let best = Infinity, bx = x, bz = z;
    for (const line of ROADS) for (const [rx, rz] of line) {
      const d = Math.hypot(rx - x, rz - z);
      if (d < best) { best = d; bx = rx; bz = rz; }
    }
    return [bx, bz];
  };
  const sizes = [[12, 8], [12, 8], [12, 10], [14, 8]];
  for (let z = TOWN.z0 + 8; z <= TOWN.z1 - 8; z += 30) {
    for (let x = TOWN.x0 + 10; x <= TOWN.x1 - 10; x += 28) {
      const jx = x + (rnd() - 0.5) * 8, jz = z + (rnd() - 0.5) * 8;
      if (rnd() < 0.22) continue;
      const [rx, rz] = nearestRoad(jx, jz), [w, d] = sizes[Math.floor(rnd() * sizes.length)];
      const p = house(jx, jz, facing(jx, jz, rx, rz), w, d);
      if (fits(p, [...placed, ...out])) out.push(p);
    }
  }
  return out;
}

/** Farmstead: house on the north side of the yard (door to the yard), barns left / right, mirrored by rot. Offsets are in yard space. */
function farm(cx, cz, rot, rnd, placed) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const at = (ox, oz) => [cx + ox * c + oz * s, cz - ox * s + oz * c];
  const slots = [
    { o: [0, -15], rot: 0, make: (x, z, r) => house(x, z, r, 12, 8) },
    { o: [-19, 3], rot: QUARTER, make: (x, z, r) => barn(x, z, r) },
    { o: [19, 5], rot: -QUARTER, make: (x, z, r) => (rnd() < 0.6 ? barn(x, z, r, 14, 8) : house(x, z, r, 12, 8)) },
  ];
  const out = [];
  for (const sl of slots) {
    const [x, z] = at(...sl.o), p = sl.make(x, z, sl.rot + rot);
    if (fits(p, [...placed, ...out])) out.push(p);
  }
  return out;
}

const FARMS = [
  [-232, 68, 0], [-310, 118, 0.0], [-132, 172, 0], [-176, -104, Math.PI], [-300, -58, QUARTER],
  [-120, 112, Math.PI], [-62, -36, 0], [-262, -140, Math.PI], [368, -108, Math.PI], [372, 112, 0],
];
const SHIFTS = [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14], [24, 10], [-24, -10], [10, 26], [-10, -26], [30, -20], [-30, 20]];

/** Try the yard centre and nearby shifts, keep the one that places the most buildings (at least 2). */
function bestFarm(cx, cz, rot, rnd, placed) {
  let best = [];
  for (const [sx, sz] of SHIFTS) {
    const r = mulberry32(Math.round(cx * 7 + cz * 13 + sx * 3 + sz));
    const out = farm(cx + sx, cz + sz, rot, r, placed);
    if (out.length > best.length) best = out;
    if (best.length === 3) break;
  }
  return best.length >= 2 ? best : [];
}

function build() {
  const rnd = mulberry32(8812);
  const placed = [];
  for (const [x, z, rot] of FARMS) placed.push(...bestFarm(x, z, rot, rnd, placed));
  placed.push(...townHouses(rnd, placed));
  return placed;
}

export const BUILDINGS = build();
