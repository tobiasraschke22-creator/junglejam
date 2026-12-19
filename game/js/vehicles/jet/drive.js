// Player control of a jet (kinds.js calls reset / update / hudInfo).
//  W / S = throttle lever up / down, Shift = afterburner, C = wheel / air brake, A / D = rudder, Space = pull up.
//  Mouse = virtual stick: left / right banks, forward (up) pulls the nose up, it drifts back to the middle. Wings level out hands-off.
//  FEUER = nose cannon, ZIELEN = guided missile (one per press; locked when the seeker shows ZIEL ERFASST), X = flares, next-weapon = cockpit / chase view.
//  Take-off: full thrust, at ~40 m/s the nose lifts by itself. Landing: throttle back, level, touch down below 9 m/s sink on the runway.
import * as THREE from 'three';
import { SEAT, FLIGHT, MISSILES } from './consts.js';
import { lockHint } from '../../weapons/air-targets.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _p = new THREE.Vector3(), _o = new THREE.Vector3(), _qc = new THREE.Quaternion();
const CHASE = [0, 3.6, 17], K_STICK = 5;

export function createJetDrive(ctx) {
  let cockpit = false, ready = false, aimWas = false, toneT = 0;
  const stick = { x: 0, y: 0 };
  const camQ = new THREE.Quaternion(), camPos = new THREE.Vector3();

  function seat(v, pl) {
    v.local(SEAT.pilot, _p);
    pl.position.copy(_p);
    pl.velocity.copy(v.body.velocity);
    pl.yaw = v.yaw; pl.pitch = 0; pl.onGround = true; pl.inWater = false; pl.height = 1.3; pl.crouching = true;
  }

  function camera(dt, v) {
    const cam = ctx.camera;
    if (cockpit) {
      v.local(SEAT.eye, cam.position);
      cam.quaternion.copy(v.q);
      if (v.kick > 0) cam.rotation.x += (Math.random() - 0.5) * 0.006 * v.kick * 4;
    } else {
      if (!ready) camQ.copy(v.q); else camQ.slerp(v.q, 1 - Math.exp(-dt * 7));
      _o.set(CHASE[0], CHASE[1], CHASE[2]).applyQuaternion(camQ);
      camPos.copy(v.body.position).add(_o);
      const gy = ctx.physics.heightAt(camPos.x, camPos.z) + 1.5;
      if (camPos.y < gy) camPos.y = gy;
      cam.position.copy(camPos);
      cam.quaternion.copy(_qc.copy(camQ));
    }
    cam.updateMatrixWorld();
    ready = true;
  }

  function lockFeedback(dt, state) {
    toneT -= dt;
    if (!state) { lockHint(''); return; }
    lockHint(state === 2 ? 'ZIEL ERFASST' : 'ZIEL AUFSCHALTEN', state === 2);
    if (toneT <= 0 && ctx.audio) { ctx.audio.play(state === 2 ? 'jet_tone_lock' : 'jet_tone_search', null); toneT = state === 2 ? 0.22 : 0.9; }
  }

  return {
    reset(v) {
      cockpit = false; ready = false; aimWas = true; stick.x = 0; stick.y = 0; toneT = 0;
      v.cockpitView = false; v.input.brake = false;
    },
    update(dt, v, pl, inp) {
      seat(v, pl);
      if (inp.nextWeapon) { cockpit = !cockpit; v.cockpitView = cockpit; ready = false; }
      v.model.driver.visible = !cockpit;
      if (!v.dead) {
        const i = v.input;
        i.thr = clamp(i.thr + inp.moveY * 0.5 * dt, 0, 1);
        i.ab = !!inp.sprint; if (i.ab) i.thr = 1;
        i.brake = !!inp.crouch;
        i.yaw = inp.moveX;
        stick.x = clamp(stick.x + inp.lookX * K_STICK + (inp.lean || 0) * dt * 1.5, -1, 1);
        stick.y = clamp(stick.y + inp.lookY * K_STICK, -1, 1);
        const k = Math.exp(-dt * 1.2); stick.x *= k; stick.y *= k;
        i.roll = stick.x;
        i.pitch = clamp(stick.y + (inp.jumpHeld ? 0.7 : 0), -1, 1);
        if (v.grounded && v.speed > FLIGHT.vLift + 6) i.pitch = Math.max(i.pitch, 0.35);   // take-off help
        if (inp.fire) v.fireCannon(pl);
        if (inp.aim && !aimWas) v.fireMissile(pl, v.takeLock());
        aimWas = !!inp.aim;
        if (inp.flares) v.popFlares(pl);
        lockFeedback(dt, v.seek(dt));
      } else lockHint('');
      camera(dt, v);
    },
    hudInfo(v) {
      return {
        name: 'KAMPFJET', speed: Math.round(v.speed * 3.6), hp: Math.round(v.hp), maxHp: v.maxHp,
        reload: v.missileCount / MISSILES.max, crosshair: true,
        hint: (k) => {
          const alt = `Höhe ${Math.max(0, Math.round(v.agl - 1))} m · Schub ${Math.round(v.input.thr * 100)} %`;
          const keys = `W/S Schub · ${k.sprint || 'Shift'} Nachbrenner · ${k.crouch} Bremse · Maus steuert · ${k.fire} Kanone · ${k.aim} Rakete (${v.missileCount}) · ${k.flares} Flares (${v.flareCount}) · ${k.next} Ansicht`;
          return `${alt} · ${keys} · ${k.use} – Aussteigen (nur am Boden)`;
        },
      };
    },
  };
}
