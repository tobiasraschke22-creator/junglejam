// Dschungel Dorf detail (data for world/detail-kit.js): the village clearing itself stays plant-free (noVeg), so weeds, flowers, taro
// leaves and ferns creep in from its rim and gather around the huts (any: true), banana groves behind the houses, litter and
// mossy stones in the forest around.
import { smoothstep } from '../../core/noise.js';
import { applyDetail, floorLayers } from '../../world/detail-kit.js';

const r = (x, z) => Math.hypot(x, z);
/** Rim of the clearing and the village belt: outside the street, between r 16 and ~44. */
const rim = (x, z) => smoothstep(15.5, 21, r(x, z)) * (1 - smoothstep(30, 50, r(x, z))) * (Math.abs(x) > 5.5 ? 1 : 0);
/** Whole village belt along the street (huts on both sides, |x| < 30). */
const belt = (x, z) => (Math.abs(x) > 5.5 && Math.abs(x) < 32 && Math.abs(z) < 76 ? 1 : 0);
const forest = (x, z) => 1 - belt(x, z) * 0.6;

const LAYERS = [
  ...floorLayers(0.9, forest),
  { kind: 'tuft', cell: 2.2, p: 0.65, mask: rim, any: true, pd: 1.6, scale: [0.9, 1.5] },
  { kind: 'flower', cell: 4.5, p: 0.7, mask: rim, any: true },
  { kind: 'broad', cell: 5, p: 0.65, mask: rim, any: true },
  { kind: 'fern', cell: 2.8, p: 0.7, mask: rim, any: true, scale: [0.9, 1.5] },
  { kind: 'banana', cell: 8, p: 0.7, mask: belt, any: true, min: 'medium', prop: 4 },
  { kind: 'bush', cell: 5, p: 0.5, mask: belt, any: true, prop: 3.2 },
  { kind: 'flower', cell: 5, p: 0.5, mask: belt, any: true },
  { kind: 'litter', cell: 3.4, p: 0.5, n: 2, mask: belt, any: true, pd: 2 },
];

export default (env) => applyDetail(env, LAYERS);
