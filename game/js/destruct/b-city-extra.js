// Map-specific props of the Berlin variants (hof / park / site / spree). b-city-street.js hands every unknown type here.
import { YARD_PROPS } from './b-city-yard.js';
import { PARK_PROPS } from './b-city-park.js';
import { SITE_PROPS } from './b-city-site.js';
import { RIVER_PROPS } from './b-city-river.js';
import { NEON_PROPS } from './b-neon-index.js';
import { INDUSTRIAL_PROPS } from './b-industrial.js';

const BUILDERS = { ...YARD_PROPS, ...PARK_PROPS, ...SITE_PROPS, ...RIVER_PROPS, ...NEON_PROPS, ...INDUSTRIAL_PROPS };

/** true if the prop type is known and was built. */
export function buildExtraProp(S, p, rnd) {
  const b = BUILDERS[p.type];
  if (!b) return false;
  b(S, p, rnd);
  return true;
}
