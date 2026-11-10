// Berlin Hinterhof map definition for applyMap(): courtyard maze of Altbau wings, passage, middle yard.
import { cityMap, makeHeight } from '../citykit.js';
import { DETAIL } from './detail.js';
import { ROADS, SQUARES, PROPS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS } from './plan.js';

export const BERLIN_HOF = cityMap({
  id: 'berlin-hof',
  label: 'Berlin Hinterhof',
  description: 'Zwei Innenhöfe mit Wäscheleinen, Mülltonnen und Fahrrädern, verbunden durch eine Passage; Flaggen in beiden Höfen und im Mittelhof.',
  CITY: { ROADS, SQUARES, marks: 'dash', detail: DETAIL, clutter: { squares: 3, columns: [], corners: [] } },
  height: makeHeight(ROADS),
  BASES: { A: { x: 0, z: -82, radius: 16, height: 0 }, B: { x: 0, z: 82, radius: 16, height: 0 } },
  PROPS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS,
  SPAWN_YAW: { A: Math.PI, B: 0 },
});
