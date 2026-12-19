// bigtest layout for applyMap(): base camps, cover at the flags, two villages of town houses (destruct/b-town.js), waypoints, spawns.
import { spawnsFor } from '../variant.js';
import { pathDistIn } from '../paths.js';
import { BASES, FLAGS, VILLAGES, ROADS } from './plan.js';

const around = (cx, cz, list) => list.map(([dx, dz, rest]) => ({ x: cx + dx, z: cz + dz, ...rest }));
const wall = (len, rot, h = 1.3) => ({ type: 'wall', rot, len, h, material: 'sandbag' });
const FRONT = Math.PI / 2;

const camp = (B, s) => around(B.x, B.z, [
  [14 * s, 0, { type: 'tower', rot: FRONT * s }],
  [-12 * s, -11, { type: 'crateStack', rot: 0.4 }], [-12 * s, 11, { type: 'crateStack', rot: -0.2 }],
  [17 * s, -15, wall(6, FRONT + 0.3)], [17 * s, 15, wall(6, FRONT - 0.3)],
]);
const cover = FLAGS.flatMap((f) => around(f.x, f.z, [
  [-9, 4, wall(5, FRONT + 0.4, 1.2)], [8, -6, wall(5, FRONT - 0.5, 1.2)], [-6, -9, { type: 'crateStack', rot: 0.6 }], [9, 7, { type: 'crate', rot: 0.2 }],
]));

/** Town houses on the village pads, walls on even coordinates (nav cell centres are odd), off the roads. */
const even = (v, h) => 2 * Math.round((v + h) / 2) - h;
function village(v) {
  const out = [];
  for (const [dx, dz, rot] of [[-32, -30, 0], [0, -34, 0], [32, -30, 0], [-36, 2, FRONT], [36, 2, FRONT], [-32, 34, Math.PI], [0, 38, Math.PI], [32, 34, Math.PI]]) {
    const w = 12, d = 8, hx = rot === FRONT ? d / 2 : w / 2, hz = rot === FRONT ? w / 2 : d / 2;
    const x = even(v.x + dx, hx), z = even(v.z + dz, hz);
    if (pathDistIn(ROADS, x, z) < 12) continue;
    out.push({ type: 'townhouse', x, z, rot, w, d });
  }
  return out;
}

export const PROPS = [...camp(BASES.A, 1), ...camp(BASES.B, -1), ...cover, ...VILLAGES.flatMap(village)];

const wp = (id, x, z, weight = 1) => ({ id, x, z, weight });
export const WAYPOINTS = [
  ...FLAGS.map((f) => wp('post' + f.id, f.x, f.z, 3)),
  ...VILLAGES.map((v, i) => wp('dorf' + i, v.x, v.z, 1.5)),
  wp('nordW', -800, -520), wp('nordO', 700, -520), wp('suedW', -700, 540), wp('suedO', 800, 460), wp('mitteW', -420, 110), wp('mitteO', 300, -90),
];

export const SPAWNS = spawnsFor(BASES.A, BASES.B);
export const SPAWN_YAW = { A: -Math.PI / 2, B: Math.PI / 2 };
