// Schnell-Karte definition for applyMap(): jungle terrain, one 60 m square, short lanes, one flag.
import { defineVariant } from '../variant.js';
import { QUICK_LAYOUT } from './layout.js';
import { QUICK_TERRAIN, quickSurface, quickNoVeg } from './terrain.js';

export const QUICK = defineVariant({
  id: 'quick', label: 'Schnell-Karte',
  description: 'Kurze, schnelle Runden: ein gepflasterter Platz in der Mitte, zwei Spawns, eine Flagge.',
  layout: QUICK_LAYOUT,
  terrain: QUICK_TERRAIN,
  features: { temple: false, water: false, bridges: false, piers: false, swamp: false, surface: quickSurface, noVeg: quickNoVeg, extras: () => import('./extras.js'), detail: () => import('./detail.js') },
});
