// Helicopter autopilot helpers for bot pilots (Ausbaustufe 12, E3): world-frame velocity -> v.input, altitude hold with
// look-ahead over terrain / roofs, obstacle ray, orbiting a point, controlled descent. Everything writes v.input only.
import * as THREE from 'three';
import { FLIGHT, GROUND } from './consts.js';

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _o = new THREE.Vector3(), _d = new THREE.Vector3();
const notOwn = (v) => (c) => !(c.data && c.data.vehicle === v);

/** Ask for a world-frame velocity (m/s); converted to throttle (nose) / steer (right) of the current heading. */
export function steerWorld(v, wx, wz) {
  const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), F = FLIGHT, i = v.input;
  const f = -sy * wx - cy * wz, r = cy * wx - sy * wz;
  i.throttle = clamp(f > 0 ? f / F.vmax : f / F.vback, -1, 1);
  i.steer = clamp(r / F.vstrafe, -1, 1);
}

/** Highest solid surface (terrain, roofs, trunks) at the helicopter and 2 points ahead along (hx, hz). */
export function surfaceAhead(ctx, v, hx, hz, dist) {
  const P = ctx.physics, b = v.body.position;
  let best = -1e9;
  _d.set(0, -1, 0);
  for (let k = 0; k < 3; k++) {
    const x = b.x + hx * dist * k / 2, z = b.z + hz * dist * k / 2;
    let y = P.heightAt(x, z);
    const hit = P.raycast(_o.set(x, b.y + 4, z), _d, 140, { terrain: false, actors: false, filter: notOwn(v) });
    if (hit && hit.point.y > y) y = hit.point.y;
    if (y > best) best = y;
  }
  return best;
}

/** Is something solid (wall, tower, tree) straight ahead within len metres at flying height? */
export function blockedAhead(ctx, v, hx, hz, len) {
  const b = v.body.position;
  _o.set(b.x, b.y + 0.5, b.z); _d.set(hx, 0, hz).normalize();
  return !!ctx.physics.raycast(_o, _d, len, { terrain: false, actors: false, filter: notOwn(v) });
}

/** Bang-bang climb command toward an absolute height (flight.js only reads the sign of `climb`). */
export function holdHeight(v, wantY, ctx) {
  const top = ctx.physics.maxTerrain + FLIGHT.ceiling - 6;
  const err = Math.min(wantY, top) - v.body.position.y;
  v.input.climb = err > 3 ? 1 : err < -3 ? -1 : 0;
}

/** Sink at a rate that gets gentler near the ground (hard touchdowns hurt); true once the skids touch. */
export function descend(v) {
  const rate = Math.min(7, 1.2 + (v.agl - GROUND) * 0.35);
  v.input.climb = v.body.velocity.y > -rate ? -1 : 0;
  return v.grounded;
}

/** Circle (cx, cz) at radius R with tangential speed `sp`; dir +1 / -1. Writes the velocity request. */
export function orbitVelocity(v, cx, cz, R, sp, dir) {
  const p = v.body.position, dx = cx - p.x, dz = cz - p.z, dist = Math.max(0.5, Math.hypot(dx, dz));
  const ux = dx / dist, uz = dz / dist, rad = clamp((dist - R) * 0.5, -10, 10);
  steerWorld(v, uz * dir * sp + ux * rad, -ux * dir * sp + uz * rad);
  return dist;
}

/** Fly toward (gx, gz) at up to `sp` m/s (slowing for the last 40 m), direction turned by `rot` rad; the nose follows
 *  the movement. Returns the distance to the goal. */
export function flyTo(v, gx, gz, sp, rot = 0) {
  const p = v.body.position, dx = gx - p.x, dz = gz - p.z, dist = Math.hypot(dx, dz);
  const s = Math.min(sp, 4 + dist * 0.6), a = Math.atan2(dx, dz) + rot;
  const wx = Math.sin(a) * s, wz = Math.cos(a) * s;
  steerWorld(v, wx, wz);
  if (dist > 12) v.input.yawCmd = Math.atan2(-wx, -wz);
  return dist;
}

/** Test / round end: put the machine on the ground right where it is (crew can step out). */
export function groundNow(v) {
  const b = v.body;
  b.position.y = v.groundUnder(b.position.x, b.position.z, v.yaw) + GROUND;
  b.velocity.set(0, 0, 0); v.grounded = true; v.agl = GROUND; v.speed = 0;
  v.input.throttle = 0; v.input.steer = 0; v.input.climb = 0;
}
