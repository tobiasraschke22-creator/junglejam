// Rigid debris, settled as static cover: a big chunk that falls asleep upright gets a box collider (bullets, walkers,
// nav grid); waking up removes it again. Used by rigid.js.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

const STATIC_MIN_MASS = 150;
const NAV_MIN_H = 0.45;   // rubble lower than the walking step height does not change the navigation grid
const _q = new THREE.Quaternion();

export { STATIC_MIN_MASS };

export function createCover(ctx, rb) {
  function removeCollider(rec) {
    const b = ctx.physics.bounds(rec.collider);
    ctx.physics.remove(rec.collider);
    if (b.maxY - b.minY > NAV_MIN_H) ctx.events.emit('navChanged', { minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ });
    rec.collider = null;
  }
  function onSleep(rec) {
    const e0 = rec.body.userData.entry;
    if (e0 && !rec.big) e0.life = Math.min(e0.life, e0.age + rb.cfg.sleepLife);
    if (!rec.big || rec.collider || rec.mass < STATIC_MIN_MASS) return;
    const b = rec.body, q = b.quaternion;
    // only settled chunks: one body axis must point (almost) straight up, the yaw comes from another axis
    _q.set(q.x, q.y, q.z, q.w);
    let upAxis = -1;
    const axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
    for (let k = 0; k < 3; k++) { axes[k].applyQuaternion(_q); if (Math.abs(axes[k].y) > 0.93) upAxis = k; }
    if (upAxis < 0) return;
    const hAx = axes[(upAxis + 1) % 3];
    const yaw = Math.atan2(-hAx.z, hAx.x);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const sh of b.shapes) {
      const i = b.shapes.indexOf(sh), off = b.shapeOffsets[i], ori = b.shapeOrientations[i], he = sh.halfExtents;
      for (let k = 0; k < 8; k++) {
        const w = new CANNON.Vec3((k & 1 ? 1 : -1) * he.x, (k & 2 ? 1 : -1) * he.y, (k & 4 ? 1 : -1) * he.z);
        ori.vmult(w, w); w.vadd(off, w); b.quaternion.vmult(w, w);
        const x = b.position.x + w.x, y = b.position.y + w.y, z = b.position.z + w.z;
        const u = x * c - z * s, v = x * s + z * c;
        if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (y1 - y0 > 3 || (u1 - u0) * (v1 - v0) > 60 || y1 - y0 < 0.25) return;
    const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    // back to world: u = x c - z s, v = x s + z c
    const cx = mu * c + mv * s, cz = -mu * s + mv * c;
    // shrink a little: the box is an OBB approximation of a tumbled pile
    rec.collider = ctx.physics.addBox(cx, (y0 + y1) / 2, cz, Math.max(0.15, (u1 - u0) / 2 * 0.92), (y1 - y0) / 2 * 0.9, Math.max(0.15, (v1 - v0) / 2 * 0.92), yaw,
      { static: true, material: rec.mat === 'sandbag' ? 'sandbag' : rec.mat, rbBody: b });
    const e = b.userData.entry;
    if (e) e.persistent = true;
    const bb = ctx.physics.bounds(rec.collider);
    if (bb.maxY - bb.minY > NAV_MIN_H) ctx.events.emit('navChanged', { minX: bb.minX, minZ: bb.minZ, maxX: bb.maxX, maxZ: bb.maxZ });
  }
  function onWake(rec) {
    if (!rec.collider) return;
    removeCollider(rec);
    const e = rec.body.userData.entry;
    if (e) { e.persistent = false; e.age = 0; e.life = 10; }
  }
  return { removeCollider, onSleep, onWake };
}
