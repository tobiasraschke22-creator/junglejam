// Dschungel Dorf definition for applyMap().
import { defineVariant } from '../variant.js';
import { VILLAGE_LAYOUT } from './layout.js';
import { VILLAGE_TERRAIN, villageSurface, villageNoVeg } from './terrain.js';

export const JUNGLE_VILLAGE = defineVariant({
  id: 'jungle-village', label: 'Dschungel Dorf',
  description: 'Ein Dorf aus Hütten mit Lichtung, Feuerstelle und Marktständen. Flaggen an beiden Dorfenden.',
  layout: VILLAGE_LAYOUT,
  terrain: VILLAGE_TERRAIN,
  features: { temple: false, water: false, bridges: false, piers: false, swamp: false, surface: villageSurface, noVeg: villageNoVeg, extras: () => import('./extras.js'), detail: () => import('./detail.js') },
});
