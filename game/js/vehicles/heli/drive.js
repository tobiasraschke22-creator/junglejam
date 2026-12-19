// Player control of a helicopter (index.js calls reset / update / hudInfo).
//  Pilot : W/S forward-back, A/D sideways, jump (held) climb, crouch (held) sink, mouse = heading and nose attitude,
//          FEUER = chin cannon, ZIELEN = rocket pods, next-weapon key = cockpit / chase view.
//  Gunner: (second seat, someone else flies) mouse swings the door gun, FEUER shoots it.
import * as THREE from 'three';
import { SEAT, DOOR, PODS, FLIGHT } from './consts.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _t = new THREE.Vector3(), _c = new THREE.Vector3();
const CHASE = [0, 3.2, 12];     // behind and above, heading-relative

export function createHeliDrive(ctx) {
  let cockpit = true, ready = false;
  const chasePos = new THREE.Vector3();

  function seat(v, pl, local) {
    v.local(local, _p);
    pl.position.copy(_p);
    pl.velocity.copy(v.body.velocity);
    pl.yaw = v.yaw; pl.pitch = 0; pl.onGround = true; pl.inWater = false; pl.height = 1.3; pl.crouching = true;
  }

  function pilotCamera(dt, v) {
    const cam = ctx.camera;
    if (cockpit) {
      v.local(SEAT.eye, cam.position);
      cam.quaternion.copy(v.body.quaternion);
      if (v.kick > 0) cam.rotation.x += (Math.random() - 0.5) * 0.006 * v.kick * 4;
    } else {
      const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), b = v.body.position;
      _c.set(b.x + sy * CHASE[2], b.y + CHASE[1], b.z + cy * CHASE[2]);
      if (!ready) chasePos.copy(_c); else chasePos.lerp(_c, 1 - Math.exp(-dt * 7));
      cam.position.copy(chasePos);
      const gy = ctx.physics.heightAt(cam.position.x, cam.position.z) + 1.2;
      if (cam.position.y < gy) cam.position.y = gy;
      _t.copy(b).addScaledVector(v._fwdV, 70);
      cam.lookAt(_t);
    }
    cam.updateMatrixWorld();
    ready = true;
  }

  function gunnerCamera(v) {
    const cam = ctx.camera;
    v.local([DOOR.pivot[0] - 0.05, DOOR.pivot[1] + 0.3, DOOR.pivot[2] + 0.35], cam.position);
    v.doorRay(_p, _d);
    cam.lookAt(_t.copy(cam.position).add(_d));
    cam.updateMatrixWorld();
  }

  return {
    reset(v, pl) {
      cockpit = true; ready = false;
      if (v.driver === pl) { v.input.yawCmd = v.yaw; v.input.pitchCmd = v.pitch; }
      v.cockpitView = true;
    },
    update(dt, v, pl, inp) {
      if (v.passenger === pl) {                                   // door gunner
        seat(v, pl, SEAT.gunner);
        v.model.gunner.visible = false;
        if (!v.dead) {
          v.aimDoor(v.gun.yaw + inp.lookX, v.gun.pitch + inp.lookY);
          if (inp.fire) v.fireDoor(pl);
        }
        gunnerCamera(v);
        return;
      }
      seat(v, pl, SEAT.pilot);
      if (inp.nextWeapon) { cockpit = !cockpit; v.cockpitView = cockpit; ready = false; }
      v.model.driver.visible = !cockpit;
      if (!v.dead) {
        const i = v.input;
        i.throttle = inp.moveY; i.steer = inp.moveX;
        i.climb = (inp.jumpHeld ? 1 : 0) - (inp.crouch ? 1 : 0);
        const lead = 1.1;                                          // the heading may run at most this far ahead of the mouse
        const err = Math.atan2(Math.sin(i.yawCmd - inp.lookX - v.yaw), Math.cos(i.yawCmd - inp.lookX - v.yaw));
        i.yawCmd = v.yaw + clamp(err, -lead, lead);
        i.pitchCmd = clamp(i.pitchCmd + inp.lookY, FLIGHT.pitchMin, FLIGHT.pitchMax);
        if (inp.fire) v.fireCannon(pl);
        if (inp.aim) v.fireRocket(pl);
        if (inp.flares) v.popFlares(pl);
      }
      pilotCamera(dt, v);
    },
    hudInfo(v) {
      const pl = ctx.player, gunner = v.passenger === pl;
      return {
        name: gunner ? 'TÜR-MG' : 'KAMPFHELIKOPTER', speed: Math.round(v.speed * 3.6), hp: Math.round(v.hp), maxHp: v.maxHp,
        reload: gunner ? 1 : v.rocketCount / PODS.max, crosshair: true,
        hint: (k) => {
          const alt = `Höhe ${Math.max(0, Math.round(v.agl - 1))} m`;
          if (gunner) return `${alt} · Maus: Türwaffe schwenken · ${k.fire} Feuer · ${k.use} – Aussteigen (nur am Boden)`;
          const warm = v.rotor < 0.9 ? 'Rotor startet … · ' : '';
          return `${warm}${alt} · ${k.jump} hoch · ${k.crouch} runter · ${k.fire} Kanone · ${k.aim} Raketen (${v.rocketCount}) · ${k.flares} Flares (${v.flareCount}) · ${k.next} Ansicht · ${k.use} – Aussteigen (nur am Boden)`;
        },
      };
    },
  };
}
