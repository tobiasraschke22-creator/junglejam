// Dschungel Höhlen: the jungle temple in the centre plus two rock massifs (mesas) west and east of it. Each massif holds a small
// connected cave system: two mouths facing the temple (a trench cut into the hillside, then a stone roof), three chambers, floors at
// ground level. The caves are carved into the height grid (terrain.js) and roofed by stone slabs (extras.js).
// Flags: temple + the two cave mouths. Team A at -z, team B at +z. All coordinates are for the WEST massif; the east one is mirrored (x -> -x).
import { JUNGLE_LAYOUT as J } from '../jungle/layout.js';
import { FAR_PAD, mirrorZ, spawnsFor } from '../variant.js';

export const G0 = 2.6;                 // cave floor / forecourt height
export const MESA_H = G0 + 6.5;        // mesa top height
export const ROOF_Y = G0 + 2.8;        // underside of the roof slabs
export const MESA = { x0: -80, x1: -44, z0: -24, z1: 24 };       // west massif rectangle (outer edge facing the temple: x1)
/** Cave spaces [x0, x1, z0, z1]: mouth corridors reach out to x = -41 (open trench); the rest lies under the roof. */
export const CAVE_RECTS = [
  [-62, -41, -3, 3],     // M1: mouth corridor (flag side)
  [-72, -58, -7, 7],     // C1: main chamber
  [-68, -62, 6, 16],     // north branch
  [-74, -58, 14, 22],    // C2: north chamber
  [-60, -41, 15, 21],    // M2: second mouth corridor
  [-68, -62, -16, -6],   // south branch
  [-72, -60, -22, -14],  // C3: south chamber (dead end)
];
/** Walk lines through the caves (for tests and bot waypoints). */
export const CAVE_PATHS = [
  [[-37, 0], [-46, 0], [-64, 0], [-65, 10], [-66, 18], [-50, 18], [-38, 18]],
  [[-65, 0], [-65, -10], [-66, -18]],
];

export const mirrorX = (r) => [-r[1], -r[0], r[2], r[3]];
export const mirrorLineX = (pts) => pts.map(([x, z]) => [-x, z]);

const BASES = { A: { x: 0, z: -96, radius: 16, height: 3.0 }, B: { x: 0, z: 96, radius: 16, height: 3.0 } };
// Forecourt pads in front of the mouths (flat, at floor height).
export const PADS = [-1, 1].flatMap((s) => [[s * 39, 0], [s * 39, 18]].map(([x, z]) => ({ x, z, radius: 5, height: G0, rampRadius: 13 })));

const LANES = {
  center: J.LANES.center,
  west: [[-8, -86], [-30, -62], [-38, -34], [-38, 0], [-38, 18], [-38, 34], [-30, 62], [-8, 86]],
  east: [[8, -86], [30, -62], [38, -34], [38, 0], [38, 18], [38, 34], [30, 62], [8, 86]],
};
const CROSS_PATHS = [[[-38, 0], [-14, 0]], [[14, 0], [38, 0]], [[-38, -34], [0, -60]], [[38, -34], [0, -60]], [[-38, 34], [0, 60]], [[38, 34], [0, 60]]];

const WAYPOINTS = [
  { id: 'temple', x: 0, z: 0, weight: 3 }, { id: 'templeS', x: 0, z: -20, weight: 1 }, { id: 'templeN', x: 0, z: 20, weight: 1 },
  { id: 'mouthW', x: -38, z: 0, weight: 2.5 }, { id: 'mouthE', x: 38, z: 0, weight: 2.5 },
  { id: 'mouth2W', x: -38, z: 18, weight: 1.5 }, { id: 'mouth2E', x: 38, z: 18, weight: 1.5 },
  { id: 'c1W', x: -65, z: 0, weight: 1.5 }, { id: 'c1E', x: 65, z: 0, weight: 1.5 },
  { id: 'c2W', x: -66, z: 18, weight: 1 }, { id: 'c2E', x: 66, z: 18, weight: 1 },
  { id: 'c3W', x: -66, z: -18, weight: 1 }, { id: 'c3E', x: 66, z: -18, weight: 1 },
  { id: 'topW', x: -60, z: 0, weight: 0.8 }, { id: 'topE', x: 60, z: 0, weight: 0.8 },
  { id: 'midS', x: 0, z: -58, weight: 1 }, { id: 'midN', x: 0, z: 58, weight: 1 },
  { id: 'westS', x: -36, z: -62, weight: 1 }, { id: 'eastS', x: 36, z: -62, weight: 1 },
];

// Props. Outside: team A half (z < 0) mirrored to B; cave props are placed inside the chambers (east copy by x-mirroring).
const HALF = [
  { type: 'wall', x: -10, z: -16, rot: 0, len: 7, h: 2.2, material: 'stone' }, { type: 'wall', x: 10, z: -16, rot: 0, len: 7, h: 2.2, material: 'stone' },
  { type: 'wall', x: -3, z: -50, rot: 0, len: 5, h: 1.2, material: 'sandbag' }, { type: 'crate', x: 5, z: -46, rot: 0.6 },
  { type: 'crateStack', x: -6, z: -38, rot: 0.1 }, { type: 'fence', x: 8, z: -32, rot: 1.2, len: 7 },
  { type: 'wall', x: -33, z: -8, rot: Math.PI / 2, len: 5, h: 1.3, material: 'sandbag' }, { type: 'wall', x: 33, z: -8, rot: Math.PI / 2, len: 5, h: 1.3, material: 'sandbag' },
  { type: 'crateStack', x: -32, z: -14, rot: 0.3 }, { type: 'crateStack', x: 32, z: -14, rot: -0.3 },
  { type: 'hut', x: -44, z: -40, rot: 0.9, w: 5, d: 4 }, { type: 'hut', x: 44, z: -40, rot: -0.9, w: 5, d: 4 },
  { type: 'house2', x: -24, z: -40, rot: 0.35, w: 9, d: 7 }, { type: 'bunker', x: 22, z: -42, rot: -0.25, w: 7, d: 5 },
  { type: 'tree', x: -14, z: -70, rot: 0 }, { type: 'tree', x: 16, z: -68, rot: 1 }, { type: 'tree', x: -26, z: -26, rot: 2 }, { type: 'tree', x: 26, z: -28, rot: 3 },
  // base
  { type: 'hut', x: -11, z: -92, rot: 0.2, w: 6, d: 5 }, { type: 'hut', x: 12, z: -94, rot: -0.3, w: 5, d: 5 }, { type: 'tower', x: 0, z: -84, rot: 0 },
  { type: 'crateStack', x: -5, z: -86, rot: 0.4 }, { type: 'crateStack', x: 6, z: -87, rot: -0.2 },
  { type: 'wall', x: -14, z: -80, rot: 0.3, len: 6, h: 1.3, material: 'sandbag' }, { type: 'wall', x: 14, z: -80, rot: -0.3, len: 6, h: 1.3, material: 'sandbag' },
];
const CAVE_PROPS = [
  { type: 'crateStack', x: -70, z: -5, rot: 0.3 }, { type: 'crate', x: -60, z: 5, rot: 0.8 }, { type: 'crate', x: -61, z: 3.6, rot: 0.2 },
  { type: 'crateStack', x: -72, z: 20, rot: 1.1 }, { type: 'crate', x: -70, z: -20, rot: 0.5 }, { type: 'crateStack', x: -62, z: -19, rot: 0.1 },
];
const PROPS = [
  ...HALF, ...mirrorZ(HALF), ...CAVE_PROPS, ...CAVE_PROPS.map((p) => ({ ...p, x: -p.x, rot: Math.PI - p.rot })),
];

export const CAVES_LAYOUT = {
  BASES, LANES, CROSS_PATHS, WAYPOINTS, PROPS,
  TEMPLE: J.TEMPLE, WEST_RUINS: FAR_PAD,
  SPAWNS: spawnsFor(BASES.A, BASES.B),
  FLAGS: [{ id: 'A', name: 'Westhöhle', x: -37, z: 0 }, { id: 'B', name: 'Tempel', x: 0, z: 0 }, { id: 'C', name: 'Osthöhle', x: 37, z: 0 }],
};
