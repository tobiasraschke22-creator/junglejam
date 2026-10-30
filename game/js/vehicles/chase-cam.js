// Third-person chase camera: follows the vehicle heading smoothly, player look input orbits it
// (and drifts back), pulled in by walls / terrain.
import * as THREE from 'three';

const _t = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

export function createChaseCam(ctx) {
  let yaw = 0, orbitYaw = 0, orbitPitch = 0.22, idle = 0, dist = 7.5, ready = false, curDist = 7.5;
  return {
    reset(v) { yaw = v.yaw; orbitYaw = 0; orbitPitch = 0.2; ready = false; },
    update(dt, v, input) {
      const cam = ctx.camera;
      if (input.lookX || input.lookY) {
        orbitYaw -= input.lookX; orbitPitch = Math.max(-0.1, Math.min(1.1, orbitPitch - input.lookY));
        idle = 0;
      } else idle += dt;
      if (idle > 2.2) { orbitYaw *= Math.exp(-dt * 2.2); orbitPitch += (0.22 - orbitPitch) * Math.min(1, dt * 1.5); }
      // follow the travelling direction a little more than the body (feels smoother in drifts)
      let target = v.yaw;
      let d = Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw));
      yaw += d * Math.min(1, dt * (ready ? 3.2 : 20));
      const a = yaw + orbitYaw;
      const p = v.body.position;
      _t.set(p.x, p.y + 1.35, p.z);
      const cp = Math.cos(orbitPitch);
      _d.set(Math.sin(a) * cp, Math.sin(orbitPitch), Math.cos(a) * cp);       // behind = +z at yaw 0
      const want = dist * (1 + Math.min(0.25, v.speed / 90));
      _c.copy(_t).addScaledVector(_d, want);
      // allowed length: walls / terrain pull the camera in, dense foliage as well (so the view is not full of leaves)
      let allowed = want;
      const hit = ctx.physics.raycast(_t, _d, want + 0.3, { actors: false, filter: (c) => !(c.data && (c.data.vehicle || c.data.rbBody)) });
      if (hit) allowed = Math.max(1.2, hit.distance - 0.4);
      const fb = ctx.world && ctx.world.foliageBetween;
      if (typeof fb === 'function') {
        for (let k = 0; k < 4; k++) {
          _c.copy(_t).addScaledVector(_d, allowed);
          if (fb(_t, _c) <= 0.5 || allowed <= 2.8) break;
          allowed = Math.max(2.8, allowed * 0.72);
        }
      }
      curDist += (allowed - curDist) * Math.min(1, dt * (allowed < curDist ? 9 : 1.6));
      if (!ready) curDist = allowed;
      _c.copy(_t).addScaledVector(_d, curDist);
      const gy = ctx.physics.heightAt(_c.x, _c.z) + 0.5;
      if (_c.y < gy) _c.y = gy;
      cam.position.copy(_c);
      ready = true;
      // look at a point slightly ahead of the vehicle
      _d.set(-Math.sin(v.yaw) * 2.5, 0.2, -Math.cos(v.yaw) * 2.5).add(_t);
      cam.lookAt(_d);
      cam.rotation.order = 'YXZ';
      cam.updateMatrixWorld();
    },
  };
}
