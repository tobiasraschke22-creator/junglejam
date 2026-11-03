// Berlin map: building footprints, street furniture, waypoints. Pure data (no three.js).
// Half of the map (z < 0) is listed and mirrored to z > 0; the middle band is listed in full.
import { SQUARES } from './geo.js';

/** Building from a world rectangle; `front` = direction the front facade looks (local +z). */
function bld(x0, x1, z0, z1, front, style, floors) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, X = x1 - x0, Z = z1 - z0;
  const rot = { '+z': 0, '+x': Math.PI / 2, '-z': Math.PI, '-x': -Math.PI / 2 }[front];
  const alongX = front === '+z' || front === '-z';
  return { type: 'apt', x: cx, z: cz, rot, w: alongX ? X : Z, d: alongX ? Z : X, floors, style, front };
}
const FLIP = { '+z': '-z', '-z': '+z', '+x': '+x', '-x': '-x' };
const mirrorB = (b) => ({ ...b, z: -b.z, rot: b.front === '+z' || b.front === '-z' ? b.rot + Math.PI : -b.rot, front: FLIP[b.front] });

const HALF_B = [
  bld(-40, -9, -88, -76, '+z', 'altbau', 4), bld(9, 40, -88, -76, '+z', 'altbau', 4),
  bld(-52, -40, -74, -56, '+x', 'altbau', 4), bld(-52, -40, -52, -38, '+x', 'altbau', 3),
  bld(40, 52, -74, -56, '-x', 'altbau', 4), bld(40, 52, -52, -38, '-x', 'altbau', 3),
  bld(70, 112, -110, -98, '+z', 'plattenbau', 5), bld(-112, -70, -110, -98, '+z', 'plattenbau', 5),
  bld(70, 82, -58, -40, '-x', 'altbau', 4), bld(-82, -70, -58, -40, '+x', 'altbau', 4),
];
const MID_B = [
  // Hinterhof ring
  bld(-21, -2, -21, -9, '+z', 'altbau', 4), bld(2, 21, -21, -9, '+z', 'altbau', 4),
  bld(-21, -2, 9, 21, '-z', 'altbau', 4), bld(2, 21, 9, 21, '-z', 'altbau', 4),
  bld(-21, -9, -9, 9, '+x', 'altbau', 4), bld(9, 21, -9, 9, '-x', 'altbau', 4),
  // promenade flanks
  bld(-52, -40, -22, -6, '+x', 'altbau', 3), bld(-52, -40, 6, 22, '+x', 'altbau', 3),
  bld(40, 52, -22, -6, '-x', 'altbau', 3), bld(40, 52, 6, 22, '-x', 'altbau', 3),
  // outer blocks beyond the avenues + the alley slabs
  bld(70, 82, -24, -6, '-x', 'altbau', 4), bld(70, 82, 6, 24, '-x', 'altbau', 4),
  bld(-82, -70, -24, -6, '+x', 'altbau', 4), bld(-82, -70, 6, 24, '+x', 'altbau', 4),
  bld(88, 100, -20, 20, '-x', 'plattenbau', 5), bld(-100, -88, -20, 20, '+x', 'plattenbau', 5),
];
export const BUILDINGS = [...HALF_B, ...HALF_B.map(mirrorB), ...MID_B];

// ------------------------------------------------------------------ street furniture
const props = [];
const add = (type, x, z, rot = 0, extra = {}) => props.push({ type, x, z, rot, ...extra });
const both = (type, x, z, rot, extra) => { add(type, x, z, rot, extra); add(type, x, -z, Math.PI - rot, extra); };
const bothX = (type, x, z, rot, extra) => { add(type, x, z, rot, extra); add(type, -x, z, Math.PI - rot, extra); };
const four = (type, x, z, rot, extra) => { both(type, x, z, rot, extra); both(type, -x, z, Math.PI - rot, extra); };

// street lamps along the avenue footways and the cross streets
for (let z = -108; z <= 108; z += 18) { add('lamp', 54.5, z, 0); add('lamp', -54.5, z, Math.PI); add('lamp', 65.5, z + 9, Math.PI); add('lamp', -65.5, z + 9, 0); }
for (let x = -45; x <= 45; x += 18) { both('lamp', x, 24.4, 0); both('lamp', x, 35.6, Math.PI); }
// square lamps
for (const sz of [-1, 1]) for (const x of [-36, -18, 0, 18, 36]) add('lamp', x, sz * 40.5, 0);
// traffic lights at the four big junctions
for (const sx of [-1, 1]) for (const sz of [-1, 1]) { add('tlight', sx * 54.6, sz * 24.6, 0); add('tlight', sx * 65.4, sz * 35.4, Math.PI); }
// parked cars along the roads (rot = long axis yaw)
const CAR_COL = [0xb3262b, 0x1f3a6e, 0xd8d8d2, 0x2c2c2e, 0x7a8791, 0x3d6b4a, 0xd4a017, 0x8a5a2b];
let ci = 0;
const car = (x, z, rot) => add('car', x, z, rot, { color: CAR_COL[ci++ % CAR_COL.length] });
for (const z of [-104, -88, -66, -48, -14, 8, 28 + 40, 92]) { car(62.4, z, Math.PI / 2); car(-61.6, -z, -Math.PI / 2); }
for (const z of [-108, -80, -58, -22, 20, 58, 84]) { car(57.6, z + 3, -Math.PI / 2); car(-57.6, z, Math.PI / 2); }
for (const x of [-48, -22, 14, 44]) { car(x, -32.6, 0); car(-x, 32.6, Math.PI); car(x + 8, -27.4, Math.PI); car(-x - 8, 27.4, 0); }
// cars used as cover on the squares and in the yards
const COVER = [[-24, -52, 0.5], [22, -60, -0.4], [-6, -44, 1.5], [30, -48, 2.2], [-30, -66, 0.1], [12, -68, 1.2], [-14, -92, 0.8], [18, -94, 2.8], [-26, -100, 0.2], [34, -104, 1.6]];
for (const [x, z, r] of COVER) { car(x, z, r); car(-x, -z, r + Math.PI); }
car(-24, 12, 0); car(24, -12, Math.PI); car(-90, 0, Math.PI / 2); car(90, 0, Math.PI / 2);
// bollard rows at the square edges
for (const sz of [-1, 1]) for (let x = -36; x <= 36; x += 4.5) { if (Math.abs(x) < 6) continue; add('bollard', x, sz * 37.8, 0); add('bollard', x, sz * 77.2, 0); }
// concrete barriers / sandbag cover on the squares (reuse existing wall type)
const WALLS = [[-14, -60, 0.2, 6, 'concrete'], [14, -52, -0.3, 6, 'concrete'], [0, -70, 0, 8, 'sandbag'], [-30, -45, 1.2, 5, 'sandbag'], [30, -66, 1.9, 5, 'sandbag'],
  [-8, -92, 0, 6, 'concrete'], [8, -98, 0, 6, 'concrete'], [-22, -108, 0.1, 5, 'sandbag'], [22, -108, -0.1, 5, 'sandbag'], [0, -84, 0, 4, 'sandbag']];
for (const [x, z, r, len, m] of WALLS) { add('wall', x, z, r, { len, h: m === 'sandbag' ? 1.2 : 1.1, material: m }); add('wall', -x, -z, Math.PI - r, { len, h: m === 'sandbag' ? 1.2 : 1.1, material: m }); }
// crates in alleys and yards
for (const [x, z] of [[85, -50], [85, 50], [-85, -50], [-85, 50], [76, -90], [-76, -90], [76, 90], [-76, 90], [94, -30], [-94, 30], [-12, -35.5], [12, 35.5]]) add('crateStack', x, z, x * 0.1);
// kiosks, bus stops, benches, planters with trees
both('kiosk', -24, -40.5, 0.0); both('kiosk', 24, -73, Math.PI);
for (const sz of [-1, 1]) { add('busstop', 66.2, sz * 50, Math.PI / 2); add('busstop', -66.2, sz * -50, -Math.PI / 2); }
for (const sz of [-1, 1]) for (const x of [-32, -20, 20, 32]) { add('bench', x, sz * 44, 0); add('bench', x, sz * 69, Math.PI); }
for (const sz of [-1, 1]) for (const [x, z] of [[-34, 50], [34, 50], [-34, 62], [34, 62], [-20, 70], [20, 70], [-20, 42], [20, 42]]) add('planter', x, sz * z, x);
for (const [x, z] of [[-6, -6], [6, -6], [-6, 6], [6, 6], [0, -7], [0, 7]]) add('planter', x, z, x + z);
for (const sx of [-1, 1]) for (const z of [-20, -10, 0, 10, 20]) { add('planter', sx * 25, z, z); add('bench', sx * 37, z + 4, sx * Math.PI / 2); }
// monuments / fountain, U-Bahn entrances, scaffolding
add('monument', 0, -56, 0);
add('fountain', 0, 56, 0);
add('ubahn', -31, -17, 0); add('ubahn', 31, 17, Math.PI);
add('scaffold', 53.4, -66, 0, { w: 8, h: 3 }); add('scaffold', -53.4, 66, Math.PI, { w: 8, h: 3 });
add('scaffold', 52.9, 14, 0, { w: 8, h: 3 }); add('scaffold', -52.9, -14, Math.PI, { w: 8, h: 3 });

export const STREET_PROPS = props;

// ------------------------------------------------------------------ AI hints
export const WAYPOINTS = [
  { id: 'platzA', x: 0, z: -56, weight: 3 }, { id: 'platzAw', x: -26, z: -52, weight: 1.6 }, { id: 'platzAe', x: 26, z: -60, weight: 1.6 },
  { id: 'platzB', x: 0, z: 56, weight: 3 }, { id: 'platzBw', x: -26, z: 60, weight: 1.6 }, { id: 'platzBe', x: 26, z: 52, weight: 1.6 },
  { id: 'hinterhof', x: 0, z: 0, weight: 3.2 },
  { id: 'promW', x: -31, z: 0, weight: 1.8 }, { id: 'promE', x: 31, z: 0, weight: 1.8 },
  { id: 'ubahnW', x: -31, z: -10, weight: 1.4 }, { id: 'ubahnE', x: 31, z: 10, weight: 1.4 },
  { id: 'queS', x: 0, z: -30, weight: 1.2 }, { id: 'queN', x: 0, z: 30, weight: 1.2 },
  { id: 'ostS', x: 60, z: -52, weight: 1 }, { id: 'ostN', x: 60, z: 52, weight: 1 }, { id: 'westS', x: -60, z: -52, weight: 1 }, { id: 'westN', x: -60, z: 52, weight: 1 },
  { id: 'gasseO', x: 85, z: 0, weight: 1.6 }, { id: 'gasseW', x: -85, z: 0, weight: 1.6 },
  { id: 'vorS', x: 0, z: -80, weight: 0.8 }, { id: 'vorN', x: 0, z: 80, weight: 0.8 },
  // inside buildings (ground floors; 'climb' = bots may go to the highest reachable surface nearby)
  { id: 'ringN', x: 0, z: -15, weight: 1.8, climb: true }, { id: 'ringS', x: 0, z: 15, weight: 1.8, climb: true },
  { id: 'ringW', x: -15, z: 0, weight: 1.4, climb: true }, { id: 'ringE', x: 15, z: 0, weight: 1.4, climb: true },
  { id: 'flankSW', x: -46, z: -65, weight: 1.4, climb: true }, { id: 'flankSE', x: 46, z: -65, weight: 1.4, climb: true },
  { id: 'flankNW', x: -46, z: 65, weight: 1.4, climb: true }, { id: 'flankNE', x: 46, z: 65, weight: 1.4, climb: true },
  { id: 'queSW', x: -20, z: -82, weight: 1, climb: true }, { id: 'queSE', x: 20, z: -82, weight: 1, climb: true },
  { id: 'queNW', x: -20, z: 82, weight: 1, climb: true }, { id: 'queNE', x: 20, z: 82, weight: 1, climb: true },
  { id: 'slabE', x: 94, z: 0, weight: 1, climb: true }, { id: 'slabW', x: -94, z: 0, weight: 1, climb: true },
];

export const LANES = {
  center: [[0, -102], [0, -80], [0, -56], [0, -37], [0, -30], [0, 0], [0, 30], [0, 37], [0, 56], [0, 80], [0, 102]],
  west: [[-60, -108], [-60, -56], [-60, -30], [-60, 0], [-60, 30], [-60, 56], [-60, 108]],
  east: [[60, -108], [60, -56], [60, -30], [60, 0], [60, 30], [60, 56], [60, 108]],
};
export const CROSS_PATHS = [
  [[-60, -30], [0, -30], [60, -30]], [[-60, 30], [0, 30], [60, 30]],
  [[-31, -22], [-31, 22]], [[31, -22], [31, 22]], [[-31, 0], [0, 0], [31, 0]],
  [[-40, -56], [0, -56], [40, -56]], [[-40, 56], [0, 56], [40, 56]],
  [[-40, -100], [0, -100], [40, -100]], [[-40, 100], [0, 100], [40, 100]],
];
export const FLAGS = [
  { id: 'A', name: 'Alexanderplatz', x: -15, z: -50 },
  { id: 'B', name: 'Hinterhof', x: 0, z: 0 },
  { id: 'C', name: 'Brunnenplatz', x: 15, z: 50 },
];

function grid(x0, x1, z0, z1, nx, nz) {
  const out = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push({ x: x0 + ((x1 - x0) * i) / Math.max(1, nx - 1), z: z0 + ((z1 - z0) * j) / Math.max(1, nz - 1) });
  return out;
}
export const SPAWNS = { A: grid(-14, 14, -106, -96, 6, 2), B: grid(-14, 14, 96, 106, 6, 2) };

export const SQUARE_NAMES = SQUARES.map((s) => s.name);
