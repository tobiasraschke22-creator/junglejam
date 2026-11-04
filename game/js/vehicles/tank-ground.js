// Tank ground safety net: keeps the hull from sinking into the terrain and frees it when it is buried anyway.
//  - every physics step: all bottom hull corners are tested against the terrain height (not only the centre);
//    deeper than MAX_PEN -> lifted back at once, and the downward speed is limited while it digs in;
//  - 'terrainChanged' (craters, rims, tunnel carving) under the hull: lifted to the new surface immediately;
//  - buried (hull centre below the surface, nothing carrying it) for > 1 s  -> put on the surface ("Panzer befreit");
//  - driven against a crater wall (stuck in a pit for > 4 s) -> short hop out ("Panzer befreit").
import * as THREE from 'three';

/** [halfX, halfY, halfZ, offsetY] of the two rigid hull blocks (shared with tank.js). */
export const HULL_BOXES = [[1.7, 0.3, 2.5, -0.05], [1.7, 0.3, 3.5, 0.4]];
export const MAX_PEN = 0.3;
const SOFT_PEN = 0.1, MAX_DIG_SPEED = 1.5;
const BURY_TIME = 1, PIT_TIME = 4, PIT_DEPTH = 1.0;

const BOTTOM = [];
for (const [hx, hy, hz, oy] of HULL_BOXES) for (const sx of [-1, 1]) for (const sz of [-1, 1]) BOTTOM.push(new THREE.Vector3(sx * hx, oy - hy, sz * hz));
const RING = [];
for (let i = 0; i < 8; i++) RING.push([Math.cos(i * Math.PI / 4) * 7, Math.sin(i * Math.PI / 4) * 7]);

const _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _o = new THREE.Vector3(), _dn = new THREE.Vector3(0, -1, 0);
const noVeh = (c) => !(c.data && (c.data.vehicle || c.data.rbBody));

/** Deepest terrain penetration (m, > 0 = inside the ground) of the hull's bottom corners at the current pose. */
export function hullPenetration(t) {
  const b = t.body, q = b.quaternion, P = t.ctx.physics;
  _q.set(q.x, q.y, q.z, q.w);
  let worst = -1e9;
  for (let i = 0; i < BOTTOM.length; i++) {
    _p.copy(BOTTOM[i]).applyQuaternion(_q);
    const pen = P.heightAt(b.position.x + _p.x, b.position.z + _p.z) - (b.position.y + _p.y);
    if (pen > worst) worst = pen;
  }
  return worst;
}

/** Highest terrain under the hull footprint: a start height that is never inside the ground. */
export function footprintTop(ctx, x, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let top = -1e9;
  for (const dx of [-1.7, 0, 1.7]) for (const dz of [-3.5, 0, 3.5]) top = Math.max(top, ctx.physics.heightAt(x + dx * c + dz * s, z - dx * s + dz * c));
  return top;
}

function note(t, what) {
  const pm = t.ctx.perfmon;
  if (pm && pm.note) pm.note('Panzer befreit', what);
}

function lift(t, by) {
  const b = t.body;
  b.position.y += by;
  if (b.velocity.y < 0) b.velocity.y = 0;
  b.aabbNeedsUpdate = true;
}

/** Called from the chassis pre-step (dt = fixed physics step). */
export function groundGuard(t, dt) {
  const b = t.body, P = t.ctx.physics;
  const pen = hullPenetration(t);
  t.pen = pen;
  if (pen > MAX_PEN) { lift(t, pen - MAX_PEN * 0.5); if (pen > 0.6) note(t, 'tief im Boden'); }   // hard limit: never more than ~0.15 m inside
  else if (pen > SOFT_PEN && b.velocity.y < -MAX_DIG_SPEED) b.velocity.y = -MAX_DIG_SPEED;
  else if (b.velocity.y < -MAX_DIG_SPEED) {                        // landing: never move deeper than MAX_PEN in one step
    const room = (MAX_PEN * 0.8 - pen) / dt;
    if (-b.velocity.y > room) b.velocity.y = -Math.max(MAX_DIG_SPEED, room);
  }

  const gy = P.heightAt(b.position.x, b.position.z);
  // buried: centre of the hull below the surface and no prop / bridge / ruin carrying it
  let buried = false;
  if (b.position.y < gy + 0.05) {
    _o.set(b.position.x, b.position.y + 0.3, b.position.z);
    const hit = P.raycast(_o, _dn, 1.6, { terrain: false, actors: false, filter: noVeh });
    buried = !hit;
  }
  if (buried) {
    t.buriedT = (t.buriedT || 0) + dt;
    if (t.buriedT > BURY_TIME) { free(t, 'vergraben'); t.buriedT = 0; }
  } else t.buriedT = 0;

  // stuck in a pit: driven for seconds without moving while the hull sits well below its surroundings
  const driven = !!t.driver && Math.abs(t.input.throttle) > 0.3;
  if (driven && t.speed < 0.3) {
    t.pitT = (t.pitT || 0) + dt;
    if (t.pitT > PIT_TIME) {
      let sum = 0;
      for (const r of RING) sum += P.heightAt(b.position.x + r[0], b.position.z + r[1]);
      if (sum / RING.length - gy > PIT_DEPTH) hop(t);
      t.pitT = 0;
    }
  } else t.pitT = 0;
}

/** Put a buried tank on the surface (lowest corner just above the ground). */
export function free(t, why) {
  const pen = hullPenetration(t);
  lift(t, Math.max(0, pen) + 0.25);
  t.body.angularVelocity.set(0, 0, 0);
  note(t, why);
}

/** Kick the hull out of a crater: up and a few m/s in driving direction. */
function hop(t) {
  const b = t.body, f = t._fw, dir = t.input.throttle >= 0 ? 1 : -1;
  b.velocity.x = f.x * 5 * dir; b.velocity.z = f.z * 5 * dir; b.velocity.y = 4.5;
  b.wakeUp();
  note(t, 'Krater');
}

/** 'terrainChanged' payload: lift the tank at once if its footprint is now inside the new surface. */
export function onTerrainChanged(t, ev) {
  if (!t.body || t.wreck) return;
  const p = t.body.position, m = 4.5;
  const minX = ev.minX ?? ev.x - ev.radius, maxX = ev.maxX ?? ev.x + ev.radius, minZ = ev.minZ ?? ev.z - ev.radius, maxZ = ev.maxZ ?? ev.z + ev.radius;
  if (p.x + m < minX || p.x - m > maxX || p.z + m < minZ || p.z - m > maxZ) return;
  const pen = hullPenetration(t);
  if (pen > 0.02) lift(t, pen + 0.02);
  t.body.wakeUp();
}
