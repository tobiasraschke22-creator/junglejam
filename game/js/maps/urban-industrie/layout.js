// Industriestadt map definition for applyMap(): ruined industrial town, 160 x 160 m, rain all day, grey and cold.
import { cityMap } from '../citykit.js';
import { DETAIL } from './detail.js';
import { ROADS, SQUARES, DIRT } from './plan.js';
import { PROPS } from './props.js';
import { WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS } from './nav.js';
import { makeHeight, LIMIT } from './terrain.js';

export const URBAN_INDUSTRIE = cityMap({
  id: 'urban-industrie',
  label: 'Industriestadt',
  description: 'Zerstörte Industriestadt im Dauerregen: Plattenbauten mit offenen Stockwerken, Fabrikhalle mit Laufstegen und Kran, Gleisanlage mit Waggons, zwei Schornsteine.',
  SIZE: 160,
  CITY: { ROADS, SQUARES, LIMIT, marks: 'dash', dirt: DIRT, dirtTint: [0.82, 0.78, 0.72], detail: DETAIL, clutter: { squares: 3, columns: [], corners: [] } },
  height: makeHeight(ROADS),
  BASES: { A: { x: 0, z: -68, radius: 12, height: 0 }, B: { x: 38, z: 65, radius: 12, height: 0 } },
  PROPS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS,
  SPAWN_YAW: { A: Math.PI, B: 0 },
  FORCE: { weather: 'rain' },
  FEATURES: { noVehicles: true, tod: { day: { hemiSky: 0x8b939a, hemiGround: 0x4f5155, horizon: 0x8d949a, zenith: 0x6f777e, greyH: 0x70777c, greyZ: 0x5a6168, greySky: 0x80878d, fog: 1.7, sun: 2.2, hemi: 1.4, light: [0.8, 0.84, 0.9], exposure: 0.95 } } },
});
