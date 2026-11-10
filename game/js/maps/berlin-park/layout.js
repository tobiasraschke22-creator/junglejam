// Berlin Park map definition for applyMap(): lawn park (CITY.lawn = tinted earth channel) inside a ring road.
import { cityMap, makeHeight } from '../citykit.js';
import { LAWN, ROADS, SQUARES, hills, PROPS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS } from './plan.js';
import { DETAIL } from './detail.js';

export const BERLIN_PARK = cityMap({
  id: 'berlin-park',
  label: 'Berlin Park',
  description: 'Ein kleiner Park mit Bänken, Spielplatz, Hecken am Rand, zwei Wegen und einem Musikpavillon; Flaggen an den Eingängen und in der Mitte.',
  CITY: { ROADS, SQUARES, lawn: LAWN, dirtTint: [0.78, 1.35, 0.55], marks: 'dash', detail: DETAIL, clutter: { squares: 0, tufts: 420, columns: [], corners: [] } },
  height: makeHeight(ROADS, hills),
  BASES: { A: { x: 0, z: -104, radius: 16, height: 0 }, B: { x: 0, z: 104, radius: 16, height: 0 } },
  PROPS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS,
  SPAWN_YAW: { A: Math.PI, B: 0 },
});
