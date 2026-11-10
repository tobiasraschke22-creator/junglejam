// Schnell-Karte detail (data for world/detail-kit.js): the paved plaza is plant-free (noVeg), so weeds, leaves and rubble creep in from
// its rim (any: true); the cliff ring gets undergrowth, moss stones at its foot and liana curtains down the walls.
import { smoothstep } from '../../core/noise.js';
import { applyDetail, floorLayers } from '../../world/detail-kit.js';
import { SQUARE_R } from './layout.js';

const r = (x, z) => Math.hypot(x, z);
const PILLARS = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [a * 13, b * 13]);
const clearOfStone = (x, z) => (r(x, z) > 7 && PILLARS.every(([px, pz]) => Math.hypot(x - px, z - pz) > 2.2) ? 1 : 0);
const plaza = (x, z) => clearOfStone(x, z) * (1 - smoothstep(SQUARE_R + 1, SQUARE_R + 3, r(x, z)));
const rimWeeds = (x, z) => plaza(x, z) * smoothstep(17, SQUARE_R - 1, r(x, z));
const footing = (x, z) => smoothstep(34, 46, r(x, z)) * (r(x, z) < 49 ? 1 : 0);

const LAYERS = [
  ...floorLayers(0.8, (x, z) => (r(x, z) > SQUARE_R + 1.5 ? 1 : 0)),
  { kind: 'tuft', cell: 2.2, p: 0.6, mask: rimWeeds, any: true, pd: 1.5, scale: [0.8, 1.3] },
  { kind: 'fern', cell: 3.4, p: 0.55, mask: rimWeeds, any: true, scale: [0.8, 1.3] },
  { kind: 'flower', cell: 5.5, p: 0.5, mask: rimWeeds, any: true },
  { kind: 'litter', cell: 3, p: 0.6, n: 2, mask: plaza, any: true, pd: 1.4 },
  { kind: 'rock', cell: 6, p: 0.5, mask: (x, z) => plaza(x, z) * smoothstep(12, 26, r(x, z)), any: true, scale: [0.2, 0.45], moss: 0.6, pd: 2.2 },
  { kind: 'fern', cell: 2.2, p: 0.8, mask: footing, scale: [1.0, 1.7] },
  { kind: 'bush', cell: 4, p: 0.55, mask: footing },
  { kind: 'broad', cell: 5, p: 0.6, mask: footing },
  { kind: 'rock', cell: 4, p: 0.7, mask: footing, scale: [0.4, 0.78], moss: 1, pd: 2.4 },
];

/** Liana strands down the cliff ring (cliff foot ~48.4, top ~50, see terrain.js; cards follow the wall surface). */
function ring(e) {
  const out = [];
  for (let i = 0; i < 44; i++) {
    const a = ((i + e.rng() * 0.8) / 44) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const ray = [c * 47.2, s * 47.2, c, s, 4.2];
    const topY = e.hAt(c * 51, s * 51) - 0.3, bot = Math.max(e.hAt(ray[0], ray[1]) + 0.3, topY - 6 - e.rng() * 12);
    out.push({ x: ray[0], z: ray[1], top: topY, bot, ray });
    const low = e.hAt(ray[0], ray[1]);                                                  // short strands from the foot up (visible from the plaza)
    out.push({ x: ray[0], z: ray[1], top: low + 4 + e.rng() * 8, bot: low + 0.3, ray });
  }
  return out;
}

export default (env) => applyDetail(env, LAYERS, ring);
