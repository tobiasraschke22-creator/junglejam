// Bot driving: what a vehicle may drive over (Ausbaustufe 8, E4). Pure queries, no state besides a reusable obstacle list.
//  - slope: refuse ground steeper than the vehicle can climb (surface normal y below `minNy`)
//  - water: refuse water deeper than 1 m (river bed below MAP.waterLevel, dam flood depth via ctx.physics.flood)
//  - map edge margin and solid colliders (trees, walls, crates, other vehicles; a tank may crush light wooden props)
import * as THREE from 'three';
import { MAP } from '../../config.js';

export const MAX_WATER = 1.0;            // m
/** Per vehicle kind: climbable surface (min normal y), half width (m), look-ahead (m), crushable prop materials. */
export const SPEC = {
  jeep: { minNy: 0.84, halfW: 1.25, look: 17, crush: null },
  tank: { minNy: 0.80, halfW: 2.3, look: 20, crush: new Set(['wood', 'bamboo', 'thatch', 'leaf']) },
};

const _n = new THREE.Vector3();

/** Depth (m) of water above the ground at (x,z): river / lake below the water level plus dam flood. */
export function waterDepth(ctx, x, z) {
  const ph = ctx.physics, h = ph.heightAt(x, z);
  let d = Math.max(0, MAP.waterLevel - h);
  const fl = ph.flood;
  if (fl && fl.active) d = Math.max(d, fl.depthAt(x, z));
  return d;
}

/** Can this vehicle kind stand at (x,z)? (terrain only: slope, water depth, map edge) */
export function groundOk(ctx, spec, x, z) {
  const lim = MAP.size / 2 - 7;
  if (x < -lim || x > lim || z < -lim || z > lim) return false;
  if (waterDepth(ctx, x, z) > MAX_WATER) return false;
  ctx.physics.normalAt(x, z, _n);
  return _n.y >= spec.minNy;
}

/**
 * Solid obstacles around the vehicle as AABBs [minX, maxX, minZ, maxZ] (flat array, 4 per obstacle).
 * Only things that reach above the ground by more than 0.45 m count; the own hull is skipped.
 */
export function gatherObstacles(ctx, spec, self, cx, cz, r, out) {
  const ph = ctx.physics;
  out.length = 0;
  const list = ph.query(cx - r, cz - r, cx + r, cz + r, gatherObstacles._q || (gatherObstacles._q = []));
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (!c.active) continue;
    const d = c.data;
    if (d) {
      if (d.vehicle === self) continue;
      if (spec.crush && d.destructible && spec.crush.has(d.material)) continue;
    }
    const b = ph.bounds(c);
    if (b.maxY < ph.heightAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2) + 0.45) continue;
    if (b.minY > ph.heightAt(cx, cz) + 3.2) continue;                 // bridge decks / roofs high above the ground
    out.push(b.minX, b.maxX, b.minZ, b.maxZ);
  }
  return out;
}

function blockedBy(obs, x, z, m) {
  for (let i = 0; i < obs.length; i += 4) if (x > obs[i] - m && x < obs[i + 1] + m && z > obs[i + 2] - m && z < obs[i + 3] + m) return true;
  return false;
}

/**
 * Free distance (m, 0..len) along heading `h` from (x,z): first sample whose centre or side points leave the
 * driveable ground or touch an obstacle ends the corridor.
 */
export function freeLength(ctx, spec, obs, x, z, h, len) {
  const fx = -Math.sin(h), fz = -Math.cos(h), rx = -fz, rz = fx, w = spec.halfW * 0.8;
  for (let s = 2.5; s <= len + 0.01; s += 2.5) {
    const px = x + fx * s, pz = z + fz * s;
    if (!groundOk(ctx, spec, px, pz) || !groundOk(ctx, spec, px + rx * w, pz + rz * w) || !groundOk(ctx, spec, px - rx * w, pz - rz * w)) return s - 2.5;
    if (blockedBy(obs, px, pz, spec.halfW)) return s - 2.5;
  }
  return len;
}
