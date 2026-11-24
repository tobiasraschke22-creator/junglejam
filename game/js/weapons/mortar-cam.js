// Chase camera of the field mortar: follows the shell like a racing-game camera (behind and a little above, eased, looking along the
// flight path, light shake that grows with speed), holds on the explosion for a moment, then swings back to the player's own view.
// apply() runs at the end of the weapon update, after the first-person camera was set, and only overrides it while it is active.
import * as THREE from 'three';

const BACK = 9, UP = 3.2, HOLD = 0.8, RETURN = 0.2, FOV0 = 72;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Euler(), _t = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const ease = (t) => t * t * (3 - 2 * t);

export function createMortarCam(ctx) {
  const S = { on: false, shell: null, hold: 0, holdPt: new THREE.Vector3(), pos: new THREE.Vector3(), quat: new THREE.Quaternion(), has: false, t: 0, ret: 0,
    retPos: new THREE.Vector3(), retQuat: new THREE.Quaternion(), fov: FOV0 };

  function start(shell) { S.on = true; S.shell = shell; S.hold = 0; S.has = false; S.t = 0; S.ret = 0; S.fov = FOV0; }
  /** Leave the chase view (button released, player hurt out, shell gone): blend back to the own view. */
  function stop() {
    if (!S.on) return;
    S.on = false; S.shell = null; S.hold = 0; S.ret = S.has ? RETURN : 0;
    S.retPos.copy(S.pos); S.retQuat.copy(S.quat);
  }
  /** The followed shell exploded: hold on the point for a moment. */
  function boom(shell, point) { if (S.on && S.shell === shell) { S.shell = null; S.hold = HOLD; S.holdPt.copy(point); } }

  /** cam = ctx.camera (already set to the player's eye). restoreFov(): put the field of view back. Returns true while overriding. */
  function apply(dt, cam, restoreFov) {
    if (!S.on && S.ret <= 0) return false;
    if (S.on) {
      S.t += dt;
      const sh = S.shell;
      let speed = 0, lookAt = _t;
      if (sh && sh.active) {
        _d.copy(sh.vel); speed = _d.length(); _d.divideScalar(speed || 1);
        _p.copy(sh.pos).addScaledVector(_d, -BACK); _p.y += UP;
        lookAt.copy(sh.pos).addScaledVector(_d, 8);
      } else if (S.hold > 0) {
        S.hold -= dt; _p.copy(S.pos); lookAt.copy(S.holdPt);
        if (S.hold <= 0) { stop(); return finish(cam, dt, restoreFov); }
      } else { stop(); return finish(cam, dt, restoreFov); }
      const gy = ctx.physics.heightAt(_p.x, _p.z) + 1.3;
      if (_p.y < gy) _p.y = gy;
      if (!S.has) { S.pos.copy(cam.position); S.quat.copy(cam.quaternion); S.has = true; }
      S.pos.lerp(_p, 1 - Math.exp(-dt * (S.hold > 0 ? 3 : 8)));
      _m.lookAt(S.pos, lookAt, _up);
      _q.setFromRotationMatrix(_m);
      S.quat.slerp(_q, 1 - Math.exp(-dt * 8));
      const sf = Math.min(1, speed / 60);
      cam.position.copy(S.pos);
      cam.position.x += Math.sin(S.t * 31) * 0.05 * sf; cam.position.y += Math.sin(S.t * 27 + 1) * 0.06 * sf;
      cam.quaternion.copy(S.quat);
      _e.set(0, 0, Math.sin(S.t * 19) * 0.012 * sf + Math.sin(S.t * 7) * 0.008 * sf); _q.setFromEuler(_e); cam.quaternion.multiply(_q);
      const fov = FOV0 + sf * 20 + (S.hold > 0 ? -4 : 0);
      S.fov += (fov - S.fov) * Math.min(1, dt * 5);
      cam.fov = S.fov; cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      return true;
    }
    return finish(cam, dt, restoreFov);
  }

  /** Swing back: blend from the last chase transform to the player's own camera over RETURN seconds. */
  function finish(cam, dt, restoreFov) {
    if (S.ret <= 0) { restoreFov(); return false; }
    S.ret -= dt;
    restoreFov();
    if (S.ret > 0) {
      const e = ease(1 - S.ret / RETURN);
      cam.position.lerpVectors(S.retPos, cam.position, e);
      cam.quaternion.slerpQuaternions(S.retQuat, cam.quaternion, e);
      cam.updateMatrixWorld(true);
    }
    return true;
  }

  function reset() { S.on = false; S.shell = null; S.hold = 0; S.ret = 0; }

  return { start, stop, boom, apply, reset, get active() { return S.on; }, get busy() { return S.on || S.ret > 0; } };
}
