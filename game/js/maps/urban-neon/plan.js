// Neonviertel: buildings (36 walkable blocks, 3-5 floors, four-fold symmetric), waypoints, lanes, flags, spawns. Pure data.
// Quadrant x > 0, z > 0 is listed and mirrored; the front of a block (shop doors) looks onto a street or a yard.
import { bldSym, spawnGrid } from '../citykit.js';

// dark, saturated-but-muted facade paints (multiplied on the plaster / panel texture): teal, ink blue, plum, rust, slate, olive, sand
const PAL = [[0.46, 0.62, 0.64], [0.42, 0.48, 0.7], [0.66, 0.44, 0.6], [0.78, 0.5, 0.4], [0.55, 0.6, 0.66], [0.52, 0.62, 0.48], [0.78, 0.7, 0.55], [0.7, 0.55, 0.68], [0.5, 0.7, 0.72]];
const BRICK = [[0.7, 0.5, 0.46], [0.55, 0.52, 0.6], [0.78, 0.62, 0.5], [0.5, 0.58, 0.55]];
let pi = 0;

// [x0, x1, z0, z1, front, style, floors] for the quadrant x > 0, z > 0
const QUAD = [
  [12, 37, 7, 19, '-z', 'plattenbau', 4], [8, 37, 25, 37, '+z', 'altbau', 3],
  [43, 58, 7, 19, '-z', 'plattenbau', 5], [62, 74, 7, 19, '-z', 'altbau', 4], [43, 74, 25, 37, '+z', 'altbau', 4],
  [8, 37, 43, 55, '-z', 'altbau', 4], [16, 37, 61, 74, '-z', 'plattenbau', 5],
  [43, 74, 43, 55, '-z', 'plattenbau', 3], [43, 74, 61, 74, '-z', 'altbau', 4],
];
export const BUILDINGS = QUAD.flatMap((q) => bldSym(...q).map((b) => {
  const k = pi++;
  return { ...b, pal: PAL[(k * 5 + 2) % PAL.length], brick: BRICK[(k * 3 + 1) % BRICK.length] };
}));

const wp = (id, x, z, weight = 1) => ({ id, x, z, weight });
const sym4 = (id, x, z, w) => [wp(id, x, z, w), wp(id + 'm', -x, z, w), wp(id + 'n', x, -z, w), wp(id + 'o', -x, -z, w)];
export const WAYPOINTS = [
  wp('flagA', 0, -30, 3), wp('flagU', 0, 0, 3.6), wp('flagH', 0, 33, 3),
  wp('hallW', -7, 0, 1.6), wp('hallE', 7, 0, 1.6), wp('hallN', 0, 7, 1.4), wp('hallS', 0, -7, 1.4),
  wp('hallNW', -7, 7, 1.2), wp('hallNE', 7, 7, 1.2), wp('hallSW', -7, -7, 1.2), wp('hallSE', 7, -7, 1.2),
  wp('platzN', 0, 13, 1), wp('platzS', 0, -13, 1), wp('platzE', 13, 0, 1), wp('platzW', -13, 0, 1),
  wp('baseN', 0, 66, 1), wp('baseS', 0, -66, 1),
  ...sym4('alleeA', 3, 48, 1.2), ...sym4('alleeB', 3, 18, 1.2), ...sym4('querA', 24, 0, 1.4), ...sym4('querB', 56, 0, 1.2),
  ...sym4('gasseA', 40, 20, 1.3), ...sym4('gasseB', 40, 48, 1.2), ...sym4('nudelA', 22, 40, 1.4), ...sym4('nudelB', 58, 40, 1.2),
  ...sym4('hofA', 22, 22, 1.2), ...sym4('hofB', 58, 22, 1.0), ...sym4('hofC', 28, 58, 1.0), ...sym4('hofD', 58, 58, 0.9),
  ...sym4('eckA', 40, 4, 1), ...sym4('eckB', 40, 66, 0.9),
];
export const LANES = {
  center: [[0, -70], [0, -48], [0, -30], [0, -14], [0, 14], [0, 30], [0, 48], [0, 70]],
  west: [[-40, -70], [-40, -40], [-40, 0], [-40, 40], [-40, 70]],
  east: [[40, -70], [40, -40], [40, 0], [40, 40], [40, 70]],
};
export const CROSS_PATHS = [
  [[-70, 0], [-30, 0], [-14, 0]], [[14, 0], [30, 0], [70, 0]], [[-70, 40], [-40, 40], [-5, 40]], [[5, 40], [40, 40], [70, 40]],
  [[-70, -40], [-40, -40], [-5, -40]], [[5, -40], [40, -40], [70, -40]],
];
export const FLAGS = [
  { id: 'A', name: 'Marktgasse', x: 0, z: -30 },
  { id: 'U', name: 'U-Bahn-Bahnsteig', x: 0, z: 0 },
  { id: 'H', name: 'Hochbahn-Halt', x: 0, z: 33 },
];
export const SPAWNS = {
  A: [...spawnGrid(-13, -3, -73, -61, 4, 3), ...spawnGrid(3, 13, -73, -61, 4, 3)],
  B: [...spawnGrid(-13, -3, 61, 73, 4, 3), ...spawnGrid(3, 13, 61, 73, 4, 3)],
};
