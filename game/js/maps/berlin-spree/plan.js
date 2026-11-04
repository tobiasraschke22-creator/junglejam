// Berlin Spree-Ufer: plan data. A 25 m canal (x -12.5 .. 12.5) runs along z, quay walls too steep to walk (the nav grid and the
// player stay on their bank), ONE road bridge at z = 0 is the only crossing. Team A holds the west bank, team B the east bank.
import { R, sstep, bldSym, createPlan, spawnGrid } from '../citykit.js';

export const HALF_W = 12.5;                                  // canal half width at the quay edge

/** Canal profile added to the ground height: flat bed -4.1 m, steep quay walls between |x| 10.4 and 12.6. */
export const canalDepth = (x) => -(1 - sstep(10.4, 12.6, Math.abs(x))) * 4.1;

export const ROADS = [
  { ...R(-36, -28, -124, 124), name: 'Uferstrasse W', ax: 'z' }, { ...R(28, 36, -124, 124), name: 'Uferstrasse O', ax: 'z' },
  { ...R(-90, -82, -124, 124), name: 'Hinterstrasse W', ax: 'z' }, { ...R(82, 90, -124, 124), name: 'Hinterstrasse O', ax: 'z' },
  { ...R(-90, 90, -4, 4), name: 'Brueckenstrasse', ax: 'x' },
];
export const SQUARES = [
  { ...R(12, 36, -14, 14), name: 'Brueckenplatz O', cx: 24, cz: 0 }, { ...R(-36, -12, -14, 14), name: 'Brueckenplatz W', cx: -24, cz: 0 },
  { ...R(12, 28, -112, -14), name: 'Promenade O S' }, { ...R(12, 28, 14, 112), name: 'Promenade O N' },
  { ...R(-28, -12, -112, -14), name: 'Promenade W S' }, { ...R(-28, -12, 14, 112), name: 'Promenade W N' },
  { ...R(58, 80, -96, -20), name: 'Hof O S' }, { ...R(58, 80, 20, 96), name: 'Hof O N' },
  { ...R(-80, -58, -96, -20), name: 'Hof W S' }, { ...R(-80, -58, 20, 96), name: 'Hof W N' },
];
export const DIRT = [R(-13, 13, -124, 124)];                 // canal bed

const BUILDINGS = [
  ...bldSym(40, 58, -100, -60, '-x', 'altbau', 4), ...bldSym(40, 58, -56, -18, '-x', 'altbau', 4),
  ...bldSym(94, 108, -100, -60, '-x', 'plattenbau', 5), ...bldSym(94, 108, -56, -18, '-x', 'plattenbau', 5),
];

const P = createPlan();
const { add, sym } = P;
// bridge (axis x), railings on its two sides, quay railings (8 m pieces, open only where the bridge deck is)
add('bridge', 0, 0, 0, { len: 32, w: 14 });
for (const s of [-1, 1]) add('railing', 0, s * 7, 0, { len: 32, y: 0.14 });
for (const s of [-1, 1]) for (let z = -112; z < 112; z += 8) { if (z + 8 > -7.2 && z < 7.2) continue; add('railing', s * 12.9, z + 4, Math.PI / 2, { len: 8 }); }
for (const x of [-12.9, 12.9]) for (const s of [-1, 1]) add('railing', x, s * 7.7, Math.PI / 2, { len: 1.6 });   // closes the corner between quay and bridge rails
// moored boats (hull along z) in the canal, a few small rowing boats
for (const [x, z, len] of [[-8.3, -92, 9], [-8.3, -66, 5], [-8.3, -40, 8], [-8.3, 34, 8], [-8.3, 60, 5], [-8.3, 88, 9], [8.3, -88, 8], [8.3, -62, 9], [8.3, -34, 5], [8.3, 40, 9], [8.3, 66, 8], [8.3, 94, 5]]) add('boat', x, z, Math.PI / 2, { len });
// lamps, trees, benches on the promenades, cars on the Uferstrasse
for (let z = -108; z <= 108; z += 18) { if (Math.abs(z) < 10) continue; sym('lamp', 14.4, z, 0, {}, { mz: false, arm: true }); sym('lamp', 26.6, z + 9, Math.PI, {}, { mz: false, arm: true }); }
for (const z of [-96, -78, -52, -30, 30, 52, 78, 96]) sym('planter', 20, z, z, {}, { mz: false });
for (const z of [-86, -60, -24, 24, 60, 86]) sym('bench', 17, z, -Math.PI / 2, {}, { mz: false });
for (const [x, z, r] of [[31.6, -90, 0], [31.6, -52, 0], [31.6, -26, 0], [31.6, 22, Math.PI], [31.6, 56, Math.PI], [31.6, 84, Math.PI], [33.4, 100, 0]]) { P.add('car', x, z, Math.PI / 2 * (r ? 1 : -1), { color: 0x7a8791 + z * 977 }); P.add('car', -x, -z + 3, Math.PI / 2 * (r ? -1 : 1), { color: 0x3d6b4a + z * 1301 }); }
// cover at the bridgeheads
for (const [x, z, len, m] of [[20, -9, 6, 'concrete'], [20, 9, 6, 'concrete'], [30, -7, 5, 'sandbag'], [30, 7, 5, 'sandbag'], [15, 0, 4, 'sandbag']]) sym('wall', x, z, Math.PI / 2, { len, h: m === 'sandbag' ? 1.2 : 1.1, material: m }, { mz: false });
for (const [x, z] of [[24, -22], [24, 22], [22, 0]]) sym('crateStack', x, z, x * 0.1, {}, { mz: false });
sym('kiosk', 32, 12, Math.PI / 2, {}, { mz: false }); sym('busstop', 38.5, -40, -Math.PI / 2, {}, { mz: false });
for (const z of [-80, -40, 40, 80]) sym('crateStack', 70, z, z * 0.05, {}, { mz: false });
sym('scaffold', 39.4, -78, Math.PI / 2, { w: 8, h: 3 }, { mz: true });
export const PROPS = [...BUILDINGS, ...P.props];

export const WAYPOINTS = [
  { id: 'bridge', x: 0, z: 0, weight: 3.2 }, { id: 'brO', x: 22, z: 0, weight: 2 }, { id: 'brW', x: -22, z: 0, weight: 2 },
  { id: 'promOS', x: 20, z: -50, weight: 1.6 }, { id: 'promON', x: 20, z: 50, weight: 1.6 }, { id: 'promWS', x: -20, z: -50, weight: 1.8 }, { id: 'promWN', x: -20, z: 50, weight: 1.6 },
  { id: 'ufO', x: 32, z: -30, weight: 1 }, { id: 'ufO2', x: 32, z: 30, weight: 1 }, { id: 'ufW', x: -32, z: -30, weight: 1 }, { id: 'ufW2', x: -32, z: 30, weight: 1 },
  { id: 'hofOS', x: 70, z: -58, weight: 1.2 }, { id: 'hofON', x: 70, z: 58, weight: 1.2 }, { id: 'hofWS', x: -70, z: -58, weight: 1.2 }, { id: 'hofWN', x: -70, z: 58, weight: 1.2 },
  { id: 'hofO', x: 70, z: 0, weight: 1 }, { id: 'hofW', x: -70, z: 0, weight: 1 },
  { id: 'blkOS', x: 49, z: -80, weight: 1.2, climb: true }, { id: 'blkOs2', x: 49, z: -37, weight: 1.2, climb: true }, { id: 'blkON', x: 49, z: 80, weight: 1.2, climb: true }, { id: 'blkON2', x: 49, z: 37, weight: 1.2, climb: true },
  { id: 'blkWS', x: -49, z: -80, weight: 1.2, climb: true }, { id: 'blkWs2', x: -49, z: -37, weight: 1.2, climb: true }, { id: 'blkWN', x: -49, z: 80, weight: 1.2, climb: true }, { id: 'blkWN2', x: -49, z: 37, weight: 1.2, climb: true },
];
export const LANES = {
  center: [[-84, 0], [-36, 0], [-12, 0], [12, 0], [36, 0], [84, 0]],          // bot lanes must be called center / west / east (ai/index.js)
  west: [[-20, -108], [-20, -14], [-20, 14], [-20, 108]], east: [[20, -108], [20, -14], [20, 14], [20, 108]],
  ufW: [[-32, -108], [-32, 108]], ufO: [[32, -108], [32, 108]],
};
export const CROSS_PATHS = [[[-70, -58], [-32, -58], [-20, -50]], [[70, -58], [32, -58], [20, -50]], [[-70, 58], [-32, 58], [-20, 50]], [[70, 58], [32, 58], [20, 50]], [[-86, -30], [-86, 30]], [[86, -30], [86, 30]]];
export const FLAGS = [
  { id: 'A', name: 'Westufer', x: -24, z: -42 },
  { id: 'B', name: 'Bruecke', x: 0, z: 0 },
  { id: 'C', name: 'Ostufer', x: 24, z: 42 },
];
export const SPAWNS = { A: spawnGrid(-80, -64, -12, 12, 3, 4), B: spawnGrid(64, 80, -12, 12, 3, 4) };
