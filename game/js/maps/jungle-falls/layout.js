// Dschungel Wasserfall: a N-S gorge (river x = 40 + 5 sin(z/22)) with a waterfall at z = -34, a pool below it and a stone bridge
// across the gorge at z = 0. Conquest flags on both banks and on the bridge. Team A at -z, team B at +z.
import { mirrorZ, spawnsFor } from '../variant.js';

export const GORGE = { baseX: 40, amp: 5, period: 22 };
export const gorgeX = (z) => GORGE.baseX + GORGE.amp * Math.sin(z / GORGE.period);
export const FALLS_Z = -34;       // waterfall: creek above (z < -34), pool below
export const BRIDGE = { z: 0, top: 4.35, halfWidth: 2.2, x0: 27, x1: 53 };

// Bank pads: flat strips on both banks so the bridge heads, flags and approach lanes sit level.
export const PADS = [16, 22, 28].map((x) => ({ x, z: 0, radius: 5, height: 4.2, rampRadius: 14 }))
  .concat([52, 58, 64].map((x) => ({ x, z: 0, radius: 5, height: 4.2, rampRadius: 14 })));

const BASES = { A: { x: 0, z: -96, radius: 16, height: 3.0 }, B: { x: 0, z: 96, radius: 16, height: 3.0 } };
// Lanes: centre + west on the west bank (both lead to the bridge), east lane crosses the creek / river mouth.
const LANES = {
  center: [[0, -88], [6, -60], [16, -30], [16, 0], [16, 30], [6, 60], [0, 88]],
  west: [[-8, -86], [-30, -60], [-40, -20], [-40, 0], [-40, 20], [-30, 60], [-8, 86]],
  east: [[8, -86], [30, -72], [46, -58], [60, -40], [64, 0], [60, 40], [52, 64], [36, 80], [8, 86]],
};
const CROSS_PATHS = [[[-40, 0], [16, 0]], [[16, 0], [28, 0], [40, 0], [52, 0], [64, 0]], [[16, -30], [-30, -60]], [[16, 30], [-30, 60]]];

const WAYPOINTS = [
  { id: 'bridge', x: 40, z: 0, weight: 3 },
  { id: 'bankW', x: 18, z: 0, weight: 2 }, { id: 'bankE', x: 62, z: 0, weight: 2 },
  { id: 'rimWS', x: 24, z: -16, weight: 1 }, { id: 'rimWN', x: 24, z: 16, weight: 1 },
  { id: 'rimES', x: 56, z: -16, weight: 1 }, { id: 'rimEN', x: 56, z: 16, weight: 1 },
  { id: 'pool', x: 20, z: -22, weight: 1.5 }, { id: 'creek', x: 52, z: -52, weight: 1 },
  { id: 'westS', x: -38, z: -30, weight: 1 }, { id: 'westN', x: -38, z: 30, weight: 1 },
  { id: 'midS', x: 6, z: -58, weight: 1 }, { id: 'midN', x: 6, z: 58, weight: 1 },
  { id: 'mouth', x: 44, z: 76, weight: 1 },
];

const HALF = [
  { type: 'tower', x: 20, z: -11, rot: 0 }, { type: 'tower', x: 60, z: -11, rot: 0 },
  { type: 'crateStack', x: 23, z: -6, rot: 0.3 }, { type: 'crateStack', x: 57, z: -6, rot: -0.3 },
  { type: 'wall', x: 14, z: -7, rot: Math.PI / 2, len: 5, h: 1.2, material: 'sandbag' },
  { type: 'wall', x: 66, z: -7, rot: Math.PI / 2, len: 5, h: 1.2, material: 'sandbag' },
  { type: 'crate', x: 18, z: -6, rot: 0.6 }, { type: 'crate', x: 62, z: -6, rot: -0.4 },
  { type: 'hut', x: 6, z: -16, rot: 0.4, w: 6, d: 5 }, { type: 'hut', x: 74, z: -16, rot: -0.3, w: 5, d: 5 },
  { type: 'house2', x: -22, z: -34, rot: 0.35, w: 9, d: 7 },
  { type: 'bunker', x: 8, z: -42, rot: -0.25, w: 7, d: 5 },
  { type: 'wall', x: -40, z: -8, rot: 0.2, len: 6, h: 1.3, material: 'sandbag' },
  { type: 'fence', x: -30, z: -52, rot: -0.6, len: 8 },
  { type: 'tree', x: 10, z: -12, rot: 1 }, { type: 'tree', x: 70, z: -8, rot: 2 }, { type: 'tree', x: -14, z: -60, rot: 3 },
  // base
  { type: 'hut', x: -11, z: -92, rot: 0.2, w: 6, d: 5 }, { type: 'hut', x: 12, z: -94, rot: -0.3, w: 5, d: 5 },
  { type: 'tower', x: 0, z: -84, rot: 0 },
  { type: 'crateStack', x: -5, z: -86, rot: 0.4 }, { type: 'crateStack', x: 6, z: -87, rot: -0.2 },
  { type: 'wall', x: -14, z: -80, rot: 0.3, len: 6, h: 1.3, material: 'sandbag' },
  { type: 'wall', x: 14, z: -80, rot: -0.3, len: 6, h: 1.3, material: 'sandbag' },
];

export const FALLS_LAYOUT = {
  BASES, LANES, CROSS_PATHS, WAYPOINTS,
  RIVER: { baseX: GORGE.baseX, amp: GORGE.amp, period: GORGE.period, halfWidth: 9, bankWidth: 2.4, bedY: -2.6 },
  SPAWNS: spawnsFor(BASES.A, BASES.B),
  PROPS: [...HALF, ...mirrorZ(HALF)],
  FLAGS: [{ id: 'A', name: 'Westufer', x: 16, z: 0 }, { id: 'B', name: 'Brücke', x: 40, z: 0 }, { id: 'C', name: 'Ostufer', x: 64, z: 0 }],
};
