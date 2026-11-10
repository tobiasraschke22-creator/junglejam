// Berlin Spree-Ufer map definition for applyMap(): canal along z with water (the jungle water system via RIVER), one bridge.
import { cityMap, makeHeight } from '../citykit.js';
import { DETAIL } from './detail.js';
import { ROADS, SQUARES, DIRT, HALF_W, canalDepth, PROPS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS } from './plan.js';

export const BERLIN_SPREE = cityMap({
  id: 'berlin-spree',
  label: 'Berlin Spree-Ufer',
  description: 'Ein 25 m breiter Kanal, eine einzige Brücke, Boote am Kai und Geländer am Ufer.',
  CITY: { ROADS, SQUARES, dirt: DIRT, dirtTint: [1.05, 0.8, 0.78], marks: 'dash', detail: DETAIL, clutter: { squares: 2, columns: [], corners: [] } },
  height: makeHeight(ROADS, (x) => canalDepth(x)),
  RIVER: { baseX: 0, amp: 0, period: 1, halfWidth: HALF_W, bankWidth: 1.5, bedY: -4.1 },
  BASES: { A: { x: -72, z: 0, radius: 16, height: 0 }, B: { x: 72, z: 0, radius: 16, height: 0 } },
  PROPS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS,
  SPAWN_YAW: { A: -Math.PI / 2, B: Math.PI / 2 },
});
