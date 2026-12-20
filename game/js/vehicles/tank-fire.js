// Tank weapons: cannon shot (shell, recoil, flash, sound) and coax MG (weapon 'tank_mg' through ctx.weapons.fireBullet).
import * as THREE from 'three';
import { createShells } from './tank-shell.js';

export const RELOAD = 3.5;
const MG_RPM = 700;
const _o = new THREE.Vector3(), _dir = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();

export function createTankShells(ctx) {
  const shells = createShells(ctx);
  return {
    shells,
    update: (dt) => shells.update(dt),
    cannon(v, shooter) {
      v.reloadT = RELOAD; v.recoil = 1; v.kick = 1; v.firedAt = ctx.time;
      v.updateGunVectors();
      _dir.copy(v.gunDir);
      _o.copy(v.muzzlePos).addScaledVector(_dir, 0.4);
      shells.launch(shooter, v, _o, _dir);
      const fx = ctx.weapons.fx;
      if (fx) {
        fx.worldFlash(_o, 2.2);
        for (let i = 0; i < 4; i++) { _r.copy(_o).addScaledVector(_dir, i * 0.5); fx.smoke(_r, 1.5, 2); }
        _r.copy(_o); fx.flame(_r, 1.2);
        const g = v.body.position; _r.set(g.x, g.y - 0.6, g.z); fx.dust(_r, 0, 0, 1.4);
      }
      ctx.audio && ctx.audio.play('tank_fire', shooter && shooter.isPlayer ? null : _o);
      // recoil shove on the hull
      const C = v.C, k = 26000;
      v.body.applyImpulse(new C.Vec3(-_dir.x * k, 0, -_dir.z * k), new C.Vec3(0, 1.2, 0));
      ctx.events.emit('shot', { shooter, weapon: 'tank', origin: _o.clone(), dir: _dir.clone() });
    },
    mg(v, shooter) {
      v.mgCd = 60 / MG_RPM / (v.fireRate || 1);               // fireRate < 1: big-battle balance (vehicles/balance.js)
      v.updateGunVectors();
      _o.copy(v._mgPos);
      _dir.copy(v.gunDir);
      const s = 0.012;                                           // a little spread
      _r.set(_dir.z, 0, -_dir.x).normalize(); _u.crossVectors(_dir, _r);
      _dir.addScaledVector(_r, (Math.random() - 0.5) * s).addScaledVector(_u, (Math.random() - 0.5) * s).normalize();
      if (ctx.weapons.fx) ctx.weapons.fx.worldFlash(_o, 0.8);
      ctx.weapons.fireBullet(shooter, _o, _dir, 'tank_mg', _o);
    },
  };
}
