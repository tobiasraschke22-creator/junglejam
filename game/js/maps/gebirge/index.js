// Gebirge (mountains) definition for applyMap(): 480 x 480 m, steppe grass, ridges and passes, villages, river valley with a dam site.
import { gebirgeHeight, gebirgeNoVeg } from './terrain.js';
import { gebirgeSurface } from './surface.js';
import { SIZE, RIVER, BASES, FLAGS, LANES, CROSS_PATHS, PROPS, WAYPOINTS, SPAWNS, SPAWN_YAW, FAR_PAD } from './layout.js';
import { DAM, RESERVOIR, VALLEY } from './dam.js';
import { HELI_PADS } from './helipads.js';
import { AIRFIELDS } from './airfields.js';
import { FRONTLINE } from './frontline.js';

export const GEBIRGE = {
  id: 'gebirge', family: 'jungle', label: 'Gebirge',
  description: 'Gras, Berge, Hügelland, Täler und Dörfer, angelehnt an Afghanistan. Lange Wege, Fahrzeuge wichtig, ein Staudamm im Norden.',
  SIZE, height: gebirgeHeight,
  BASES, TEMPLE: FAR_PAD, WEST_RUINS: FAR_PAD, RIVER, LANES, CROSS_PATHS, WAYPOINTS, SPAWNS, SPAWN_YAW, PROPS, FLAGS,
  DAM, RESERVOIR, VALLEY, HELI_PADS, AIRFIELDS, FRONTLINE,
  FEATURES: {
    temple: false, ruins: false, bridges: false, piers: false, swamp: false,
    surface: gebirgeSurface, noVeg: gebirgeNoVeg,
    vegetation: () => import('../../world/mountain-veg.js'),
    extras: () => import('./extras.js'),
    grassTint: [1.35, 1.0, 1.1], rockTint: [1.9, 1.6, 1.25],                      // dry steppe: golden-olive instead of jungle green
    tod: { day: { horizon: 0xd2cdb9, zenith: 0x3b79c2, hemiSky: 0xbfd8f0, hemiGround: 0x7b6b4a, fog: 0.85, light: [1.0, 0.95, 0.82], sun: 3.3 } },
  },
  WALKWAYS: [],
};
