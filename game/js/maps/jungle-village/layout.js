// Dschungel Dorf: a village street along z with huts on both sides, a clearing with fire pit and market stalls in the middle,
// flags at the two village ends. Team A at -z, team B at +z (bases keep the jungle positions). No explosive barrels.
import { mirrorZ, mirrorLine, spawnsFor } from '../variant.js';

export const CLEARING = { x: 0, z: 0, radius: 20, height: 2.4, rampRadius: 32 };
export const ENDS = [
  { x: 0, z: -64, radius: 12, height: 2.7, rampRadius: 22 },
  { x: 0, z: 64, radius: 12, height: 2.7, rampRadius: 22 },
];
const BASES = { A: { x: 0, z: -96, radius: 16, height: 3.0 }, B: { x: 0, z: 96, radius: 16, height: 3.0 } };

const WEST_A = [[-8, -86], [-30, -66], [-36, -36], [-34, 0]];
const EAST_A = [[8, -86], [30, -66], [36, -36], [34, 0]];
const LANES = {
  center: [[0, -88], [0, -64], [0, -34], [0, 0], [0, 34], [0, 64], [0, 88]],
  west: [...WEST_A, ...mirrorLine(WEST_A)],
  east: [...EAST_A, ...mirrorLine(EAST_A)],
};
const CROSS_PATHS = [
  [[-34, 0], [-12, 0]], [[12, 0], [34, 0]],
  [[-30, -66], [0, -64], [30, -66]], [[-30, 66], [0, 64], [30, 66]],
  [[-36, -36], [-8, -34]], [[36, -36], [8, -34]], [[-36, 36], [-8, 34]], [[36, 36], [8, 34]],
];

const WAYPOINTS = [
  { id: 'clearing', x: 0, z: 0, weight: 3 },
  { id: 'fire', x: 0, z: 6, weight: 1 }, { id: 'fire2', x: 0, z: -6, weight: 1 },
  { id: 'endS', x: 0, z: -62, weight: 2 }, { id: 'endN', x: 0, z: 62, weight: 2 },
  { id: 'streetS', x: 0, z: -40, weight: 1.5 }, { id: 'streetN', x: 0, z: 40, weight: 1.5 },
  { id: 'hutW1', x: -16, z: -48, weight: 1 }, { id: 'hutE1', x: 16, z: -48, weight: 1 },
  { id: 'hutW2', x: -16, z: 48, weight: 1 }, { id: 'hutE2', x: 16, z: 48, weight: 1 },
  { id: 'westS', x: -34, z: -36, weight: 1 }, { id: 'eastS', x: 34, z: -36, weight: 1 },
  { id: 'westN', x: -34, z: 36, weight: 1 }, { id: 'eastN', x: 34, z: 36, weight: 1 },
  { id: 'chiefW', x: -22, z: -18, weight: 1 }, { id: 'chiefE', x: 22, z: -18, weight: 1 },
];

// Team A half (z < 0), mirrored for team B. Huts face the street (door side toward x = 0).
const HALF = [
  { type: 'hut', x: -13, z: -58, rot: Math.PI / 2, w: 6, d: 5 }, { type: 'hut', x: 13, z: -60, rot: -Math.PI / 2, w: 5, d: 5 },
  { type: 'hut', x: -13, z: -46, rot: Math.PI / 2, w: 5, d: 5 }, { type: 'hut', x: 13, z: -47, rot: -Math.PI / 2, w: 6, d: 5 },
  { type: 'hut', x: -12, z: -34, rot: Math.PI / 2, w: 5, d: 5 }, { type: 'hut', x: 12, z: -33, rot: -Math.PI / 2, w: 5, d: 5 },
  { type: 'hut', x: -25, z: -53, rot: 1.2, w: 5, d: 4 }, { type: 'hut', x: 25, z: -51, rot: -1.2, w: 5, d: 4 },
  { type: 'hut', x: -25, z: -41, rot: 1.9, w: 5, d: 5 }, { type: 'hut', x: 25, z: -39, rot: -1.9, w: 5, d: 5 },
  { type: 'house2', x: -19, z: -20, rot: 0.3, w: 9, d: 7 }, { type: 'house2', x: 19, z: -19, rot: -0.3, w: 9, d: 7 },
  { type: 'fence', x: -14, z: -13, rot: Math.PI / 2, len: 6 }, { type: 'fence', x: 14, z: -13, rot: Math.PI / 2, len: 6 },
  { type: 'fence', x: -26, z: -28, rot: 0.2, len: 7 }, { type: 'fence', x: 26, z: -28, rot: -0.2, len: 7 },
  { type: 'crateStack', x: -6, z: -15, rot: 0.3 }, { type: 'crateStack', x: 7, z: -14, rot: -0.4 },
  { type: 'crate', x: -3, z: -18, rot: 0.6 }, { type: 'crate', x: 4, z: -20, rot: -0.2 },
  { type: 'wall', x: -8, z: -26, rot: 0.1, len: 5, h: 1.2, material: 'sandbag' },
  { type: 'wall', x: 8, z: -26, rot: -0.1, len: 5, h: 1.2, material: 'sandbag' },
  { type: 'tower', x: 0, z: -73, rot: 0 },
  { type: 'tree', x: -20, z: -64, rot: 1 }, { type: 'tree', x: 21, z: -66, rot: 2 },
  { type: 'tree', x: -40, z: -20, rot: 3 }, { type: 'tree', x: 40, z: -22, rot: 4 }, { type: 'tree', x: -30, z: -78, rot: 5 },
  // base
  { type: 'hut', x: -11, z: -92, rot: 0.2, w: 6, d: 5 }, { type: 'hut', x: 12, z: -94, rot: -0.3, w: 5, d: 5 },
  { type: 'crateStack', x: -5, z: -86, rot: 0.4 }, { type: 'crateStack', x: 6, z: -87, rot: -0.2 },
  { type: 'wall', x: -14, z: -80, rot: 0.3, len: 6, h: 1.3, material: 'sandbag' },
  { type: 'wall', x: 14, z: -80, rot: -0.3, len: 6, h: 1.3, material: 'sandbag' },
  { type: 'bunker', x: 20, z: -44 - 12, rot: -0.25, w: 7, d: 5 },
];

export const VILLAGE_LAYOUT = {
  BASES, LANES, CROSS_PATHS, WAYPOINTS,
  SPAWNS: spawnsFor(BASES.A, BASES.B),
  PROPS: [...HALF, ...mirrorZ(HALF)],
  FLAGS: [{ id: 'A', name: 'Dorfende Süd', x: 0, z: -64 }, { id: 'B', name: 'Dorfende Nord', x: 0, z: 64 }],
};
