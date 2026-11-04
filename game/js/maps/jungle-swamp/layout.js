// Dschungel Sumpf: shallow swamp water with reeds in the middle, boardwalks (WALKWAYS) as the fast routes, two dry islands with
// flags and a flag on the central platform of the walkway cross. Team A at -z, team B at +z (dry bases at the map ends).
import { spawnsFor } from '../variant.js';

export const ISLANDS = [{ x: -44, z: 0, radius: 10, height: 0.8, ramp: 12 }, { x: 44, z: 0, radius: 10, height: 0.8, ramp: 12 }];
export const SWAMP = { rx: 98, rz: 70 };           // swamp ellipse half axes
const BASES = { A: { x: 0, z: -96, radius: 16, height: 3.0 }, B: { x: 0, z: 96, radius: 16, height: 3.0 } };

const mz = (pts) => pts.map(([x, z]) => [x, -z]);
const mx = (pts) => pts.map(([x, z]) => [-x, z]);
const SW_A = [[-8, -80], [-22, -60], [-34, -38], [-42, -12]];       // base A -> west island
const SE_A = mx(SW_A);
const NS = [[0, -78], [0, -40], [0, 0], [0, 40], [0, 78]];
const LANES = {
  center: [[0, -88], ...NS, [0, 88]],
  west: [[-8, -86], ...SW_A, [-44, 0], ...mz(SW_A).reverse(), [-8, 86]],
  east: [[8, -86], ...SE_A, [44, 0], ...mz(SE_A).reverse(), [8, 86]],
};
const CROSS_PATHS = [[[-44, 0], [-2, 0]], [[2, 0], [44, 0]]];

/** Boardwalks built by world/boardwalks.js (deck 0.32 m above the ground, at least 0.45 m above the water). */
export const WALKWAYS = [
  { pts: NS, width: 1.8, rails: false },
  { pts: SW_A, width: 1.6, rails: false }, { pts: SE_A, width: 1.6, rails: false },
  { pts: mz(SW_A), width: 1.6, rails: false }, { pts: mz(SE_A), width: 1.6, rails: false },
  { pts: [[-34, 0], [-18, 0], [-4, 0]], width: 1.6, rails: false },
  { pts: [[34, 0], [18, 0], [4, 0]], width: 1.6, rails: false },
  { pts: [[0, -3], [0, 3]], width: 5, rails: false },                 // central platform (flag)
];

const WAYPOINTS = [
  { id: 'platform', x: 0, z: 0, weight: 3 },
  { id: 'islandW', x: -44, z: 0, weight: 2.5 }, { id: 'islandE', x: 44, z: 0, weight: 2.5 },
  { id: 'wS', x: -26, z: -52, weight: 1 }, { id: 'eS', x: 26, z: -52, weight: 1 },
  { id: 'wN', x: -26, z: 52, weight: 1 }, { id: 'eN', x: 26, z: 52, weight: 1 },
  { id: 'nsS', x: 0, z: -34, weight: 1.5 }, { id: 'nsN', x: 0, z: 34, weight: 1.5 },
  { id: 'wMid', x: -20, z: 0, weight: 1 }, { id: 'eMid', x: 20, z: 0, weight: 1 },
  { id: 'wIn', x: -38, z: -24, weight: 1 }, { id: 'eIn', x: 38, z: -24, weight: 1 },
  { id: 'wIn2', x: -38, z: 24, weight: 1 }, { id: 'eIn2', x: 38, z: 24, weight: 1 },
];

// Island props (west island, mirrored to the east), then the dry bases (mirrored to team B).
const ISLE = [
  { type: 'hut', x: -48, z: -5, rot: 0.3, w: 5, d: 5 }, { type: 'hut', x: -41, z: 6, rot: -0.5, w: 5, d: 4 },
  { type: 'crateStack', x: -45, z: 4, rot: 0.4 }, { type: 'wall', x: -38, z: -5, rot: 1.2, len: 5, h: 1.2, material: 'sandbag' },
  { type: 'tower', x: -52, z: 2, rot: 0 },
];
const BASE_A = [
  { type: 'hut', x: -11, z: -92, rot: 0.2, w: 6, d: 5 }, { type: 'hut', x: 12, z: -94, rot: -0.3, w: 5, d: 5 },
  { type: 'tower', x: 0, z: -84, rot: 0 },
  { type: 'crateStack', x: -5, z: -86, rot: 0.4 }, { type: 'crateStack', x: 6, z: -87, rot: -0.2 },
  { type: 'wall', x: -14, z: -80, rot: 0.3, len: 6, h: 1.3, material: 'sandbag' },
  { type: 'wall', x: 14, z: -80, rot: -0.3, len: 6, h: 1.3, material: 'sandbag' },
  { type: 'house2', x: -26, z: -80, rot: 0.2, w: 9, d: 7 },
];
const PROPS = [
  ...ISLE, ...ISLE.map((p) => ({ ...p, x: -p.x, rot: Math.PI - (p.rot || 0) })),
  ...BASE_A, ...BASE_A.map((p) => ({ ...p, z: -p.z, rot: Math.PI - (p.rot || 0) })),
];

export const SWAMP_LAYOUT = {
  BASES, LANES, CROSS_PATHS, WAYPOINTS, PROPS,
  RIVER: { baseX: 0, amp: 0, period: 22, halfWidth: 92, bankWidth: 6, bedY: -2.6 },   // only sizes the water sheet (x = +-98.8)
  SPAWNS: spawnsFor(BASES.A, BASES.B),
  FLAGS: [{ id: 'A', name: 'Westinsel', x: -44, z: 0 }, { id: 'B', name: 'Steg', x: 0, z: 0 }, { id: 'C', name: 'Ostinsel', x: 44, z: 0 }],
};
