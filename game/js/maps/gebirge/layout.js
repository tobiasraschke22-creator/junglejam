// Gebirge layout data for applyMap(): bases, flags, waypoints, spawns and the props (villages, base camps, flag cover, pass bunkers).
// Team A (blue) camps in the north-west, team B (red) in the south-east; props listed once for team A's side are rotated 180 degrees
// about the map centre for team B (point symmetry), the centre props are listed in full.
import { spawnsFor, FAR_PAD, NO_RIVER } from '../variant.js';
import { SIZE, RIVER, BASES, FLAGS, LANES, CROSS_PATHS, PASSES, VILLAGES } from './plan.js';
import { fits, VILLAGE_PROPS } from './villages.js';

export { SIZE, RIVER, BASES, FLAGS, LANES, CROSS_PATHS };
export { FAR_PAD, NO_RIVER };

const rot180 = (p) => ({ ...p, x: -p.x, z: -p.z, rot: (p.rot || 0) + Math.PI });
const around = (cx, cz, list) => list.map(([dx, dz, rest]) => ({ x: cx + dx, z: cz + dz, ...rest }));

// Base camp of team A (props relative to the base centre; base height plateau of radius 20).
const A = BASES.A;
const BASE_HALF = around(A.x, A.z, [
  [0, 12, { type: 'tower', rot: 0 }],
  [-13, -4, { type: 'adobe', rot: 1.2, w: 8, d: 6 }], [13, -8, { type: 'adobe', rot: -1.3, w: 7, d: 6 }],
  [-5, 8, { type: 'crateStack', rot: 0.4 }], [6, 7, { type: 'crateStack', rot: -0.2 }],
  [-12, 14, { type: 'wall', rot: 0.3, len: 6, h: 1.3, material: 'sandbag' }], [12, 14, { type: 'wall', rot: -0.3, len: 6, h: 1.3, material: 'sandbag' }],
  [16, 8, { type: 'crate', rot: 0.5 }], [-18, 6, { type: 'crate', rot: 1.1 }],
  [0, 24, { type: 'bunker', rot: 0, w: 7, d: 5 }],
]);

// Cover at the conquest flags and bunkers at the ridge passes (team A's half + centre; checked against the terrain).
const flagCover = (f, off) => around(f.x, f.z, off);
const FLAG_COVER = [
  ...flagCover(FLAGS[0], [[-9, 5, { type: 'wall', rot: 0.4, len: 5, h: 1.2, material: 'sandbag' }], [8, 7, { type: 'wall', rot: -0.5, len: 5, h: 1.2, material: 'sandbag' }],
    [5, -8, { type: 'crateStack', rot: 0.6 }], [-6, -7, { type: 'crate', rot: 0.2 }], [0, 10, { type: 'tower', rot: 0 }]]),
  ...flagCover(FLAGS[1], [[-9, 9, { type: 'wall', rot: 0.2, len: 6, h: 1.3, material: 'sandbag' }], [9, 10, { type: 'wall', rot: -0.2, len: 6, h: 1.3, material: 'sandbag' }],
    [10, -9, { type: 'crateStack', rot: 0.3 }], [-11, -8, { type: 'crate', rot: 0.9 }]]),
];
const CENTER = [
  ...flagCover(FLAGS[2], [[-14, 4, { type: 'wall', rot: Math.PI / 2, len: 6, h: 1.3, material: 'sandbag' }], [14, -4, { type: 'wall', rot: Math.PI / 2, len: 6, h: 1.3, material: 'sandbag' }],
    [-18, -8, { type: 'crateStack', rot: 0.5 }], [18, 8, { type: 'crateStack', rot: -0.5 }], [-6, 12, { type: 'crate', rot: 0.3 }], [7, -12, { type: 'crate', rot: 0.8 }]]),
];
const PASS_BUNKERS = [
  { type: 'bunker', x: PASSES[0].x - 12, z: PASSES[0].z + 12, rot: 0.7, w: 7, d: 5 },
  { type: 'bunker', x: PASSES[1].x - 11, z: PASSES[1].z - 12, rot: -0.6, w: 7, d: 5 },
];

const checked = (list) => list.filter((p) => {
  const r = p.type === 'adobe' || p.type === 'bunker' ? Math.max(p.w, p.d) / 2 + 0.5 : p.type === 'wall' ? p.len / 2 : 1.4;
  return fits(p.x, p.z, r, p.type === 'wall' ? 0.6 : r, p.rot || 0, 1.5, 2.5);
});

const HALF = checked([...BASE_HALF, ...FLAG_COVER, ...PASS_BUNKERS]);
export const PROPS = [...HALF, ...HALF.map(rot180), ...checked(CENTER), ...VILLAGE_PROPS];

const wp = (id, x, z, weight = 1) => ({ id, x, z, weight });
export const WAYPOINTS = [
  ...FLAGS.map((f) => wp('flag' + f.id, f.x, f.z, 3)),
  ...VILLAGES.map((v) => wp(v.id, v.x, v.z, 1.5)),
  ...PASSES.slice(0, 4).map((p, i) => wp('pass' + i, p.x, p.z, 1.5)),
  wp('reservoirW', PASSES[4].x, PASSES[4].z, 1), wp('reservoirE', PASSES[5].x, PASSES[5].z, 1),
  wp('valleyN', -30, -50, 1), wp('valleyS', 30, 50, 1), wp('eastN', 118, -110, 1), wp('westS', -118, 110, 1),
  wp('northRoad', 50, -160, 1), wp('southRoad', -50, 160, 1),
];

export const SPAWNS = spawnsFor(BASES.A, BASES.B);
export const SPAWN_YAW = { A: Math.PI, B: 0 };
