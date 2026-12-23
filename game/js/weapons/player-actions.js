// Player weapon handling: firing one shot (bullet or rocket, recoil, spread bloom), throwing a grenade,
// and the viewmodel shade (darker when the sun is blocked). Used by player-update.js.
import * as THREE from 'three';
import { GRENADE } from '../config.js';

const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _sun = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _probe = new THREE.Vector3();
const _probe2 = new THREE.Vector3();

/** W: shared weapon state from createWeapons (index.js). */
export function createActions(W) {
  const { ctx, st, ammo, fx, vm, attach, gren, rockets, ballistics, muzzleW, lock, recoil } = W;

  function shoot(pl, aimEase) {
    const w = attach.stats(st.id), a = ammo[st.id];
    a.mag--;
    // direction: camera forward + random cone
    const cam = ctx.camera;
    _origin.copy(cam.position);
    _fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    _right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    _up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    const ang = st.spread * Math.sqrt(Math.random()), phi = Math.random() * 6.2832;
    _dir.copy(_fwd).addScaledVector(_right, Math.cos(phi) * ang).addScaledVector(_up, Math.sin(phi) * ang).normalize();
    if (w.projectile) {
      // rocket: leaves the tube ahead of the camera, backblast + strong shake
      _origin.addScaledVector(_fwd, 0.9).addScaledVector(_right, 0.08).addScaledVector(_up, -0.06);
      const h = ctx.physics.raycast(cam.position, _fwd, 0.95, { actors: false });
      if (h) _origin.copy(cam.position);
      if (w.arc) {   // mortar: add the lob angle that lands the round on the crosshair point
        const g = ctx.physics.raycast(cam.position, _fwd, w.range, { actors: false });
        const k = Math.min(1, (w.gravity * (g ? g.distance : w.range * 0.5)) / (w.speed * w.speed));
        _dir.addScaledVector(_up, Math.tan(0.5 * Math.asin(k))).normalize();
      }
      rockets.launch(pl, _origin, _dir, st.id, lock.take(w));
      fx.puff(_probe.copy(cam.position).addScaledVector(_fwd, -0.6).addScaledVector(_up, -0.1), _probe2.copy(_fwd).negate(), 9, 1.0);
      fx.puff(_probe.copy(_origin).addScaledVector(_fwd, 0.5), _fwd, 6, 0.7);
      gren.kick(st.id === 'rpg' ? 0.7 : st.id === 'atl' ? 0.9 : 0.35);
    } else {
      ballistics.fireBullet(pl, _origin, _dir, st.id, muzzleW);
    }
    if (a.mag > 0 && a.mag <= Math.min(5, w.mag * 0.25) && ctx.audio) ctx.audio.play('mag_low', null, { pitch: 1.35 - a.mag * 0.06 });   // Magazin fast leer
    ctx.events.emit('weaponFired', { weapon: st.id });

    vm.shot();
    fx.muzzleLight(_probe.copy(_origin).addScaledVector(_fwd, 1.1));
    // recoil: view kick (applied smoothly) + spread bloom
    const r = recoil.shot(st.id, w, st.sinceShot, aimEase), hold = pl.lying ? 0.6 : 1;
    st.pending += r.up * (ctx.settings.realism === 'tactical' ? 1.4 : 1) * (1 - 0.35 * aimEase) * hold;
    pl.yaw += r.side * hold;
    st.heat = Math.min(w.spread * 2.5, st.heat + w.spread * 0.4);
    st.sinceShot = 0;
    if (a.mag <= 0 && a.reserve > 0) st.autoReload = 0.35;
  }

  function shadeUpdate(dt, pl) {
    st.shadeT -= dt;
    if (st.shadeT > 0) return;
    st.shadeT = 0.25;
    let target = 1;
    const sun = ctx.render && ctx.render.sun;
    if (sun) {
      _sun.copy(sun.position).sub(sun.target.position).normalize();
      pl.eyePosition(_eye);
      _probe.copy(_eye).addScaledVector(_sun, 40);
      if (!ctx.physics.lineOfSight(_eye, _probe)) target = 0.55;
    }
    st.shade += (target - st.shade) * 0.5;
    vm.setShade(st.shade);
  }

  function throwNow(pl) {
    const cam = ctx.camera;
    _fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    _right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    _origin.copy(cam.position).addScaledVector(_fwd, 0.5).addScaledVector(_right, 0.12);
    _origin.y -= 0.12;
    // do not spawn inside a wall
    const h = ctx.physics.raycast(cam.position, _fwd, 0.6, { actors: false });
    if (h) _origin.copy(h.point).addScaledVector(h.normal, 0.12);
    _vel.copy(_fwd).multiplyScalar(GRENADE.throwSpeed);
    _vel.y += 3.2;
    _vel.x += pl.velocity.x * 0.5; _vel.z += pl.velocity.z * 0.5;
    gren.throwGrenade(pl, _origin, _vel);
    pl.grenades = Math.max(0, pl.grenades - 1);
  }

  return { shoot, shadeUpdate, throwNow };
}
