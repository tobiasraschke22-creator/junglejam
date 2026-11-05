// Visual-only car wobble: a damped spring rocks the whole car body around its centre after a bullet hit.
// Rewrites the instance matrices of the living parts for ~1 s (no meshes, no draw calls, no physics change).
import * as THREE from 'three';

const _c = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion();
const _ax = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

/** Returns kick(dir, strength). obj.wobble = { a: angle, v: velocity } is exposed (tests and debugging). */
export function makeWobble(S, obj, all, hs) {
  const w = obj.wobble = { a: 0, v: 0, running: false, ax: new THREE.Vector3(1, 0, 0) };
  const apply = (angle) => {
    _r.setFromAxisAngle(w.ax, angle);
    _c.copy(obj.toWorld(0, 0.05, 0));
    for (const q of all) {
      if (!q.alive || q.idx < 0 || hs.state === 3) continue;
      _p.copy(q.pos).sub(_c).applyQuaternion(_r).add(_c);
      _q.copy(_r).multiply(q.quat);
      S.pools[q.poolName].set(q.idx, _p, _q, q.hide ? q.size.clone().multiplyScalar(0.001) : q.size);
    }
  };
  return function kick(dir, strength = 1) {
    if (hs.state === 3) return;
    const d = dir || { x: 0, z: 1 };
    _ax.set(d.x, 0, d.z).cross(_up);                         // roll away from the bullet direction (axis perpendicular to it)
    if (_ax.lengthSq() < 1e-6) return;
    if (!w.running) w.ax.copy(_ax.normalize());
    w.v += 0.55 * strength;                                  // angular impulse (rad/s)
    if (w.running) return;
    w.running = true;
    S.anims.push((dt) => {
      dt = Math.min(dt, 0.05);
      w.v += (-w.a * 140 - w.v * 9) * dt;                    // stiff suspension, well damped
      w.a += w.v * dt;
      if (Math.abs(w.a) < 0.0008 && Math.abs(w.v) < 0.01 || hs.state === 3) { w.a = 0; w.v = 0; w.running = false; apply(0); return true; }
      apply(Math.max(-0.05, Math.min(0.05, w.a)));
      return false;
    });
  };
}
