// Neonviertel (urban-neon): dense Asian-style mega-city block at night in the rain, 148 x 148 m. Walkable houses (3-5 floors),
// hundreds of neon signs, street kitchens, an elevated rail over the avenue and a sunken U-Bahn hall. Family 'berlin' (city systems).
// FORCE: this map always plays at night in the rain, whatever the menu says (the saved settings are not touched).
import { cityMap } from '../citykit.js';
import { SIZE, LIMIT, ROADS, SQUARES, neonHeight } from './geo.js';
import { BUILDINGS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS } from './plan.js';
import { STREET_PROPS } from './props.js';
import { SIGN_PROPS } from './signs.js';
import { DETAIL } from './detail.js';

export const URBAN_NEON = cityMap({
  id: 'urban-neon',
  label: 'Neonviertel',
  description: 'Enge Gassen, Neonschilder, Garküchen, Hochbahn und eine U-Bahn-Station. Immer Nacht und Regen.',
  SIZE,
  FORCE: { weather: 'rain', timeOfDay: 'night' },
  FEATURES: { lowFar: 72, tod: { night: { hemiSky: 0x7a5cc0, hemiGround: 0x2a1a44, horizon: 0x3a1a4e, zenith: 0x120828, greyH: 0x2a1640, greyZ: 0x140a26, greySky: 0x5a4488, hemi: 0.95, light: [0.7, 0.55, 1.0], sun: 1.1, exposure: 1.5, fog: 1.55 } } },
  CITY: {
    ROADS, SQUARES, LIMIT, marks: 'dash', detail: DETAIL, skyline: false, extras: () => import('./extras.js'),
    dirtTint: [0.8, 0.75, 0.9], slim: true,   // slim: Niedrig skips facade window/door decor (triangle budget, tablet)
    clutter: { squares: 0, columns: [], corners: [], green: false },
  },
  height: neonHeight(ROADS),
  BASES: { A: { x: 0, z: -66, radius: 16, height: 0 }, B: { x: 0, z: 66, radius: 16, height: 0 } },
  PROPS: [...BUILDINGS, ...STREET_PROPS, ...SIGN_PROPS],
  WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS,
  SPAWN_YAW: { A: Math.PI, B: 0 },
});
