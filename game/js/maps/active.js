// The active map: live bindings read by terrain, world, destruct, ai, render and ui (re-exported by world/layout.js).
// They start with the jungle (default map); applyMap(def) swaps in another map BEFORE the height grid and the world
// are built (main.js). def (maps/<id>/) may contain any of the names below plus id and height(x, z) (terrain height).
import { MAP } from '../config.js';
import { riverXOf, pathDistIn } from './paths.js';
import { JUNGLE } from './jungle/index.js';

/** Map FAMILY used by system checks ('jungle' | 'berlin'): all Berlin variants (maps/berlin-*) report 'berlin'. */
export let MAP_ID = JUNGLE.id;
/** The chosen map itself (e.g. 'berlin-park'). */
export let MAP_VARIANT = JUNGLE.id;
/** City plan of the active Berlin-family map ({ ROADS, SQUARES, UBAHN, LIMIT, ... }, see maps/citykit.js); null on the jungle. */
export let CITY = null;
/** Map features: { tower: true } = Fernsehturm event (levolution); jungle variants: { temple, water, bridges, piers, swamp (false = off), surface(x,z,h), noVeg(x,z), extras: () => import(...) }. */
export let FEATURES = {};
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
/** Extra boardwalks [{pts: [[x,z],...], width, lift, rails}] built by world/boardwalks.js (swamp walkways). */
export let WALKWAYS = JUNGLE.WALKWAYS || [];
/** Helicopter pads [{team, id, x, z, yaw}] of the active map (maps/<id>/); empty = no helicopter outside the Frontlinie mode. */
export let HELI_PADS = JUNGLE.HELI_PADS || [];
/** Runways [{team, id, x, z, yaw, len, width, height}] of the active map (maps/airfield.js); each gets one jet (vehicles/jet/places.js). */
export let AIRFIELDS = [];

/** Frontlinie data of the active map ({ posts: [{id, name, x, z, outpost?: {x, z, rot}}] }, maps/<id>/frontline.js); null = use the conquest flags. */
export let FRONTLINE_DATA = null;

/** Dam / reservoir / valley data of the Gebirge map (maps/gebirge/dam.js), null on every other map. */
export let DAM = null;
export let RESERVOIR = null;
export let VALLEY = null;

export function riverX(z) { return riverXOf(RIVER, z); }
export function riverDist(x, z) { return Math.abs(x - riverX(z)); }
/** Distance from (x,z) to the nearest lane/path of the active map. */
export function pathDist(x, z) { return pathDistIn(ALL_PATHS, x, z); }

export function applyMap(def) {
  if (!def) return;
  MAP.size = def.SIZE || 240;            // playable-area edge length (m); only the Gebirge is bigger than the 240 m default
  MAP_VARIANT = def.id || MAP_VARIANT;
  MAP_ID = def.family || def.id || MAP_ID;
  MAP.gridStep = def.GRID_STEP || 1;     // height grid spacing (m): 1 everywhere, 2 on 3-km maps (world/terrain-height.js, Bauplan 19 E3)
  CITY = def.CITY || null;
  FEATURES = def.FEATURES || {};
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
  WALKWAYS = def.WALKWAYS || [];
  HELI_PADS = def.HELI_PADS || [];
  AIRFIELDS = def.AIRFIELDS || [];
  FRONTLINE_DATA = def.FRONTLINE || null;
  DAM = def.DAM || null; RESERVOIR = def.RESERVOIR || null; VALLEY = def.VALLEY || null;
}
