// Koralleninsel für applyMap(): Tropeninsel mit Lagune, gestrandetem Frachter, Leuchtturm und Booten.
import { FAR_PAD } from '../variant.js';
import { BASES, SIZE, height, noVeg, shore, surface, tint } from './terrain.js';
import { BOATS, CROSS_PATHS, FLAGS, FRONTLINE, LANES, PROPS, SPAWNS, WALKWAYS, WAYPOINTS } from './layout.js';

export const INSEL = {
  id: 'insel', family: 'jungle', label: 'Koralleninsel', description: 'Tropeninsel mit Lagune, gestrandetem Frachter, Leuchtturm und Booten.',
  SIZE, height, BASES, TEMPLE: FAR_PAD, WEST_RUINS: FAR_PAD, LANES, CROSS_PATHS, WAYPOINTS, SPAWNS, SPAWN_YAW: { A: Math.PI, B: 0 }, PROPS, FLAGS, FRONTLINE, WALKWAYS,
  RIVER: { baseX: 0, amp: 0, period: 20, halfWidth: SIZE, bankWidth: 0, bedY: -2.55 },      // überall Wasser, wo das Gelände darunter liegt
  FEATURES: {
    temple: false, ruins: false, bridges: false, piers: false, swamp: false, surface, noVeg, sea: { deep: 0x04506e, shallow: 0x4fc4b4, shore }, boats: BOATS, steel: true,
    groundTint: { res: 480, fn: tint }, terrainStepLow: 3, grassTint: [0.8, 1.12, 0.66], extras: () => import('./extras.js'), detail: () => import('./detail.js'),
    tod: { day: { horizon: 0xc4e4ee, zenith: 0x2a86cc, hemiSky: 0xbfe2f6, hemiGround: 0xa8946c, fog: 0.8 }, dusk: { horizon: 0xffb27c, zenith: 0x4a4488 } },
  },
};
