// Altstadt plan: waypoints, lanes, flags, spawns (derived from the open grid) and the full prop list.
import { N, KIND, cellX } from './open.js';
import { buildLots } from './lots.js';
import { buildProps } from './props.js';
import { spawnGrid } from '../citykit.js';

const L = buildLots();
export const GRID = L.kind;
export const PROPS_ALL = buildProps(L.kind, L.houses, L.blocks);
export const HOUSES = L.houses;

export const FLAGS = [
  { id: 'A', name: 'Moscheehof', x: 0, z: -37 },
  { id: 'B', name: 'Basar', x: 0, z: 0 },
  { id: 'C', name: 'Dachplatz', x: 0, z: 40 },
];
export const SPAWNS = { A: spawnGrid(-16, 16, -68, -62, 6, 2), B: spawnGrid(-16, 16, 62, 68, 6, 2) };

// waypoints: plaza centres, spawn courts and every lane crossing (open cell with open neighbours in both axes, one per 8 m)
export const WAYPOINTS = [
  { id: 'basar', x: 0, z: 0, weight: 3.4 }, { id: 'moschee', x: 0, z: -40, weight: 3 }, { id: 'dachplatz', x: 0, z: 40, weight: 3 },
  { id: 'basarW', x: -12, z: 0, weight: 1.6 }, { id: 'basarE', x: 12, z: 0, weight: 1.6 }, { id: 'basarN', x: 0, z: 10, weight: 1.4 }, { id: 'basarS', x: 0, z: -10, weight: 1.4 },
  { id: 'hofA', x: 0, z: -64, weight: 1.2 }, { id: 'hofB', x: 0, z: 64, weight: 1.2 },
];
{
  let id = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (L.kind[j * N + i] !== KIND.LANE) continue;
    const x = cellX(i) + 1, z = cellX(j) + 1;
    if (Math.abs(x) > 70 || Math.abs(z) > 70 || WAYPOINTS.some((w) => Math.hypot(w.x - x, w.z - z) < 9)) continue;
    WAYPOINTS.push({ id: 'k' + id++, x, z, weight: 1 });
  }
}
export const LANES = {
  center: [[0, -64], [0, -57], [-24, -56], [-24, -32], [0, -32], [0, 0], [0, 32], [24, 32], [24, 56], [0, 57], [0, 64]],
  west: [[-48, -68], [-48, 0], [-48, 68]], east: [[48, -68], [48, 0], [48, 68]],
};
export const CROSS_PATHS = [-56, -32, -16, 16, 32, 56].map((z) => [[-68, z], [0, z], [68, z]]);
