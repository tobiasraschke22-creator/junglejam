// Player control of a tank: WASD / stick drives the tracks, look input orbits a third-person camera over the
// turret, the turret follows the crosshair. FEUER = cannon (3.5 s reload), ZIELEN / MG button = coax machine gun.
import * as THREE from 'three';
import { createTankShells } from './tank-fire.js';

const CAM_DIST = 9.5;
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Vector3(), _aim = new THREE.Vector3();

export function createTankDrive(ctx) {
  const fire = createTankShells(ctx);
  let yaw = 0, pitch = 0.18, curDist = CAM_DIST, ready = false;

  function reset(v) { yaw = v.yaw; pitch = 0.18; ready = false; curDist = CAM_DIST; v.aimPoint = v.aimPoint || new THREE.Vector3(); }

  const own = (v) => (c) => !(c.data && (c.data.vehicle === v || c.data.rbBody));

  function camera(dt, v) {
    const cam = ctx.camera;
    const b = v.body.position;
    _p.set(b.x, b.y + 2.6, b.z);
    const cp = Math.cos(pitch);
    _d.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);          // view direction
    let allowed = CAM_DIST;
    const back = _c.copy(_d).negate();
    const hit = ctx.physics.raycast(_p, back, CAM_DIST + 0.3, { actors: false, filter: own(v) });
    if (hit) allowed = Math.max(2.2, hit.distance - 0.4);
    curDist += (allowed - curDist) * Math.min(1, dt * (allowed < curDist ? 12 : 1.5));
    if (!ready) curDist = allowed;
    cam.position.copy(_p).addScaledVector(back, curDist);
    const gy = ctx.physics.heightAt(cam.position.x, cam.position.z) + 0.6;
    if (cam.position.y < gy) cam.position.y = gy;
    // shoulder-free, just a little recoil kick
    cam.rotation.set(Math.max(-1.3, Math.min(1.3, pitch + v.kick * 0.05)), yaw, 0, 'YXZ');
    cam.updateMatrixWorld();
    // aim point: where the crosshair ray first meets the world (ignores the own hull and the player)
    _d.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
    const ray = ctx.physics.raycast(cam.position, _d, 600, { ignore: ctx.player, filter: own(v) });
    if (ray) _aim.copy(ray.point); else _aim.copy(cam.position).addScaledVector(_d, 400);
    v.aimPoint.copy(_aim);
    ready = true;
  }

  return {
    reset,
    update(dt, v, pl, inp) {
      if (inp.jump) v.input.hand = 1; 
      v.input.throttle = inp.moveY;
      v.input.steer = inp.moveX;
      v.input.hand = inp.crouch ? 1 : (v.input.hand > 0 ? Math.max(0, v.input.hand - dt * 2.5) : 0);
      yaw -= inp.lookX;
      pitch = Math.max(-0.2, Math.min(0.85, pitch + inp.lookY));
      // seat: inside the hull (bots cannot shoot the driver through the armour)
      pl.position.set(v.body.position.x, v.body.position.y + 0.1, v.body.position.z);
      pl.velocity.set(v.body.velocity.x, v.body.velocity.y, v.body.velocity.z);
      pl.yaw = v.yaw; pl.pitch = 0; pl.onGround = true; pl.inWater = false; pl.height = 1.3; pl.crouching = true;
      camera(dt, v);
      v.trackGun(v.aimPoint, dt);
      if (!v.wreck) {
        if (inp.fire && v.reloadT <= 0) fire.cannon(v, pl);
        if (inp.aim && v.mgCd <= 0) fire.mg(v, pl);
      }
      if (ctx.audio) ctx.audio.engine(v.engineKey, v.rpm, v.load || 0, 1, 0.55);
    },
    fire,
    shells: fire.shells,
    updateShells: fire.update,
  };
}
