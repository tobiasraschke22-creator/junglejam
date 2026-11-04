// Berlin Baustelle: plan data. A fenced 128 x 168 m building site (earth) inside a ring of streets: excavation pit in the middle,
// earth heaps (real terrain, cover + height), two tower cranes, four half-built blocks (columns, slabs, stairs) you can shoot
// apart, containers, pipes, scaffolds. Flags: south-west corner, pit, north-east corner. Team A starts south, team B north.
import { R, sstep, bldSym, createPlan, spawnGrid } from '../citykit.js';

export const SITE = R(-64, 64, -84, 84);
export const ROADS = [
  { ...R(72, 80, -124, 124), name: 'Ostallee', ax: 'z' }, { ...R(-80, -72, -124, 124), name: 'Westallee', ax: 'z' },
  { ...R(-72, 72, -96, -88), name: 'Suedstrasse', ax: 'x' }, { ...R(-72, 72, 88, 96), name: 'Nordstrasse', ax: 'x' },
];
export const SQUARES = [
  { ...R(-30, 30, -114, -99), name: 'Vorplatz S', cx: 0, cz: -106 }, { ...R(-30, 30, 99, 114), name: 'Vorplatz N', cx: 0, cz: 106 },
];

const HEAPS = [[-46, 6, 11, 4.5], [46, -6, 11, 4.5], [-8, -64, 9, 3.2], [8, 64, 9, 3.2], [-14, 28, 8, 2.5], [14, -28, 8, 2.5]];
const PIT = { cx: 0, cz: 0, hx: 13, hz: 9, depth: 2.4, slope: 6 };
/** Earth heaps (cone profile) and the excavation pit (rounded rectangle, 6 m sloped sides). */
export function groundwork(x, z) {
  let h = 0;
  for (const [cx, cz, r, hh] of HEAPS) h += hh * (1 - sstep(0, r, Math.hypot(x - cx, z - cz)));
  const dx = Math.max(Math.abs(x - PIT.cx) - PIT.hx, 0), dz = Math.max(Math.abs(z - PIT.cz) - PIT.hz, 0);
  return h - PIT.depth * (1 - sstep(0, PIT.slope, Math.hypot(dx, dz)));
}

const BUILDINGS = [...bldSym(84, 100, -100, -50, '-x', 'altbau', 4), ...bldSym(84, 100, -46, -8, '-x', 'plattenbau', 5)];

const P = createPlan();
const { add, sym } = P;
// fence: four sides, gates (gaps) on the short sides at x 0 / +-50 and in the middle of the long sides
const fence = (cx, cz, len, rot) => add('sitefence', cx, cz, rot, { len });
for (const sz of [-84, 84]) for (const [a, b] of [[-64, -54], [-46, -10], [10, 46], [54, 64]]) fence((a + b) / 2, sz, b - a, 0);
for (const sx of [-64, 64]) for (const [a, b] of [[-84, -6], [6, 84]]) fence(sx, (a + b) / 2, b - a, Math.PI / 2);
// cranes (jib along the local x axis), half-built blocks with scaffolds
add('crane', -44, -44, 0, { h: 35, jib: 30 }); add('crane', 44, 44, Math.PI, { h: 35, jib: 30 });
for (const [x, z, r] of [[-30, -22, 0], [30, 22, Math.PI], [-34, 46, 0], [34, -46, Math.PI]]) {
  add('rohbau', x, z, r, { w: 16, d: 10, n: 2 });
  const s = r ? -1 : 1;
  add('scaffold', x - 4 * s, z + s * 5.8, r, { w: 8, h: 3 }); add('scaffold', x + 4 * s, z + s * 5.8, r, { w: 8, h: 3 });
}
// containers, pipes, toilets, barriers, crates
for (const [x, z, r, st] of [[-12, -42, 0, 2], [12, 42, Math.PI, 2], [-52, 26, 1.57, 1], [52, -26, 1.57, 1], [-58, -20, 0, 1], [58, 20, 0, 1], [24, -12, 0.3, 1], [-24, 12, 0.3, 1], [0, -70, 0, 1], [0, 70, 0, 1], [-26, 62, 0, 1], [26, -62, 0, 1]]) add('container', x, z, r, { stack: st });
for (const [x, z, r] of [[-8, -48, 0.2], [8, 48, 0.2], [-52, -6, 1.5], [52, 6, 1.5], [22, -40, 0.7], [-22, 40, 0.7]]) add('pipes', x, z, r);
for (const [x, z] of [[58, -34], [-58, 34], [-44, 70], [44, -70], [-60, -50], [60, 50]]) add('toilet', x, z, x * 0.1);
for (const [x, z, r, l, m] of [[-6, -20, 0, 6, 'concrete'], [6, 20, 0, 6, 'concrete'], [18, -22, 1.57, 5, 'sandbag'], [-18, 22, 1.57, 5, 'sandbag'], [-30, -4, 0.4, 5, 'concrete'], [30, 4, 0.4, 5, 'concrete'], [-4, -34, 0, 5, 'sandbag'], [4, 34, 0, 5, 'sandbag'], [48, 40, 1.2, 6, 'concrete'], [-48, -40, 1.2, 6, 'concrete']]) add('wall', x, z, r, { len: l, h: m === 'sandbag' ? 1.2 : 1.1, material: m });
for (const [x, z] of [[-20, -56], [20, 56], [-56, 8], [56, -8], [34, 8], [-34, -8], [-10, 52], [10, -52]]) add('crateStack', x, z, x * 0.1);
// streets
for (let z = -112; z <= 112; z += 18) { sym('lamp', 70.4, z, 0, {}, { mz: false, arm: true }); sym('lamp', 81.6, z + 9, Math.PI, {}, { mz: false, arm: true }); }
for (const z of [-104, -70, -40, 20, 60, 92]) { add('car', 76, z, Math.PI / 2, { color: 0x1f3a6e + z * 777 }); add('car', -76, -z, -Math.PI / 2, { color: 0xd8d8d2 + z * 311 }); }
for (const x of [-50, -20, 28, 56]) { add('car', x, -92, 0, { color: 0x7a8791 + x * 991 }); add('car', -x, 92, Math.PI, { color: 0xb3262b + x * 733 }); }
sym('kiosk', 66, -80, -Math.PI / 2, {}, { mz: true }); sym('scaffold', 83.4, -66, Math.PI / 2, { w: 8, h: 3 });
for (const [x, z] of [[-24, -108], [24, -108], [-24, 108], [24, 108]]) add('crateStack', x, z, x * 0.1);
export const PROPS = [...BUILDINGS, ...P.props];

export const WAYPOINTS = [
  { id: 'grube', x: 0, z: 0, weight: 3.4 }, { id: 'grubeS', x: 0, z: -14, weight: 1.4 }, { id: 'grubeN', x: 0, z: 14, weight: 1.4 },
  { id: 'eckeSW', x: -52, z: -70, weight: 2.6 }, { id: 'eckeNE', x: 52, z: 70, weight: 2.6 }, { id: 'eckeSE', x: 52, z: -70, weight: 1.2 }, { id: 'eckeNW', x: -52, z: 70, weight: 1.2 },
  { id: 'roh1', x: -30, z: -22, weight: 1.8, climb: true }, { id: 'roh2', x: 30, z: 22, weight: 1.8, climb: true }, { id: 'roh3', x: -34, z: 46, weight: 1.6, climb: true }, { id: 'roh4', x: 34, z: -46, weight: 1.6, climb: true },
  { id: 'haldeW', x: -46, z: 6, weight: 1.2 }, { id: 'haldeO', x: 46, z: -6, weight: 1.2 }, { id: 'haldeS', x: -8, z: -64, weight: 1.2 }, { id: 'haldeN', x: 8, z: 64, weight: 1.2 },
  { id: 'torS', x: 0, z: -86, weight: 1.4 }, { id: 'torN', x: 0, z: 86, weight: 1.4 }, { id: 'torSW', x: -50, z: -86, weight: 1 }, { id: 'torSE', x: 50, z: -86, weight: 1 }, { id: 'torNW', x: -50, z: 86, weight: 1 }, { id: 'torNE', x: 50, z: 86, weight: 1 },
  { id: 'mittW', x: -40, z: 0, weight: 1 }, { id: 'mittO', x: 40, z: 0, weight: 1 }, { id: 'vorS', x: 0, z: -104, weight: 0.8 }, { id: 'vorN', x: 0, z: 104, weight: 0.8 },
  { id: 'ostS', x: 76, z: -52, weight: 1 }, { id: 'ostN', x: 76, z: 52, weight: 1 }, { id: 'westS', x: -76, z: -52, weight: 1 }, { id: 'westN', x: -76, z: 52, weight: 1 },
  { id: 'blkO1', x: 92, z: -75, weight: 1.2, climb: true }, { id: 'blkO2', x: 92, z: -27, weight: 1.2, climb: true }, { id: 'blkW1', x: -92, z: -75, weight: 1.2, climb: true }, { id: 'blkW2', x: -92, z: -27, weight: 1.2, climb: true },
  { id: 'blkO3', x: 92, z: 75, weight: 1.2, climb: true }, { id: 'blkO4', x: 92, z: 27, weight: 1.2, climb: true }, { id: 'blkW3', x: -92, z: 75, weight: 1.2, climb: true }, { id: 'blkW4', x: -92, z: 27, weight: 1.2, climb: true },
];
export const LANES = {
  south: [[-70, -92], [0, -92], [70, -92]], north: [[-70, 92], [0, 92], [70, 92]],
  west: [[-76, -108], [-76, 108]], east: [[76, -108], [76, 108]], center: [[0, -100], [0, -60], [0, 0], [0, 60], [0, 100]],
};
export const CROSS_PATHS = [[[-52, -86], [-52, -70], [0, 0], [52, 70], [52, 86]], [[52, -86], [52, -70], [0, 0], [-52, 70], [-52, 86]], [[-60, 0], [-13, 0], [13, 0], [60, 0]]];
export const FLAGS = [
  { id: 'A', name: 'Südwest-Ecke', x: -52, z: -68 },
  { id: 'B', name: 'Baugrube', x: 0, z: 0 },
  { id: 'C', name: 'Nordost-Ecke', x: 52, z: 68 },
];
export const SPAWNS = { A: spawnGrid(-14, 14, -108, -102, 6, 2), B: spawnGrid(-14, 14, 102, 108, 6, 2) };
