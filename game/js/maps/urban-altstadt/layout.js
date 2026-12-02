// Altstadt (urban-altstadt): dense oriental old town at midday, 148 x 148 m. Mud-brick houses with flat roofs (most of them enterable, 2-3
// storeys, roof access, plank bridges between roofs), bazaar in the middle, mosque court with fountain and minaret in the south,
// Dachplatz in the north. Family 'berlin' (city systems: ground painter, nav with storeys, destruct pools).
import { cityMap } from '../citykit.js';
import { SIZE, LIMIT, SQUARES, DIRT, ROADS, altstadtHeight } from './geo.js';
import { PROPS_ALL, FLAGS, SPAWNS, WAYPOINTS, LANES, CROSS_PATHS } from './plan.js';
import { DETAIL } from './detail.js';

export const URBAN_ALTSTADT = cityMap({
  id: 'urban-altstadt',
  label: 'Altstadt',
  description: 'Orientalische Altstadt in der Mittagshitze: enge Gassen, Basar, Moscheehof mit Brunnen und Minarett, begehbare Lehmhäuser mit Dachterrassen.',
  SIZE,
  FEATURES: {
    noVehicles: true,   // narrow lanes: no parked jeeps / tanks (they stood on the squares)
    tod: { day: { dir: [0.38, 0.86, -0.22], sunCol: 0xfff0cc, light: [1.0, 0.93, 0.78], sun: 3.7, hemiSky: 0xe0d2b4, hemiGround: 0xa89070, hemi: 1.45, horizon: 0xe8d6b0, zenith: 0x6f9fd0, greyH: 0x9a8f7e, fog: 1.45, exposure: 0.95 } },
  },
  CITY: {
    ROADS, SQUARES, LIMIT, marks: 'dash', detail: DETAIL, skyline: false, dirt: DIRT, dirtTint: [2.8, 1.95, 2.5],
    clutter: { squares: 0, columns: [], corners: [], cables: false, green: false },
  },
  height: altstadtHeight(),
  BASES: { A: { x: 0, z: -64, radius: 16, height: 0 }, B: { x: 0, z: 64, radius: 16, height: 0 } },
  PROPS: PROPS_ALL,
  WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS,
  SPAWN_YAW: { A: Math.PI, B: 0 },
});
