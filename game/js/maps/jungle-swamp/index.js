// Dschungel Sumpf definition for applyMap().
import { defineVariant } from '../variant.js';
import { SWAMP_LAYOUT, WALKWAYS } from './layout.js';
import { SWAMP_TERRAIN, swampSurface } from './terrain.js';

export const JUNGLE_SWAMP = defineVariant({
  id: 'jungle-swamp', label: 'Dschungel Sumpf',
  description: 'Flaches Sumpfwasser mit Schilf. Holzstege führen zu zwei trockenen Inseln und zur Plattform in der Mitte.',
  layout: SWAMP_LAYOUT,
  terrain: SWAMP_TERRAIN,
  features: { temple: false, bridges: false, piers: false, swamp: false, surface: swampSurface, extras: () => import('./extras.js'), detail: () => import('./detail.js') },
  walkways: WALKWAYS,
});
