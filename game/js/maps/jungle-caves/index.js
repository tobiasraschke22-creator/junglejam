// Dschungel Höhlen definition for applyMap(): jungle temple + two rock massifs with connected caves.
import { defineVariant } from '../variant.js';
import { CAVES_LAYOUT } from './layout.js';
import { CAVES_TERRAIN, cavesSurface, cavesNoVeg } from './terrain.js';

export const JUNGLE_CAVES = defineVariant({
  id: 'jungle-caves', label: 'Dschungel Höhlen',
  description: 'Der Tempel mit zwei Felsmassiven: Höhleneingänge führen zu kleinen, verbundenen Höhlen. Flaggen am Tempel und an den Höhleneingängen.',
  layout: CAVES_LAYOUT,
  terrain: CAVES_TERRAIN,
  features: { water: false, ruins: false, bridges: false, piers: false, swamp: false, surface: cavesSurface, noVeg: cavesNoVeg, extras: () => import('./extras.js'), detail: () => import('./detail.js') },
});
