// Dschungel Sumpf detail (data for world/detail-kit.js): lily pad fields, dead snags and drift logs in the shallows, moss stones on the
// mud banks, fern / bush / banana growth on the dry hummocks and islands, forest-floor litter on the dry ground.
import { fbm2, smoothstep } from '../../core/noise.js';
import { applyDetail, floorLayers } from '../../world/detail-kit.js';
import { ISLANDS, SWAMP } from './layout.js';

const clump = (x, z) => smoothstep(-0.35, 0.4, fbm2(x * 0.07 + 9, z * 0.07 - 4, 3, 17));
const dry = (x, z, e) => (e.hAt(x, z) > 0.15 ? 1 : 0);
const island = (x, z) => 1 - smoothstep(10, 24, Math.min(...ISLANDS.map((i) => Math.hypot(x - i.x, z - i.z))));
const basin = (x, z) => 1 - smoothstep(0.85, 1.1, Math.hypot(x / SWAMP.rx, z / SWAMP.rz));   // only in and around the swamp basin
const hummock = (x, z, e) => dry(x, z, e) * basin(x, z) * (0.45 + 0.55 * clump(x, z));

const LAYERS = [
  ...floorLayers(1, dry),
  { kind: 'pad', cell: 5, p: 0.85, n: 4, mask: clump, wet: [-2.05, -1.35], water: -3, pd: 1.8, tree: 0.8 },
  { kind: 'snag', cell: 12, p: 0.6, wet: [-2.1, -0.9], water: -3, pd: 2.4, tree: 1.5 },
  { kind: 'driftwood', cell: 19, p: 0.55, wet: [-2.0, -1.45], water: -3, pd: 2.2 },
  { kind: 'rock', cell: 5.5, p: 0.5, wet: [-1.3, -0.1], water: -3, scale: [0.25, 0.6], moss: 1, pd: 1.8 },
  { kind: 'fern', cell: 2.4, p: 0.7, mask: hummock, scale: [0.9, 1.6], pd: 1.8 },
  { kind: 'bush', cell: 4.5, p: 0.55, mask: hummock },
  { kind: 'broad', cell: 5, p: 0.6, mask: hummock },
  { kind: 'banana', cell: 8, p: 0.8, mask: island, min: 'medium' },
  { kind: 'flower', cell: 5, p: 0.5, mask: island },
];

export default (env) => applyDetail(env, LAYERS);
