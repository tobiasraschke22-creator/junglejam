// Berlin Park: plan data. A 112 x 184 m lawn park inside a ring road, hedges along the edges (gaps = entrances), two crossing
// paths (Hauptweg along z, Querweg along x) meeting in a plaza, a bandstand, a playground, benches, trees. Flags at the two
// entrances (Südeingang / Nordeingang) and in the centre. Team A enters from the south, team B from the north.
import { R, sstep, bldSym, createPlan, spawnGrid } from '../citykit.js';

export const LAWN = [R(-57, 57, -93, 93)];                       // park interior (grass); the paths cut it again
export const ROADS = [
  { ...R(60, 68, -124, 124), name: 'Ostring', ax: 'z' }, { ...R(-68, -60, -124, 124), name: 'Westring', ax: 'z' },
  { ...R(-60, 60, 96, 104), name: 'Nordring', ax: 'x' }, { ...R(-60, 60, -104, -96), name: 'Suedring', ax: 'x' },
];
export const SQUARES = [
  { ...R(-3, 3, -96, 96), name: 'Hauptweg' }, { ...R(-57, 57, -3, 3), name: 'Querweg' },
  { ...R(-9, 9, -9, 9), name: 'Plaza', cx: 0, cz: 0 },
  { ...R(-8, 8, -96, -80), name: 'Eingang S', cx: 0, cz: -88 }, { ...R(-8, 8, 80, 96), name: 'Eingang N', cx: 0, cz: 88 },
  { ...R(18, 34, 16, 32), name: 'Musikpavillon' }, { ...R(-34, -18, -32, -16), name: 'Spielplatz' },
];

/** Gentle lawn hills (up to 0.55 m), flat under the paths, the plaza, the bandstand and the playground. */
export function hills(x, z) {
  if (Math.abs(x) > 56 || Math.abs(z) > 92) return 0;
  const flat = (d) => sstep(0, 5, d);
  const dPath = Math.min(Math.abs(x), Math.abs(z)) - 3, dPlaza = Math.max(Math.abs(x), Math.abs(z)) - 9;
  const dBand = Math.hypot(x - 26, z - 24) - 9, dPlay = Math.hypot(x + 26, z + 24) - 11, dEnt = Math.max(Math.abs(x) - 8, 80 - Math.abs(z));
  const edge = sstep(0, 6, Math.min(56 - Math.abs(x), 92 - Math.abs(z)));
  const h = 0.55 * (Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09) * 0.5 + 0.5) + 0.25 * Math.sin(x * 0.23 - z * 0.19);
  return h * flat(dPath) * flat(dPlaza) * flat(dBand) * flat(dPlay) * flat(dEnt) * edge;
}

const BUILDINGS = [
  ...bldSym(72, 90, -100, -56, '-x', 'altbau', 4), ...bldSym(72, 90, -52, -14, '-x', 'altbau', 4),
  ...bldSym(96, 110, -60, 60, '-x', 'plattenbau', 5, { mz: false }),
];

const P = createPlan();
const { add, sym } = P;
// hedges along the park edge (entrance gaps at x +-8 on the short sides, gates at the Querweg on the long sides), len in 8 m rows
for (let x = 8; x < 56; x += 8) sym('hedge', x + 4, -92.5, 0, { len: 8, h: 1.4, th: 1.2 });
for (let z = 4; z < 92; z += 8) if (Math.abs(z) > 7 && Math.abs(z) < 90) sym('hedge', 56.5, z, Math.PI / 2, { len: 8, h: 1.4, th: 1.2 });
sym('hedge', 56.5, 90.5, Math.PI / 2, { len: 5, h: 1.4, th: 1.2 });
// inner hedge borders around the plaza and the playground
for (const [x, z, r, l] of [[0, 12, 0, 6], [12, 0, Math.PI / 2, 6], [-26, -35, 0, 12], [-37, -24, Math.PI / 2, 12], [-15, -24, Math.PI / 2, 12]]) add('hedge', x, z, r, { len: l, h: 1.1, th: 1 });
for (const [x, z, r] of [[0, -12, 0], [-12, 0, Math.PI / 2]]) add('hedge', x, z, r, { len: 6, h: 1.1, th: 1 });
for (const [x, z, r] of [[24, 60, 0], [-24, 60, 0], [40, 40, Math.PI / 2], [-40, 40, Math.PI / 2]]) sym('hedge', x, z, r, { len: 10, h: 1.2, th: 1.1 }, { mx: false, mz: false });
add('bandstand', 26, 24, 0); add('playground', -26, -24, 0);
// trees: groups on the lawn (not on the paths)
for (const [x, z] of [[-14, 18], [-42, 12], [44, -14], [14, -40], [-44, -62], [48, 66], [40, -70], [-48, 54], [10, 62], [-12, -70], [34, 50], [-30, 70], [22, -62], [-8, 40], [30, -26], [-36, -12], [42, 8], [-22, 28]]) add('ptree', x, z, 0);
for (const [x, z] of [[-6.5, 7], [6.5, -7], [7, 6.5], [-7, -6.5]]) add('planter', x, z, x);
// benches along the paths, litter bins as cover, lamps along paths and the ring road
for (const z of [-60, -40, -20, 20, 40, 60]) sym('bench', 5, z, -Math.PI / 2, {}, { mz: false });
for (const x of [-40, -24, 24, 40]) sym('bench', x, 5, 0, {}, { mx: false });
for (const z of [-84, -66, -48, -30, -14, 14, 30, 48, 66, 84]) sym('lamp', 4.6, z, 0, {}, { mz: false, arm: true });
for (let z = -112; z <= 112; z += 18) { sym('lamp', 58.6, z, 0, {}, { mz: false, arm: true }); sym('lamp', 69.4, z + 9, Math.PI, {}, { mz: false, arm: true }); }
for (const [x, z, len, m] of [[-12, -58, 4, 'sandbag'], [14, -52, 4, 'concrete'], [16, 60, 4, 'sandbag'], [-14, 52, 4, 'concrete'], [36, 2, 4, 'sandbag'], [-38, -2, 4, 'sandbag']]) add('wall', x, z, 1.57, { len, h: m === 'sandbag' ? 1.2 : 1.1, material: m });
for (const [x, z] of [[12, 70], [-12, -72], [30, -50], [-30, 50]]) add('crateStack', x, z, x * 0.1);
for (const z of [-90, -54, 22, 70]) { add('car', 64, z, Math.PI / 2, { color: 0x3d6b4a + z * 977 }); add('car', -64, -z, -Math.PI / 2, { color: 0xb3262b + z * 311 }); }
for (const x of [-40, 40]) for (const sz of [-1, 1]) add('crateStack', x, sz * 108, x * 0.1);
add('kiosk', 40, -84, 0); add('kiosk', -40, 84, Math.PI);
sym('busstop', 70.2, -40, Math.PI / 2, {}, { mz: true }); sym('scaffold', 71.4, -34, Math.PI / 2, { w: 8, h: 3 });
export const PROPS = [...BUILDINGS, ...P.props];

export const WAYPOINTS = [
  { id: 'mitte', x: 0, z: 0, weight: 3.4 }, { id: 'plaza', x: 8, z: 8, weight: 1.6 },
  { id: 'eingS', x: 0, z: -88, weight: 2.6 }, { id: 'eingN', x: 0, z: 88, weight: 2.6 },
  { id: 'wegS1', x: 0, z: -56, weight: 1.6 }, { id: 'wegS2', x: 0, z: -30, weight: 1.6 }, { id: 'wegN1', x: 0, z: 56, weight: 1.6 }, { id: 'wegN2', x: 0, z: 30, weight: 1.6 },
  { id: 'quW', x: -34, z: 0, weight: 1.4 }, { id: 'quO', x: 34, z: 0, weight: 1.4 },
  { id: 'bande', x: 26, z: 24, weight: 2 }, { id: 'spiel', x: -26, z: -24, weight: 2 },
  { id: 'wieseO', x: 40, z: -50, weight: 1.2 }, { id: 'wieseW', x: -40, z: 50, weight: 1.2 }, { id: 'wieseO2', x: 40, z: 50, weight: 1.2 }, { id: 'wieseW2', x: -40, z: -50, weight: 1.2 },
  { id: 'ringS', x: 0, z: -100, weight: 0.9 }, { id: 'ringN', x: 0, z: 100, weight: 0.9 }, { id: 'ostW', x: 64, z: 0, weight: 1 }, { id: 'westW', x: -64, z: 0, weight: 1 },
  { id: 'blkO1', x: 81, z: -78, weight: 1.2, climb: true }, { id: 'blkO2', x: 81, z: -33, weight: 1.2, climb: true }, { id: 'blkO3', x: 81, z: 33, weight: 1.2, climb: true }, { id: 'blkO4', x: 81, z: 78, weight: 1.2, climb: true },
  { id: 'blkW1', x: -81, z: -78, weight: 1.2, climb: true }, { id: 'blkW2', x: -81, z: -33, weight: 1.2, climb: true }, { id: 'blkW3', x: -81, z: 33, weight: 1.2, climb: true }, { id: 'blkW4', x: -81, z: 78, weight: 1.2, climb: true },
];
export const LANES = {
  center: [[0, -100], [0, -88], [0, -30], [0, 0], [0, 30], [0, 88], [0, 100]],
  quer: [[-64, 0], [-57, 0], [-9, 0], [9, 0], [57, 0], [64, 0]],
  west: [[-64, -108], [-64, 108]], east: [[64, -108], [64, 108]],
};
export const CROSS_PATHS = [[[-40, -50], [0, -50], [40, -50]], [[-40, 50], [0, 50], [40, 50]], [[26, 24], [9, 9]], [[-26, -24], [-9, -9]], [[-40, -50], [-40, 50]], [[40, -50], [40, 50]]];
export const FLAGS = [
  { id: 'A', name: 'Südeingang', x: 0, z: -84 },
  { id: 'B', name: 'Mitte', x: 0, z: 0 },
  { id: 'C', name: 'Nordeingang', x: 0, z: 84 },
];
export const SPAWNS = { A: spawnGrid(-14, 14, -102, -98, 6, 2), B: spawnGrid(-14, 14, 98, 102, 6, 2) };
