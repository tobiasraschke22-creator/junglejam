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
  CITY: { ROADS, SQUARES, LIMIT, marks: 'dash', dirt: DIRT, dirtTint: [0.82, 0.78, 0.72], groundTint: [0.56, 0.52, 0.46], detail: DETAIL, clutter: { squares: 3, columns: [], corners: [] } },
  height: makeHeight(ROADS),
  BASES: { A: { x: 0, z: -68, radius: 12, height: 0 }, B: { x: 38, z: 65, radius: 12, height: 0 } },
  PROPS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS,
  SPAWN_YAW: { A: Math.PI, B: 0 },
  FORCE: { weather: 'rain' },
  FEATURES: { noVehicles: true, tod: { day: { hemiSky: 0xa3a7a8, hemiGround: 0x8f8778, horizon: 0xb0a898, zenith: 0x7c858c, greyH: 0x9a9285, greyZ: 0x626a70, greySky: 0x969690, fog: 1.35, sun: 2.6, hemi: 2.0, light: [1, 0.9, 0.76], exposure: 0.92 } } },
});
