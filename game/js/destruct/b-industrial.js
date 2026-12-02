// Props of the ruined industrial city (map urban-industrie): registered into b-city-extra.js.
import { buildRuinBlock } from './b-industrial-block.js';
import { buildFactory } from './b-industrial-hall.js';
import { buildChimney } from './b-industrial-chimney.js';
import { buildShards } from './b-industrial-shards.js';
import { RAIL_PROPS } from './b-industrial-rail.js';
import { MISC_PROPS } from './b-industrial-misc.js';

export const INDUSTRIAL_PROPS = { ruinblock: buildRuinBlock, factory: buildFactory, chimney: buildChimney, shards: buildShards, ...RAIL_PROPS, ...MISC_PROPS };
