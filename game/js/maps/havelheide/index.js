// Karte „Havelheide“ (Bauplan 19 E5): 3 x 3 km, Brandenburg-Stil, aber hügeliger (Berge bis ~160 m, Täler, Fluss + Seenkette, Kanal mit Schleuse,
// Tagebau-Restloch, Endmoränen-Schlucht, zwei Flugfelder). Modus Frontlinie (Großschlacht), 7 Stützpunkte in 3 Sektoren. Konzept: CONCEPT.md.
// Aufruf: ?map=havelheide&m=frontlinie. Gelände/Streaming wie die Testkarte bigtest (Höhenraster 2 m, Makro-Netz + Kacheln, Fernsicht).
import { havelHeight, havelNoVeg, AIRFIELDS } from './terrain.js';
import { havelSurface } from './surface.js';
import { GROUND_TINT } from './ground-tint.js';
import { SIZE, RIVER, BASES, FLAGS } from './plan.js';
import { LANES, CROSS_PATHS } from './roads.js';
import { PROPS, WAYPOINTS, SPAWNS, SPAWN_YAW } from './layout.js';
import { FRONTLINE } from './frontline.js';
import { FAR_PAD } from '../variant.js';

export const HAVELHEIDE = {
  id: 'havelheide', family: 'jungle', label: 'Havelheide',
  description: 'Großschlacht 3 × 3 km im Brandenburg-Stil: Kiefernheide, Berge und Täler, Havel mit Seenkette, Kanal, Tagebau, Endmoränen-Schlucht und zwei Flugfelder.',
  SIZE, GRID_STEP: 2, height: havelHeight,
  BASES, TEMPLE: FAR_PAD, WEST_RUINS: FAR_PAD, RIVER, LANES, CROSS_PATHS, WAYPOINTS, SPAWNS, SPAWN_YAW, PROPS, FLAGS, AIRFIELDS, FRONTLINE,
  FEATURES: {
    temple: false, ruins: false, bridges: false, piers: false, swamp: false,
    navTiles: true, terrainStep: 4,
    farView: { chunk: 250, verts: 65, skirt: 10, coarse: 4, nearR: [360, 520, 620, 740], fullR: [150, 210, 250, 300], farStep: [25, 12.5, 12.5, 12.5], tiles: [1, 3, 3, 3], far: 4700, fogDist: 3600 },
    surface: havelSurface, noVeg: havelNoVeg, groundTint: GROUND_TINT,
    vegetation: () => import('./veg.js'),
    extras: () => import('./extras.js'),
    grassTint: [1.7, 0.95, 0.8], grassCards: true, rockTint: [1.18, 1.09, 1],
  },
  WALKWAYS: [],
};
