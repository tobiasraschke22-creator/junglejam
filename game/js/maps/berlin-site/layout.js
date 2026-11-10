// Berlin Baustelle map definition for applyMap(): earth site (CITY.dirt, brown tint), heaps + pit as terrain, fenced.
import { cityMap, makeHeight } from '../citykit.js';
import { SITE, ROADS, SQUARES, groundwork, PROPS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS } from './plan.js';
import { DETAIL } from './detail.js';

export const BERLIN_SITE = cityMap({
  id: 'berlin-site',
  label: 'Berlin Baustelle',
  description: 'Eine Großbaustelle mit Kränen, Erdhaufen, Bauzäunen, Gerüsten und halbfertigen Rohbauten, die man zerschießen kann; Flaggen an den Ecken und in der Grube.',
  CITY: { ROADS, SQUARES, dirt: [SITE], dirtTint: [1.45, 1.0, 0.72], marks: 'dash', detail: DETAIL, clutter: { squares: 0, columns: [], corners: [] } },
  height: makeHeight(ROADS, groundwork),
  BASES: { A: { x: 0, z: -105, radius: 16, height: 0 }, B: { x: 0, z: 105, radius: 16, height: 0 } },
  PROPS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS,
  SPAWN_YAW: { A: Math.PI, B: 0 },
});
