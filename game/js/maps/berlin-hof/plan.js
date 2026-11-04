// Berlin Hinterhof: plan data. Two big courtyards (Hof S at z -90..-30, Hof N mirrored) closed by Altbau wings, linked by a 10 m
// passage through the cross blocks into a small middle yard (Mittelhof). Gates in the rear wings lead to a back street,
// narrow alleys between the wing blocks to the outer garden strips. Team A starts in the south yard, team B in the north yard.
import { R, bldSym, createPlan, spawnGrid } from '../citykit.js';

export const ROADS = [
  { ...R(62, 70, -124, 124), name: 'Ostallee', ax: 'z' }, { ...R(-70, -62, -124, 124), name: 'Westallee', ax: 'z' },
  { ...R(-62, 62, -112, -104), name: 'Hintergasse S', ax: 'x' }, { ...R(-62, 62, 104, 112), name: 'Hintergasse N', ax: 'x' },
];
export const SQUARES = [
  { ...R(-30, 30, -90, -30), name: 'Hof S', cx: 0, cz: -60 }, { ...R(-30, 30, 30, 90), name: 'Hof N', cx: 0, cz: 60 },
  { ...R(-30, 30, -12, 12), name: 'Mittelhof', cx: 0, cz: 0 },
  { ...R(-5, 5, -30, -12), name: 'Durchgang S' }, { ...R(-5, 5, 12, 30), name: 'Durchgang N' },
  { ...R(-5, 5, -104, -90), name: 'Torweg S' }, { ...R(-5, 5, 90, 104), name: 'Torweg N' },
  { ...R(-50, -30, -62, -58), name: 'Gasse WS' }, { ...R(30, 50, -62, -58), name: 'Gasse OS' },
  { ...R(-50, -30, 58, 62), name: 'Gasse WN' }, { ...R(30, 50, 58, 62), name: 'Gasse ON' },
];

const BUILDINGS = [
  ...bldSym(30, 50, -90, -62, '-x', 'altbau', 4), ...bldSym(30, 50, -58, -30, '-x', 'altbau', 4),      // yard wings (alley between them)
  ...bldSym(5, 30, -104, -90, '+z', 'altbau', 4),                                                      // rear wings (gate in the middle)
  ...bldSym(5, 30, -30, -12, '-z', 'altbau', 4),                                                       // cross blocks beside the passage
  ...bldSym(30, 48, -12, 12, '-x', 'altbau', 4, { mz: false }),                                        // end blocks of the middle yard
  ...bldSym(74, 90, -100, -62, '-x', 'plattenbau', 5), ...bldSym(74, 90, -58, -20, '-x', 'altbau', 4),  // beyond the avenues
  ...bldSym(74, 90, -16, 16, '-x', 'plattenbau', 5, { mz: false }),
];

const P = createPlan();
const { add, sym } = P;
// laundry lines, bike racks, bins and cover in the two big yards (mirrored to both yards and both sides)
for (const [x, z] of [[14, -44], [14, -72]]) sym('clothesline', x, z, 0, { w: 10 });
for (const z of [-50, -78]) sym('bikerack', 27, z, Math.PI / 2, { n: 5 });
sym('bins', 27.5, -84, Math.PI / 2, { n: 3 }); sym('bins', 27.5, -38, Math.PI / 2, { n: 4 });
sym('bins', 22, -88.5, 0, { n: 3 }); sym('skip', 12, -108, 0);
for (const [x, z] of [[-9, -46], [9, -66], [-18, -58], [18, -50]]) sym('planter', x, z, x + z, {}, { mx: false });
for (const [x, z, r] of [[0, -68, 0.2], [-24, -86, 0.9], [24, -86, 2.1], [-22, -42, 0], [22, -66, 1]]) sym('crateStack', x, z, r, {}, { mx: false });
sym('wall', 0, -50, 0, { len: 6, h: 1.2, material: 'sandbag' }, { mx: false }); sym('wall', -8, -74, Math.PI / 2, { len: 5, h: 1.1, material: 'concrete' }, { mx: false }); sym('wall', 13, -70, Math.PI / 2, { len: 5, h: 1.1, material: 'concrete' }, { mx: false });
for (const x of [-20, 20]) sym('bench', x, -35, 0, {}, { mx: false });
sym('car', -22, -74, 0.4, { color: 0x2c2c2e }, { mx: false }); sym('car', 22, -46, 2.9, { color: 0xb3262b }, { mx: false });
// passage + middle yard
for (const x of [-3.2, 3.2]) sym('crateStack', x, -21, x * 0.2, {}, { mx: false });
for (const [x, z] of [[-14, -6], [14, 6], [-5, 7], [6, -8]]) add('planter', x, z, x + z);
add('car', -22, 5, 0, { color: 0xd8d8d2 }); add('car', 21, -6, Math.PI, { color: 0x1f3a6e });
for (const x of [-22, 22]) add('crateStack', x, x > 0 ? 8 : -9, x * 0.1);
add('wall', -9, 0, Math.PI / 2, { len: 6, h: 1.1, material: 'concrete' }); add('wall', 9, 0, Math.PI / 2, { len: 6, h: 1.1, material: 'concrete' });
add('bench', -26, 0, Math.PI / 2); add('bench', 26, 0, -Math.PI / 2);
// avenues and back streets
for (let z = -110; z <= 110; z += 18) { sym('lamp', 60.4, z, 0, {}, { mz: false, arm: true }); sym('lamp', 71.6, z + 9, Math.PI, {}, { mz: false, arm: true }); }
for (let x = -50; x <= 50; x += 20) sym('lamp', x, -113, -Math.PI / 2, {}, { mx: false, arm: true });
for (const z of [-96, -74, -50, -24, 12, 40, 84]) { add('car', 66, z, Math.PI / 2, { color: 0x3d6b4a + z * 777 }); add('car', -66, -z, -Math.PI / 2, { color: 0xd4a017 + z * 311 }); }
for (const x of [-48, -20, 30, 52]) { add('car', x, -108, 0, { color: 0x7a8791 + x * 991 }); add('car', -x, 108, Math.PI, { color: 0x8a5a2b + x * 733 }); }
sym('scaffold', 50.6, -75, Math.PI / 2, { w: 8, h: 3 }); sym('kiosk', 56, -20, -Math.PI / 2, {}, { mz: true });
for (const z of [-84, -44, 44, 84]) sym('crateStack', 94, z, 0.4, {}, { mz: false });
export const PROPS = [...BUILDINGS, ...P.props];

export const WAYPOINTS = [
  { id: 'hofS', x: 0, z: -60, weight: 3 }, { id: 'hofSw', x: -20, z: -50, weight: 1.6 }, { id: 'hofSe', x: 20, z: -70, weight: 1.6 },
  { id: 'hofN', x: 0, z: 60, weight: 3 }, { id: 'hofNw', x: -20, z: 70, weight: 1.6 }, { id: 'hofNe', x: 20, z: 50, weight: 1.6 },
  { id: 'mitte', x: 0, z: 0, weight: 3.4 }, { id: 'mitteW', x: -22, z: 0, weight: 1.2 }, { id: 'mitteE', x: 22, z: 0, weight: 1.2 },
  { id: 'durchS', x: 0, z: -21, weight: 2 }, { id: 'durchN', x: 0, z: 21, weight: 2 },
  { id: 'torS', x: 0, z: -97, weight: 1 }, { id: 'torN', x: 0, z: 97, weight: 1 }, { id: 'gasseS', x: 0, z: -108, weight: 0.8 }, { id: 'gasseN', x: 0, z: 108, weight: 0.8 },
  { id: 'gWS', x: -40, z: -60, weight: 1.4 }, { id: 'gOS', x: 40, z: -60, weight: 1.4 }, { id: 'gWN', x: -40, z: 60, weight: 1.4 }, { id: 'gON', x: 40, z: 60, weight: 1.4 },
  { id: 'ostS', x: 66, z: -52, weight: 1 }, { id: 'ostN', x: 66, z: 52, weight: 1 }, { id: 'westS', x: -66, z: -52, weight: 1 }, { id: 'westN', x: -66, z: 52, weight: 1 },
  { id: 'wingWS', x: -40, z: -76, weight: 1.2, climb: true }, { id: 'wingES', x: 40, z: -76, weight: 1.2, climb: true }, { id: 'wingWN', x: -40, z: 76, weight: 1.2, climb: true }, { id: 'wingEN', x: 40, z: 76, weight: 1.2, climb: true },
  { id: 'wingWS2', x: -40, z: -44, weight: 1.2, climb: true }, { id: 'wingES2', x: 40, z: -44, weight: 1.2, climb: true }, { id: 'wingWN2', x: -40, z: 44, weight: 1.2, climb: true }, { id: 'wingEN2', x: 40, z: 44, weight: 1.2, climb: true },
  { id: 'qrS', x: 17, z: -21, weight: 1.4, climb: true }, { id: 'qrS2', x: -17, z: -21, weight: 1.4, climb: true }, { id: 'qrN', x: 17, z: 21, weight: 1.4, climb: true }, { id: 'qrN2', x: -17, z: 21, weight: 1.4, climb: true },
  { id: 'endE', x: 39, z: 0, weight: 1.3, climb: true }, { id: 'endW', x: -39, z: 0, weight: 1.3, climb: true },
];
export const LANES = {
  center: [[0, -100], [0, -60], [0, -30], [0, 0], [0, 30], [0, 60], [0, 100]],
  west: [[-66, -108], [-66, 108]], east: [[66, -108], [66, 108]],
};
export const CROSS_PATHS = [
  [[-62, -108], [0, -108], [62, -108]], [[-62, 108], [0, 108], [62, 108]],
  [[-40, -60], [0, -60], [40, -60]], [[-40, 60], [0, 60], [40, 60]], [[-22, 0], [0, 0], [22, 0]],
  [[-66, -60], [-40, -60]], [[66, -60], [40, -60]], [[-66, 60], [-40, 60]], [[66, 60], [40, 60]],
];
export const FLAGS = [
  { id: 'A', name: 'Hof Süd', x: 0, z: -58 },
  { id: 'B', name: 'Mittelhof', x: 0, z: 0 },
  { id: 'C', name: 'Hof Nord', x: 0, z: 58 },
];
export const SPAWNS = { A: spawnGrid(-16, 16, -84, -78, 6, 2), B: spawnGrid(-16, 16, 78, 84, 6, 2) };
