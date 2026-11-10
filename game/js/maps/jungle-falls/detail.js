// Dschungel Wasserfall detail (data for world/detail-kit.js): moist gorge undergrowth (ferns, broad leaves, bananas, flowers), mossy
// boulders in the creek and pool, drift logs, forest-floor litter, and liana curtains on the gorge walls.
import { smoothstep } from '../../core/noise.js';
import { applyDetail, floorLayers } from '../../world/detail-kit.js';
import { FALLS_Z, gorgeX } from './layout.js';
import { gorgeHalf } from './terrain.js';

/** 1 right at the gorge edge, fading out over ~26 m. */
const near = (x, z) => 1 - smoothstep(3, 26, Math.abs(x - gorgeX(z)) - gorgeHalf(z));
const noFall = (z) => smoothstep(3, 8, Math.abs(z - FALLS_Z));     // keep the waterfall sheet free
const wet = (x, z) => near(x, z) * noFall(z);

const LAYERS = [
  ...floorLayers(1),
  { kind: 'fern', cell: 2.0, p: 0.85, mask: wet, scale: [1.0, 1.7], pd: 1.8 },
  { kind: 'broad', cell: 4.5, p: 0.7, mask: wet },
  { kind: 'banana', cell: 8, p: 0.75, mask: wet, min: 'medium' },
  { kind: 'flower', cell: 5, p: 0.6, mask: wet },
  { kind: 'bush', cell: 4, p: 0.5, mask: wet, scale: [0.9, 1.5] },
  { kind: 'rock', cell: 4.2, p: 0.75, mask: wet, scale: [0.35, 0.9], water: -3, moss: 1 },          // moss boulders, also in the shallows
  { kind: 'driftwood', cell: 16, p: 0.6, mask: (x, z) => (z > FALLS_Z + 6 ? 1 : 0), wet: [-2.6, -1.45], water: -3 },
];

/** Liana strands down both gorge walls (not over the bridge, not at the falls). */
function walls(e) {
  const out = [];
  for (let z = FALLS_Z + 8; z < 84; z += 3.2) {
    if (Math.abs(z) < 4.5) continue;
    const rx = gorgeX(z), gw = gorgeHalf(z);
    for (const s of [-1, 1]) {
      const ray = [rx + s * (gw - 0.4), z + (e.rng() - 0.5) * 1.5, s, 0, 6];
      const top = e.hAt(ray[0] + s * 6, ray[1]) - 0.3, bot = Math.max(e.hAt(ray[0], ray[1]) + 0.3, top - 9);
      if (top - bot > 2.2) out.push({ x: ray[0], z: ray[1], top, bot, ray });
    }
  }
  return out;
}

export default (env) => applyDetail(env, LAYERS, walls);
