// Registry of the Neonviertel prop types (merged into b-city-extra.js BUILDERS). p.type -> builder(S, p, rnd).
import { SIGN_PROPS_BUILD } from './b-neon-sign.js';
import { STREET_BUILD } from './b-neon-street.js';
import { ROOF_BUILD } from './b-neon-roof.js';
import { METRO_BUILD } from './b-neon-metro.js';
import { RAIL_BUILD } from './b-neon-rail.js';

export const NEON_PROPS = { ...SIGN_PROPS_BUILD, ...STREET_BUILD, ...ROOF_BUILD, ...METRO_BUILD, ...RAIL_BUILD };
