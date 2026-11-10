// Dschungel Wasserfall definition for applyMap().
import { defineVariant } from '../variant.js';
import { FALLS_LAYOUT } from './layout.js';
import { FALLS_TERRAIN, fallsSurface } from './terrain.js';

export const JUNGLE_FALLS = defineVariant({
  id: 'jungle-falls', label: 'Dschungel Wasserfall',
  description: 'Eine Schlucht mit Wasserfall, Becken und einer Steinbrücke. Flaggen an beiden Ufern und auf der Brücke.',
  layout: FALLS_LAYOUT,
  terrain: FALLS_TERRAIN,
  features: { temple: false, bridges: false, piers: false, swamp: false, surface: fallsSurface, extras: () => import('./extras.js'), detail: () => import('./detail.js') },
});
