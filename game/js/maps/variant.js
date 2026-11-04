// Kit for the jungle map variants (maps/<id>/): defaults taken from the jungle layout, helpers for spawns / mirrored props,
// and defineVariant() which builds the applyMap() definition with the parameterised jungle terrain (maps/jungle/terrain.js).
// A variant lists only what differs from the jungle: BASES, LANES, PROPS, FLAGS, ... plus terrain options and FEATURES.
import { JUNGLE_LAYOUT as J } from './jungle/layout.js';
import { makeJungleHeight } from './jungle/terrain.js';

/** A temple / ruins slot that is far outside the map (disabled: no plateau, no keep-out, no rock paving). */
export const FAR_PAD = { x: 10000, z: 10000, radius: 0, height: 0, rampRadius: 0 };
/** A river slot that is far outside the map (no river carve, no water strip when FEATURES.water = false). */
export const NO_RIVER = { baseX: 10000, amp: 0, period: 22, halfWidth: 0, bankWidth: 0, bedY: -2.6 };

/** n points on a ring (spawn points). */
export function ring(cx, cz, r, n, startAngle = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = startAngle + (i / n) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
  }
  return pts;
}

/** Spawn lists for both teams: 5 + 7 points around each base centre. */
export function spawnsFor(A, B) {
  return {
    A: [...ring(A.x, A.z - 2, 5, 5, 0.3), ...ring(A.x, A.z - 2, 10, 7, 0.1)],
    B: [...ring(B.x, B.z + 2, 5, 5, 0.3), ...ring(B.x, B.z + 2, 10, 7, 0.1)],
  };
}

/** Mirror a props list at z = 0 (team B half). */
export function mirrorZ(list) {
  return list.map((p) => ({ ...p, z: -p.z, rot: Math.PI - (p.rot || 0) }));
}

/** Polyline mirrored at z = 0. */
export const mirrorLine = (pts) => pts.map(([x, z]) => [x, -z]).reverse();

/**
 * spec: { id, label, description, layout: {BASES, LANES, CROSS_PATHS, WAYPOINTS, SPAWNS, PROPS, FLAGS, RIVER, TEMPLE, WEST_RUINS, SPAWN_YAW},
 *         terrain: options of makeJungleHeight, features: FEATURES of the world (see maps/active.js), walkways: WALKWAYS }
 */
export function defineVariant(spec) {
  const L = {
    BASES: J.BASES, TEMPLE: FAR_PAD, WEST_RUINS: FAR_PAD, RIVER: NO_RIVER,
    LANES: J.LANES, CROSS_PATHS: J.CROSS_PATHS, WAYPOINTS: J.WAYPOINTS, SPAWNS: J.SPAWNS, SPAWN_YAW: J.SPAWN_YAW,
    PROPS: [], FLAGS: [], ...spec.layout,
  };
  return {
    id: spec.id, family: 'jungle', label: spec.label, description: spec.description,
    ...L,
    height: makeJungleHeight(L, spec.terrain || {}),
    FEATURES: spec.features || {},
    WALKWAYS: spec.walkways || [],
  };
}
