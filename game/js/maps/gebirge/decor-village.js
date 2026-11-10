// Gebirge village decoration (pure data, decoration only): ring walls with gates, wells, market stalls, parked trucks, wood piles,
// rubble heaps and laundry lines. Everything is placed with the same ground / road / river test as the houses (villages.js fits),
// never on a road, and the wall rings keep wide gaps so bots and vehicles still get in. Built by decor-hard.js and world/mountain-cloth.js.
import { mulberry32 } from '../../core/noise.js';
import { pathDistIn } from '../paths.js';
import { VILLAGES, LANES, CROSS_PATHS } from './plan.js';
import { fits } from './villages.js';
import { gebirgeHeight as H } from './terrain.js';
import { PROPS } from './layout.js';

const ROADS = [...Object.values(LANES), ...CROSS_PATHS];
const radiusOf = (p) => (p.type === 'adobe' ? Math.hypot(p.w, p.d) / 2 + 1 : p.type === 'wall' ? p.len / 2 + 0.5 : p.type === 'bunker' ? 4 : 1.5);
const blocked = (x, z, r, self) => PROPS.some((p) => p !== self && Math.hypot(p.x - x, p.z - z) < radiusOf(p) + r);
const roadGap = (x, z) => pathDistIn(ROADS, x, z);
const near = (v, list, r) => list.filter((p) => Math.hypot(p.x - v.x, p.z - v.z) < r);

export const WALLS = [];       // { x, z, yaw, len, h }
export const GATES = [];       // { x, z, yaw, off }  pillars at +-off along the wall direction
export const WELLS = [];       // { x, z }
export const STALLS = [];      // { x, z, yaw, c1, c2 }
export const TRUCKS = [];      // { x, z, yaw, col, wreck }
export const PILES = [];       // { x, z, yaw, kind: 'wood' | 'rubble' }
export const LAUNDRY = [];     // { a: [x, y, z], b: [x, y, z], drop }

const AWN = [[0.85, 0.25, 0.2], [0.9, 0.75, 0.3], [0.25, 0.5, 0.8], [0.9, 0.9, 0.85], [0.3, 0.6, 0.35]];
const TRUCK_COL = [[1.6, 0.65, 0.4], [0.7, 1.0, 1.5], [1.25, 1.2, 0.95], [0.75, 1.15, 0.65]];

VILLAGES.forEach((v, vi) => {
  const rnd = mulberry32(7100 + vi * 31);
  const houses = near(v, PROPS.filter((p) => p.type === 'adobe'), v.r + 4);

  // ring walls (two rings at the terrace edge), gaps at roads and every few segments (gate pillars where a road crosses)
  for (const R of [v.r - 2.6, v.r + 2.2]) {
    const N = Math.round((Math.PI * 2 * R) / 5.4);
    for (let i = 0; i < N; i++) {
      const a = v.rot + ((i + 0.5) / N) * Math.PI * 2, x = v.x + Math.cos(a) * R, z = v.z + Math.sin(a) * R;
      const yaw = Math.atan2(-Math.cos(a), -Math.sin(a)), skip = i % 7 === 3 || rnd() < 0.22;
      if (roadGap(x, z) < 6.5) {
        const at = (s) => [x + s * Math.cos(yaw) * 4.3, z - s * Math.sin(yaw) * 4.3];
        const ok = [-1, 1].every((s) => { const [qx, qz] = at(s); return roadGap(qx, qz) > 3.4 && fits(qx, qz, 0.6, 0.6, 0, 1.2, 0); });
        if (ok && R < v.r && !blocked(x, z, 2)) GATES.push({ x, z, yaw, off: 4.3 });
        continue;
      }
      if (skip || !fits(x, z, 2.7, 0.4, yaw, 1.4, 3.5) || blocked(x, z, 1.6)) continue;
      WALLS.push({ x, z, yaw, len: 5.2, h: 1.1 + rnd() * 0.9 });
    }
  }

  // well + stall near the centre (n >= 5 villages get a stall)
  const place = (r0, r1, fit, count) => {
    for (let k = 0; k < count; k++) {
      const a = rnd() * Math.PI * 2, d = r0 + rnd() * (r1 - r0), x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d;
      if (fit(x, z)) return [x, z, a];
    }
    return null;
  };
  const w = place(3, 12, (x, z) => fits(x, z, 1.4, 1.4, 0, 0.8, 2.8) && !blocked(x, z, 2.2), 60);
  if (w) WELLS.push({ x: w[0], z: w[1] });
  if (v.n >= 5) {
    const s = place(4, 14, (x, z) => fits(x, z, 2, 1.6, 0, 0.6, 3.5) && !blocked(x, z, 3.2) && !(w && Math.hypot(x - w[0], z - w[1]) < 6.5), 200);
    if (s) STALLS.push({ x: s[0], z: s[1], yaw: Math.atan2(v.x - s[0], v.z - s[1]), c1: AWN[Math.floor(rnd() * 5)], c2: AWN[Math.floor(rnd() * 5)] });
  }
  if (vi < 6 && vi !== 2) {                                                    // parked trucks (one rusty wreck at the south-west village)
    const yw = rnd() * 3.14, t = place(6, v.r,  (x, z) => fits(x, z, 3, 1.5, yw, 0.7, 3.2) && !blocked(x, z, 3.6) && [...STALLS, ...WELLS].every((o) => Math.hypot(o.x - x, o.z - z) > 7), 250);
    if (t) TRUCKS.push({ x: t[0], z: t[1], yaw: yw, col: TRUCK_COL[vi % 4], wreck: vi === 3 });
  }

  // wood piles beside houses, rubble beside every second house
  houses.forEach((p, i) => {
    const c = Math.cos(p.rot), s = Math.sin(p.rot), side = i % 2 ? -1 : 1, lx = side * (p.w / 2 + 1.1), lz = (rnd() - 0.5) * (p.d - 2);
    const x = p.x + lx * c + lz * s, z = p.z - lx * s + lz * c;
    if (roadGap(x, z) > 3.5 && fits(x, z, 0.8, 0.5, p.rot, 1.2, 0) && !blocked(x, z, 1, p)) PILES.push({ x, z, yaw: p.rot, kind: i % 3 === 0 ? 'rubble' : 'wood' });
  });

  // laundry lines between two near houses (roof height)
  for (let i = 0; i < houses.length; i++) for (let j = i + 1; j < houses.length; j++) {
    const a = houses[i], b = houses[j], d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < 6.5 || d > 14 || rnd() > 0.5 || roadGap((a.x + b.x) / 2, (a.z + b.z) / 2) < 3) continue;
    LAUNDRY.push({ a: [a.x, H(a.x, a.z) + 3.4, a.z], b: [b.x, H(b.x, b.z) + 3.4, b.z], drop: 0.9 + rnd() * 0.3, sag: 0.5 + d * 0.03 });
  }
});
