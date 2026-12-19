// Havelheide layout for applyMap(): base camps, cover at the flags, waypoints, spawns. Villages, houses and places: buildings.js (E6 b).
import { ring } from '../variant.js';
import { BASES, FLAGS } from './plan.js';
import { VILLAGES, SITES } from './sites.js';
import { BUILDINGS } from './buildings.js';

const around = (cx, cz, list) => list.map(([dx, dz, rest]) => ({ x: cx + dx, z: cz + dz, ...rest }));
const wall = (len, rot, h = 1.3) => ({ type: 'wall', rot, len, h, material: 'sandbag' });
const FRONT = Math.PI / 2;

const camp = (B, s) => around(B.x, B.z, [
  [14 * s, 0, { type: 'tower', rot: FRONT * s }],
  [-12 * s, -14, { type: 'crateStack', rot: 0.4 }], [-12 * s, 14, { type: 'crateStack', rot: -0.2 }],
  [18 * s, -18, wall(6, FRONT + 0.3)], [18 * s, 18, wall(6, FRONT - 0.3)],
]);
const cover = FLAGS.flatMap((f) => around(f.x, f.z, [
  [-8, 4, wall(5, FRONT + 0.4, 1.2)], [7, -6, wall(5, FRONT - 0.5, 1.2)], [-5, -8, { type: 'crateStack', rot: 0.6 }], [8, 6, { type: 'crate', rot: 0.2 }],
]));
export const PROPS = [...camp(BASES.A, 1), ...camp(BASES.B, -1), ...cover, ...BUILDINGS];   // + villages, manor, station, barracks ruin, airfield buildings (buildings.js)

const wp = (id, x, z, weight = 1) => ({ id, x, z, weight });
export const WAYPOINTS = [
  ...FLAGS.map((f) => wp('post' + f.id, f.x, f.z, 3)),
  ...VILLAGES.filter((v) => v.id !== 'lindenhain').map((v) => wp(v.id, v.x, v.z, 1.5)),
  wp('kaserne', SITES.kaserne.x, SITES.kaserne.z, 2), wp('gutshof', SITES.gutshof.x, SITES.gutshof.z, 1.5), wp('tagebau', SITES.tagebau.x, SITES.tagebau.z, 1),
  wp('schlucht', -420, -1085, 1), wp('windpark', SITES.windpark.x, SITES.windpark.z - 120, 1),
];

/** 30 spawn points per team on three rings (6 / 12 / 18 m) around the base centre (pad radius 32 m, E7 widens for 80 per team if needed). */
const spawns = (B, dz) => [...ring(B.x, B.z + dz, 6, 6, 0.3), ...ring(B.x, B.z + dz, 12, 10, 0.1), ...ring(B.x, B.z + dz, 18, 14, 0.2)];
export const SPAWNS = { A: spawns(BASES.A, -2), B: spawns(BASES.B, 2) };
export const SPAWN_YAW = { A: -Math.PI / 2, B: Math.PI / 2 };
