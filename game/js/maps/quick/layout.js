// Schnell-Karte: one paved central square (about 60 m across), two spawns 90 m apart, one flag in the middle.
// Everything lies inside a ring of mountains (radius ~50 m), so rounds are short and fast. Team A at -z, team B at +z.
import { mirrorZ, spawnsFor } from '../variant.js';

export const SQUARE_R = 30;
const BASES = {
  A: { x: 0, z: -46, radius: 10, height: 2.0 },
  B: { x: 0, z: 46, radius: 10, height: 2.0 },
};

const LANES = {
  center: [[0, -42], [0, -30], [0, 0], [0, 30], [0, 42]],
  west: [[-6, -42], [-22, -26], [-26, 0], [-22, 26], [-6, 42]],
  east: [[6, -42], [22, -26], [26, 0], [22, 26], [6, 42]],
};
const CROSS_PATHS = [[[-26, 0], [-6, 0]], [[6, 0], [26, 0]]];

const WAYPOINTS = [
  { id: 'centre', x: 0, z: 0, weight: 3 },
  { id: 'nw', x: -16, z: -14, weight: 1.5 }, { id: 'ne', x: 16, z: -14, weight: 1.5 },
  { id: 'sw', x: -16, z: 14, weight: 1.5 }, { id: 'se', x: 16, z: 14, weight: 1.5 },
  { id: 'west', x: -27, z: 0, weight: 1 }, { id: 'east', x: 27, z: 0, weight: 1 },
  { id: 'gateS', x: 0, z: -28, weight: 1 }, { id: 'gateN', x: 0, z: 28, weight: 1 },
  { id: 'lowW', x: -22, z: -34, weight: 1 }, { id: 'lowE', x: 22, z: -34, weight: 1 },
  { id: 'highW', x: -22, z: 34, weight: 1 }, { id: 'highE', x: 22, z: 34, weight: 1 },
];

// Props of team A's half (z < 0), mirrored for team B. No explosive barrels / gas tanks on this map.
const HALF = [
  { type: 'wall', x: -9, z: -8, rot: 0.15, len: 6, h: 1.5, material: 'stone' },
  { type: 'wall', x: 9, z: -8, rot: -0.15, len: 6, h: 1.5, material: 'stone' },
  { type: 'wall', x: -20, z: -17, rot: 0.7, len: 5, h: 1.2, material: 'sandbag' },
  { type: 'wall', x: 20, z: -17, rot: -0.7, len: 5, h: 1.2, material: 'sandbag' },
  { type: 'crateStack', x: -15, z: -4, rot: 0.3 },
  { type: 'crateStack', x: 15, z: -4, rot: -0.3 },
  { type: 'crate', x: -3, z: -15, rot: 0.5 },
  { type: 'crate', x: 4, z: -16, rot: -0.2 },
  { type: 'hut', x: -26, z: -10, rot: 0.2, w: 5, d: 5 },
  { type: 'hut', x: 26, z: -10, rot: -0.2, w: 5, d: 5 },
  { type: 'house2', x: -21, z: -22, rot: 0.3, w: 8, d: 6 },
  { type: 'house2', x: 21, z: -22, rot: -0.3, w: 8, d: 6 },
  { type: 'tower', x: -30, z: -5, rot: 0 },
  { type: 'tower', x: 30, z: -5, rot: 0 },
  { type: 'tree', x: -34, z: -16, rot: 1 },
  { type: 'tree', x: 34, z: -16, rot: 2 },
  { type: 'tree', x: -12, z: -34, rot: 3 },
  { type: 'tree', x: 12, z: -34, rot: 4 },
  // spawn area
  { type: 'hut', x: -12, z: -50, rot: 0.2, w: 5, d: 4 },
  { type: 'hut', x: 12, z: -50, rot: -0.2, w: 5, d: 4 },
  { type: 'crateStack', x: -5, z: -41, rot: 0.4 },
  { type: 'crateStack', x: 5, z: -41, rot: -0.4 },
  { type: 'wall', x: -14, z: -39, rot: 0.3, len: 5, h: 1.2, material: 'sandbag' },
  { type: 'wall', x: 14, z: -39, rot: -0.3, len: 5, h: 1.2, material: 'sandbag' },
];
const CENTER = [
  { type: 'bunker', x: -15, z: 0, rot: Math.PI / 2, w: 7, d: 5 },
  { type: 'bunker', x: 15, z: 0, rot: Math.PI / 2, w: 7, d: 5 },
];

export const QUICK_LAYOUT = {
  BASES, LANES, CROSS_PATHS, WAYPOINTS,
  SPAWNS: spawnsFor(BASES.A, BASES.B),
  PROPS: [...HALF, ...mirrorZ(HALF), ...CENTER],
  FLAGS: [{ id: 'A', name: 'Platz', x: 0, z: 0 }],
};
