// Rigid debris fragments living in the shared instance pools: gravity, terrain bounce, friction,
// settling flat, sleeping, fading out. Global cap with FIFO recycling.
import * as THREE from 'three';

const MAX = 250;
const GRAVITY = 18;
const UP = new THREE.Vector3(0, 1, 0);
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const AX = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

export function createDebris(ctx, pools) {
  const list = [];
  const height = (x, z) => ctx.physics.heightAt(x, z);

  function kill(b) { pools[b.pool].release(b.idx); b.idx = -1; }
  function push(b) {
    if (list.length >= MAX) kill(list.shift());
    list.push(b);
  }

  function extY(b) {
    _m4.makeRotationFromQuaternion(b.quat);
    const e = _m4.elements;
    return (Math.abs(e[1]) * b.size.x + Math.abs(e[5]) * b.size.y + Math.abs(e[9]) * b.size.z) * 0.5;
  }

  function write(b, k = 1) {
    _s.copy(b.size).multiplyScalar(k);
    _p.copy(b.pos);
    if (k < 1) _p.y -= (1 - k) * 0.12;
    pools[b.pool].set(b.idx, _p, b.quat, _s);
  }

  return {
    get count() { return list.length; },

    /** A destroyed part continues as debris in its own instance slot. */
    launch(part, vel, ang, life = 7 + Math.random() * 2) {
      if (part.idx < 0) return;
      push({
        pool: part.poolName, idx: part.idx, pos: part.pos.clone(), quat: part.quat.clone(), size: part.size.clone(),
        vel, ang, age: 0, life, asleep: false, grounded: 0, still: false,
      });
      part.idx = -1;
    },

    /** Extra fragment (splinter, chunk) from a free slot of the same pool. */
    spawn(poolName, pos, quat, size, vel, ang, tint, life = 5 + Math.random() * 3) {
      const pool = pools[poolName];
      const idx = pool.alloc();
      if (idx < 0) return null;
      if (tint) pool.setColor(idx, tint, 0.9);
      const b = { pool: poolName, idx, pos: pos.clone(), quat: quat.clone(), size: size.clone(), vel, ang, age: 0, life, asleep: false, grounded: 0 };
      push(b);
      write(b);
      return b;
    },

    /** Take over a part that is already placed (fallen tree trunk): no physics, long life. */
    adopt(part, life = 40) {
      if (part.idx < 0) return;
      push({
        pool: part.poolName, idx: part.idx, pos: part.pos.clone(), quat: part.quat.clone(), size: part.size.clone(),
        vel: new THREE.Vector3(), ang: new THREE.Vector3(), age: 0, life, asleep: true, grounded: 1,
      });
      part.idx = -1;
    },

    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        b.age += dt;
        const remain = b.life - b.age;
        if (remain <= 0) { kill(b); list.splice(i, 1); continue; }
        let dirty = false;
        if (!b.asleep) {
          b.vel.y -= GRAVITY * dt;
          b.pos.addScaledVector(b.vel, dt);
          const w = b.ang.length();
          if (w > 1e-3) {
            _v.copy(b.ang).multiplyScalar(1 / w);
            _q.setFromAxisAngle(_v, w * dt);
            b.quat.premultiply(_q).normalize();
          }
          const ey = extY(b);
          const g = height(b.pos.x, b.pos.z);
          if (b.pos.y - ey <= g) {
            b.pos.y = g + ey;
            if (b.vel.y < -2) b.vel.y = -b.vel.y * 0.28; else b.vel.y = 0;
            const fr = Math.max(0, 1 - 7 * dt);
            b.vel.x *= fr; b.vel.z *= fr;
            b.ang.multiplyScalar(Math.max(0, 1 - 6 * dt));
            // settle: lie on the face with the smallest dimension
            const sz = b.size;
            const ax = sz.x <= sz.y && sz.x <= sz.z ? 0 : sz.y <= sz.z ? 1 : 2;
            _v.copy(AX[ax]).applyQuaternion(b.quat);
            if (_v.y < 0) _v.negate();
            _q2.setFromUnitVectors(_v, UP).multiply(b.quat);
            b.quat.slerp(_q2, Math.min(1, dt * 7));
            b.grounded += dt;
            if (b.grounded > 0.7 && b.vel.lengthSq() < 0.4) b.asleep = true;
          } else b.grounded = 0;
          dirty = true;
        }
        if (remain < 1.2) { write(b, Math.max(0.001, remain / 1.2)); }
        else if (dirty) write(b);
      }
    },
  };
}
