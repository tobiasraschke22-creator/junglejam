// Berlin (today) map definition for applyMap(): two big squares, a Hinterhof ring, apartment blocks you can enter.
// Fields: id, height(x,z), BASES, LANES, CROSS_PATHS, WAYPOINTS, SPAWNS, SPAWN_YAW, PROPS, FLAGS, RIVER, TEMPLE, WEST_RUINS.
import { cityHeight, ROADS, SQUARES, UBAHN, LIMIT } from './geo.js';
import { HELI_PADS } from './helipads.js';
import { FRONTLINE } from './frontline.js';
import { BUILDINGS, STREET_PROPS, WAYPOINTS, LANES, CROSS_PATHS, FLAGS, SPAWNS } from './plan.js';

export const BERLIN = {
  id: 'berlin',
  family: 'berlin',
  label: 'Berlin heute',
  description: 'Zwei große Plätze, Hinterhof-Ring, begehbare Häuser, Fernsehturm.',
  FEATURES: { tower: true },
  CITY: { ROADS, SQUARES, UBAHN, LIMIT, marks: 'berlin', lawn: [], dirt: [], dirtTint: [1, 1, 1], snow: 0, skyline: true },
  height: cityHeight,
  BASES: { A: { x: 0, z: -96, radius: 16, height: 0 }, B: { x: 0, z: 96, radius: 16, height: 0 } },
  TEMPLE: { x: 0, z: 0, radius: 0, height: 0, rampRadius: 0 },
  WEST_RUINS: { x: -55, z: 0, radius: 0, height: 0, rampRadius: 0 },
  RIVER: { baseX: 10000, amp: 0, period: 1, halfWidth: 0, bankWidth: 0, bedY: -2.6 },
  LANES, CROSS_PATHS, WAYPOINTS, SPAWNS, FLAGS, HELI_PADS, FRONTLINE,
  SPAWN_YAW: { A: Math.PI, B: 0 },
  PROPS: [...BUILDINGS, ...STREET_PROPS],
};
