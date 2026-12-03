// Frontlinie Nord (960 x 960 m, Ausbaustufe 15 E1-E2): Konzept in CONCEPT.md. Farmland in the west, small town in the east, forest
// hills, river with 3 bridges and 2 fords, mountains north and south. Only reachable through the map choice (?map=frontline-nord).
import { frontlineNordHeight, frontlineNordNoVeg } from './terrain.js';
import { frontlineNordSurface } from './surface.js';
import { forestMask, mountainMask } from './zones.js';
import { gravelAt } from './gravel.js';
import { addFrontlineDetail } from './veg-detail.js';
import { SIZE, RIVER, BASES, FLAGS, LANES, CROSS_PATHS, PROPS, WAYPOINTS, SPAWNS, SPAWN_YAW, FAR_PAD, HELI_PADS } from './layout.js';

export const FRONTLINE_NORD = {
  id: 'frontline-nord', family: 'jungle', label: 'Frontlinie Nord',
  description: 'Großes Gefecht: Ackerland im Westen, Kleinstadt im Osten, Wald und Berge, ein Fluss mit drei Brücken und zwei Furten.',
  SIZE, height: frontlineNordHeight,
  BASES, TEMPLE: FAR_PAD, WEST_RUINS: FAR_PAD, RIVER, LANES, CROSS_PATHS, WAYPOINTS, SPAWNS, SPAWN_YAW, PROPS, FLAGS,
  HELI_PADS,   // helicopter starts (vehicles/heli/places.js: 'basis' pad per team)
  FEATURES: {
    temple: false, ruins: false, bridges: false, piers: false, swamp: false,
    surface: frontlineNordSurface, noVeg: (x, z) => frontlineNordNoVeg(x, z) || gravelAt(x, z) > 0.3,
    vegDetail: addFrontlineDetail,                                      // E4: flowers, hedgerows, forest edge, orchards, cloth (veg-detail.js)
    vegetation: () => import('../../world/mountain-veg.js'),
    extras: () => import('./extras.js'),
    terrainLod: { chunkHigh: 80, high: { levels: [{ f: 1, below: 55 }, { f: 2, below: 130 }, { f: 4 }] }, medium: { levels: [{ f: 1, below: 70 }, { f: 2, below: 150 }, { f: 4 }] } },   // terrain distance levels (world/terrain-lod.js)
    noDetail: true,                                                   // skip the Gebirge village / field decoration of mountain-veg
    vegTone: (x, z) => [0.78 + 0.12 * Math.sin(x * 0.03 + z * 0.02), 1.0 + 0.1 * Math.sin(z * 0.025), 0.62],   // fresh green instead of dry steppe
    treeDensity: (x, z) => forestMask(x, z) * 2.2 * (1 - mountainMask(x, z)), treeCell: 8,
    grassTint: [1.15, 1.25, 0.8], rockTint: [1.1, 1.05, 0.95],
    tod: { day: { horizon: 0xc9d6df, zenith: 0x3d7fc9, hemiSky: 0xc4dcf2, hemiGround: 0x5e6b45, fog: 0.8, light: [1.0, 0.96, 0.88], sun: 3.1 } },
  },
  WALKWAYS: [],
};
