// Testkarte „bigtest“ (Bauplan 19 E3): 3 x 3 km, Höhenraster 2 m, Navigation zweistufig (Makro-Netz ai/nav-macro.js + Kacheln
// ai/nav-tiles.js). Nur per URL: ?test=1&bigtest=1&map=bigtest&m=frontlinie&t=80. Berge/Täler, Fluss mit Furten, 2 Dörfer, 5 Flaggen.
import { bigtestHeight, bigtestNoVeg } from './terrain.js';
import { SIZE, RIVER, BASES, FLAGS, LANES, CROSS_PATHS } from './plan.js';
import { PROPS, WAYPOINTS, SPAWNS, SPAWN_YAW } from './layout.js';
import { FAR_PAD } from '../variant.js';

export const BIGTEST = {
  id: 'bigtest', family: 'jungle', label: 'Testkarte 3 km',
  description: 'Messkarte für die Großschlacht: 3 × 3 km, Berge, Täler, Fluss mit Furten, zwei Dörfer.',
  SIZE, GRID_STEP: 2, height: bigtestHeight,
  BASES, TEMPLE: FAR_PAD, WEST_RUINS: FAR_PAD, RIVER, LANES, CROSS_PATHS, WAYPOINTS, SPAWNS, SPAWN_YAW, PROPS, FLAGS,
  FEATURES: {
    temple: false, ruins: false, bridges: false, piers: false, swamp: false,
    navTiles: true,                                   // ai/nav-tiles.js: macro net + fine 2 m tiles instead of one full grid
    terrainStep: 4,                                   // 4 m terrain mesh (streaming + far mesh: Bauplan 19 E4)
    noVeg: bigtestNoVeg,
    vegetation: () => import('./veg.js'),
    grassTint: [1.1, 1.2, 0.8],
  },
  WALKWAYS: [],
};
