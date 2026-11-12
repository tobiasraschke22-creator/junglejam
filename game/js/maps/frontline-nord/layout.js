// Frontlinie Nord layout data for applyMap(): bases, posts (= flags), waypoints, spawns and the props of the ground-floor version
// (base camps, post cover) plus the farms, barns and town houses of buildings.js. Team A camps in the west and faces +x, team B is the
// point-symmetric copy in the east (rot180). Every prop is checked against the analytic terrain (flat, off roads, off the river).
import { mulberry32 } from '../../core/noise.js';
import { spawnsFor, FAR_PAD, NO_RIVER } from '../variant.js';
import { pathDistIn } from '../paths.js';
import { SIZE, RIVER, BASES, FLAGS, LANES, CROSS_PATHS, BRIDGES, FORDS, HELI_PADS } from './plan.js';
import { frontlineNordHeight as hAt } from './terrain.js';
import { BUILDINGS } from './buildings.js';
import { LANDMARKS } from './landmarks.js';

export { SIZE, RIVER, BASES, FLAGS, LANES, CROSS_PATHS, FAR_PAD, NO_RIVER, HELI_PADS };

const ROADS = [...Object.values(LANES), ...CROSS_PATHS];
const riverX = (z) => RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period);
const rot180 = (p) => ({ ...p, x: -p.x, z: -p.z, rot: (p.rot || 0) + Math.PI });
const around = (cx, cz, list) => list.map(([dx, dz, rest]) => ({ x: cx + dx, z: cz + dz, ...rest }));
const FRONT = Math.PI / 2;       // team A looks toward +x: props with a "door side" turn by 90 degrees
const wall = (len, rot, h = 1.3) => ({ type: 'wall', rot, len, h, material: 'sandbag' });

const A = BASES.A;
const BASE_HALF = around(A.x, A.z, [
  [14, 0, { type: 'tower', rot: FRONT }],
  [-12, -11, { type: 'crateStack', rot: 0.4 }], [-12, 11, { type: 'crateStack', rot: -0.2 }],
  [-4, -18, { type: 'crate', rot: 0.5 }], [-4, 18, { type: 'crate', rot: 1.1 }], [-19, 0, { type: 'crate', rot: 0.2 }],
  [17, -15, wall(6, FRONT + 0.3)], [17, 15, wall(6, FRONT - 0.3)],
  [27, 0, { type: 'bunker', rot: FRONT, w: 7, d: 5 }],
]);

// cover at the three posts (posts are on flat 9 m pads; walls and crates form a loose ring)
const POST_COVER = FLAGS.flatMap((f) => around(f.x, f.z, [
  [-10, 4, wall(5, FRONT + 0.4, 1.2)], [9, -6, wall(5, FRONT - 0.5, 1.2)], [4, 10, wall(4, 0.3, 1.2)],
  [-6, -9, { type: 'crateStack', rot: 0.6 }], [10, 8, { type: 'crate', rot: 0.2 }], [-3, 3, { type: 'crate', rot: 0.9 }],
]));

/** Footprint free: flat enough (height spread under the rotated rectangle), off roads and river, not on a ford. */
function fits(p) {
  const hx = p.type === 'wall' ? p.len / 2 : p.type === 'bunker' ? p.w / 2 + 0.5 : p.type === 'tower' ? 2.5 : 1.4;
  const hz = p.type === 'wall' ? 0.6 : p.type === 'bunker' ? p.d / 2 + 0.5 : hx, rot = p.rot || 0;
  const c = Math.cos(rot), s = Math.sin(rot);
  let mn = Infinity, mx = -Infinity;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) {
    const h = hAt(p.x + a * hx * c + b * hz * s, p.z - a * hx * s + b * hz * c);
    mn = Math.min(mn, h); mx = Math.max(mx, h);
  }
  const r = Math.hypot(hx, hz);
  return mx - mn < (p.type === 'tower' ? 0.8 : 1.1) && pathDistIn(ROADS, p.x, p.z) > r + 1.5
    && Math.abs(p.x - riverX(p.z)) > RIVER.halfWidth + RIVER.bankWidth + r + 2;
}

const HALF = BASE_HALF.filter(fits);
export const PROPS = [...HALF, ...HALF.map(rot180), ...POST_COVER.filter(fits), ...BUILDINGS, ...LANDMARKS];   // + farms and town houses (buildings.js), silos + water tower (landmarks.js)

const wp = (id, x, z, weight = 1) => ({ id, x, z, weight });
const bankPoints = (list) => list.flatMap((c) => [wp(c.id + 'W', riverX(c.z) - 30, c.z, 1.2), wp(c.id + 'O', riverX(c.z) + 30, c.z, 1.2)]);
export const WAYPOINTS = [
  ...FLAGS.map((f) => wp('post' + f.id, f.x, f.z, 3)),
  ...bankPoints(BRIDGES), ...bankPoints(FORDS),
  wp('hofW', -300, 110, 1), wp('feldN', -180, -110, 1), wp('feldS', -120, 150, 1), wp('waldN', -90, -205, 1), wp('waldS', 90, 205, 1),
  wp('stadtN', 200, -110, 1.5), wp('stadtS', 250, 80, 1.5), wp('stadtO', 300, -30, 1), wp('stadtW', 175, 40, 1.5),
  wp('hangN', 150, -215, 1), wp('hangS', -150, 215, 1),
];

export const SPAWNS = spawnsFor(BASES.A, BASES.B);
export const SPAWN_YAW = { A: -Math.PI / 2, B: Math.PI / 2 };
