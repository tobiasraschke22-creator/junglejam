// Zielhilfe nur für den Gamepad: Umsehen wird langsamer, solange ein sichtbarer Gegner nah am Fadenkreuz ist. Sie zielt nicht selbst.
import * as THREE from 'three';

const EVERY = 0.08, RANGE = 140, SLOW = 0.5;
const _f = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3();

export function createPadAim(ctx) {
  let t = 0, near = false, k = 1;
  function look() {
    const cam = ctx.camera, me = ctx.player;
    _f.set(0, 0, -1).applyQuaternion(cam.quaternion);
    for (const b of ctx.ai?.bots || []) {
      if (!b.alive || b.team === me.team || b.vehicle) continue;
      _p.set(b.position.x, b.position.y + b.height * 0.65, b.position.z);
      const d = _d.copy(_p).sub(cam.position).length();
      if (d > RANGE || d < 1) continue;
      if (_d.dot(_f) / d < Math.cos(Math.min(0.35, 0.9 / d + 0.02))) continue;
      if (ctx.physics.lineOfSight(cam.position, _p)) return true;
    }
    return false;
  }
  return {
    /** Faktor auf die Drehgeschwindigkeit. */
    slow(dt) {
      if (ctx.opts?.padAssist === false) return 1;
      t -= dt;
      if (t <= 0) { t = EVERY; near = look(); }
      k += ((near ? SLOW : 1) - k) * Math.min(1, dt * 14);
      return k;
    },
  };
}
