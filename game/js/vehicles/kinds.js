// The four vehicle kinds (jeep, tank, heli, jet) behind one table: build, entering, per-frame player drive, HUD, ramming.
// vehicles/index.js only talks to this table (no if (isHeli) / (isTank) chains there).
//   createKinds(ctx) -> { spawn(sp, id), reset(v, pl), drive(dt, v, pl, inp), hud(v), rams(v), tankDrive }
// sp = { team, x, z, yaw?, tank?, heli?, jet? }; jeeps face the enemy base (YAW), tanks / helis use sp.yaw.
import * as THREE from 'three';
import { Jeep } from './jeep.js';
import { Transporter } from './transporter.js';
import { Boat } from './boat.js';
import { Tank } from './tank.js';
import { Heli, createHeliDrive } from './heli/index.js';
import { Jet, createJetDrive } from './jet/index.js';
import { createChaseCam } from './chase-cam.js';
import { createTankDrive } from './tank-drive.js';
import { RELOAD as TANK_RELOAD } from './tank-fire.js';
import { drivePassenger } from './jeep-passenger.js';

const YAW = { A: Math.PI, B: 0 };
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();

export function createKinds(ctx) {
  const chase = createChaseCam(ctx);
  const tankDrive = createTankDrive(ctx);
  const heliDrive = createHeliDrive(ctx);
  const jetDrive = createJetDrive(ctx);
  let handT = 0;

  /** Player driving a jeep: pedals + handbrake, the actor follows the seat (so bots can shoot the driver), chase camera, engine. */
  function driveJeep(dt, v, pl, inp) {
    if (inp.jump) handT = 0.9;
    handT = Math.max(0, handT - dt);
    v.input.throttle = inp.moveY;
    v.input.steer = inp.moveX;
    v.input.hand = inp.crouch ? 1 : Math.min(1, handT / 0.4);   // held crouch = full, jump/BREMSE pulse fades out
    _q.set(v.body.quaternion.x, v.body.quaternion.y, v.body.quaternion.z, v.body.quaternion.w);
    _v.set(-0.4, 0.05, 0.3).applyQuaternion(_q);
    pl.position.set(v.body.position.x + _v.x, v.body.position.y + _v.y - 0.35, v.body.position.z + _v.z);
    pl.velocity.set(v.body.velocity.x, v.body.velocity.y, v.body.velocity.z);
    pl.yaw = v.yaw; pl.pitch = 0; pl.onGround = true; pl.inWater = false;
    pl.height = 1.3; pl.crouching = true;
    chase.update(dt, v, inp);
    if (ctx.audio) ctx.audio.engine('jeep' + v.id, v.rpm, v.load || 0, 0.9);
  }

  const KINDS = {
    jeep: {
      make: (sp, id) => new (sp.transporter ? Transporter : Jeep)(ctx, sp.team, sp.x, sp.z, sp.yaw != null ? sp.yaw : YAW[sp.team], id),
      reset: (v) => chase.reset(v),
      drive: (dt, v, pl, inp) => (v.passenger === pl ? drivePassenger(ctx, v, pl, inp) : driveJeep(dt, v, pl, inp)),
      hud: (v) => ({ name: (v.transporter ? 'Transporter' : 'Jeep') + (v.passenger === ctx.player ? ' · Beifahrer' : ''), speed: Math.round(v.speed * 3.6), hp: Math.round(v.hp), maxHp: v.maxHp }),
      rams: true,
    },
    tank: {
      make: (sp, id) => new Tank(ctx, sp.team, sp.x, sp.z, sp.yaw, id),
      reset: (v) => tankDrive.reset(v),
      drive: (dt, v, pl, inp) => tankDrive.update(dt, v, pl, inp),
      hud: (v) => ({ name: 'PANZER', speed: Math.round(v.speed * 3.6), hp: Math.round(v.hp), maxHp: v.maxHp, reload: 1 - v.reloadT / TANK_RELOAD, crosshair: true }),
      rams: true,
    },
    boat: {
      make: (sp, id) => new Boat(ctx, sp.team, sp.x, sp.z, sp.yaw, id),
      reset: (v) => tankDrive.reset(v),
      drive: (dt, v, pl, inp) => { tankDrive.update(dt, v, pl, inp); if (inp.fire && v.mgCd <= 0 && !v.wreck) tankDrive.fire.mg(v, pl); },
      hud: (v) => ({ name: 'BOOT', speed: Math.round(v.speed * 3.6), hp: Math.round(v.hp), maxHp: v.maxHp, crosshair: true }),
      rams: true,
    },
    heli: {
      make: (sp, id) => new Heli(ctx, sp.team, sp.x, sp.z, sp.yaw, id),
      reset: (v, pl) => heliDrive.reset(v, pl),
      drive: (dt, v, pl, inp) => heliDrive.update(dt, v, pl, inp),
      hud: (v) => heliDrive.hudInfo(v),
      rams: false,
    },
    jet: {
      make: (sp, id) => new Jet(ctx, sp.team, sp.x, sp.z, sp.yaw, id),
      reset: (v, pl) => jetDrive.reset(v, pl),
      drive: (dt, v, pl, inp) => jetDrive.update(dt, v, pl, inp),
      hud: (v) => jetDrive.hudInfo(v),
      rams: false,
    },
  };

  return {
    tankDrive,
    spawn: (sp, id) => KINDS[sp.jet ? 'jet' : sp.heli ? 'heli' : sp.tank ? 'tank' : sp.boat ? 'boat' : 'jeep'].make(sp, id),
    reset: (v, pl) => KINDS[v.kind].reset(v, pl),
    drive: (dt, v, pl, inp) => KINDS[v.kind].drive(dt, v, pl, inp),
    hud: (v) => KINDS[v.kind].hud(v),
    rams: (v) => KINDS[v.kind].rams,
  };
}
