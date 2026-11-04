// The active map: live bindings read by terrain, world, destruct, ai, render and ui (re-exported by world/layout.js).
// They start with the jungle (default map); applyMap(def) swaps in another map BEFORE the height grid and the world
// are built (main.js). def (maps/<id>/) may contain any of the names below plus id and height(x, z) (terrain height).
import { riverXOf, pathDistIn } from './paths.js';
import { JUNGLE } from './jungle/index.js';

export let MAP_ID = JUNGLE.id;
export let MAP_HEIGHT = JUNGLE.height;
export let BASES = JUNGLE.BASES;
export let TEMPLE = JUNGLE.TEMPLE;
export let WEST_RUINS = JUNGLE.WEST_RUINS;
export let RIVER = JUNGLE.RIVER;
export let LANES = JUNGLE.LANES;
export let CROSS_PATHS = JUNGLE.CROSS_PATHS;
export let ALL_PATHS = [...Object.values(LANES), ...CROSS_PATHS];
export let WAYPOINTS = JUNGLE.WAYPOINTS;
export let SPAWNS = JUNGLE.SPAWNS;
/** Spawn yaw so a team faces the map centre (yaw 0 looks toward -z). */
export let SPAWN_YAW = JUNGLE.SPAWN_YAW;
/** Destructible props built by js/destruct. */
export let PROPS = JUNGLE.PROPS;
/** Conquest flags [{id, name, x, z}]. */
export let FLAGS = JUNGLE.FLAGS;

export function riverX(z) { return riverXOf(RIVER, z); }
export function riverDist(x, z) { return Math.abs(x - riverX(z)); }
/** Distance from (x,z) to the nearest lane/path of the active map. */
export function pathDist(x, z) { return pathDistIn(ALL_PATHS, x, z); }

export function applyMap(def) {
  if (!def) return;
  MAP_ID = def.id || MAP_ID;
  if (def.height) MAP_HEIGHT = def.height;
  if (def.BASES) BASES = def.BASES;
  if (def.TEMPLE) TEMPLE = def.TEMPLE;
  if (def.WEST_RUINS) WEST_RUINS = def.WEST_RUINS;
  if (def.RIVER) RIVER = def.RIVER;
  if (def.LANES) LANES = def.LANES;
  if (def.CROSS_PATHS) CROSS_PATHS = def.CROSS_PATHS;
  if (def.LANES || def.CROSS_PATHS) ALL_PATHS = [...Object.values(LANES), ...CROSS_PATHS];
  if (def.WAYPOINTS) WAYPOINTS = def.WAYPOINTS;
  if (def.SPAWNS) SPAWNS = def.SPAWNS;
  if (def.SPAWN_YAW) SPAWN_YAW = def.SPAWN_YAW;
  if (def.PROPS) PROPS = def.PROPS;
  if (def.FLAGS) FLAGS = def.FLAGS;
}
