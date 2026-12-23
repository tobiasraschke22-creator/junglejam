// Koralleninsel, Beiwerk: Treibholz und Steine am Saum, dichtes Unterholz am Kamm, Strandgras. Daten für world/detail-kit.js.
import { smoothstep } from '../../core/noise.js';
import { applyDetail, floorLayers } from '../../world/detail-kit.js';
import { height, shore } from './terrain.js';

const inland = (x, z) => smoothstep(14, 26, shore(x, z));
const dune = (x, z) => { const h = height(x, z); return h > 0.1 && h < 1.3 ? 1 : 0; };
const rim = (x, z) => { const s = shore(x, z); return s > -9 && s < 6 ? 1 : 0; };

const LAYERS = [
  ...floorLayers(0.8, inland),
  { kind: 'broad', cell: 5, p: 0.5, mask: inland }, { kind: 'flower', cell: 6, p: 0.5, mask: inland }, { kind: 'banana', cell: 11, p: 0.6, mask: inland, min: 'medium' },
  { kind: 'tuft', cell: 3.4, p: 0.35, mask: dune, any: true, scale: [0.8, 1.3], pd: 1.2 },
  { kind: 'rock', cell: 9, p: 0.35, mask: rim, any: true, water: -3, scale: [0.25, 0.8], moss: 0.15, pd: 3 },
  { kind: 'snag', cell: 30, p: 0.4, mask: dune, any: true, pd: 3 },
];
export default (env) => applyDetail(env, LAYERS);
