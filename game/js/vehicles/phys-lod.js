// Vehicle physics levels of the big battle (Bauplan 19 E11, plan 19.3 "Fahrzeug-Physik-Stufen"). Only on maps with big-battle rules; every other map
// keeps the full wheel physics for every vehicle (enabled = false: this module does nothing there).
//   near  (within 250 m of the player / camera, or driven by the player): the normal cannon-es chassis with suspension rays, at most 8 at a time
//   far   (everything else): KINEMATIC. The wheel / track rays and terrain contacts are switched off; every frame a simple arcade model integrates the
//         bot's pedals (v.input) into speed and heading, one ray puts the vehicle on the ground (height + slope), one ray ahead stops it at walls.
// Switching is seamless: the chassis keeps its pose, speed and heading; on the way back it gets the speed as velocity. Destroyed vehicles leave
// the far mode first (the wreck explosion needs a real body).
//   createPhysLod(ctx, list, enabled) -> { update(dt), stats }; vehicle fields: v.kin (bool), v.kinS (state), v.kinCd (switch cooldown)
import * as THREE from 'three';
import { MASS as JEEP_MASS, REV_SPEED, noVehicle } from './jeep-consts.js';
import { MASS as TANK_MASS, MAX_SPEED as TANK_SPEED, REV_SPEED as TANK_REV } from './tank-chassis.js';

const NEAR = 250, HYST = 30, MAX_FULL = 8, COOLDOWN = 2;
const TURN = 0.25, ACC = 3.2, DEC = 7, TRACK_GAUGE = 3.0, CRUSH = new Set(['wood', 'bamboo', 'thatch', 'leaf']);
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _n = new THREE.Vector3();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _t = new THREE.Quaternion();
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export function createPhysLod(ctx, list, enabled) {
  const stats = { kin: 0, full: 0, switches: 0 };
  if (!enabled) return { update() {}, stats };
  const nearest = (p) => {                                         // distance to the player and to the camera (RTS view, spectator)
    let d = 1e9;
    for (const r of [ctx.player && ctx.player.position, ctx.camera && ctx.camera.position]) if (r) d = Math.min(d, Math.hypot(p.x - r.x, p.z - r.z));
    return d;
  };
  const human = (v) => v.driver && v.driver.isPlayer || v.passenger && v.passenger.isPlayer;

  function enter(v) {
    const b = v.body, C = v.C, p = b.position, ph = ctx.physics;
    const tank = !!v.isTank, g = ph.heightAt(p.x, p.z);
    v.kin = true; v.kinCd = COOLDOWN; v.kinExit = () => exit(v);      // kinExit: a tank that is shot to pieces needs its real body at once
    v.kinS = { sp: v.fwdSpeed || 0, steerA: v.steer || 0, ride: clamp(p.y - g, tank ? 0.8 : 0.45, tank ? 1.5 : 0.95), yaw: v.yaw, wb: tank ? 0 : Math.abs(v.mounts[0][2] - v.mounts[2][2]) };
    b.mass = 0; b.type = C.Body.STATIC; b.updateMassProperties(); b.aabbNeedsUpdate = true; b.sleep();
    for (const w of v.w) w.grounded = false;
    stats.switches++;
  }

  function exit(v) {
    const b = v.body, C = v.C, k = v.kinS;
    v.kin = false; v.kinCd = COOLDOWN;
    b.mass = v.isTank ? TANK_MASS : JEEP_MASS; b.type = C.Body.DYNAMIC; b.updateMassProperties(); b.aabbNeedsUpdate = true; b.wakeUp();
    const sp = k ? k.sp : 0, fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    b.velocity.set(fx * sp, 0, fz * sp); b.angularVelocity.set(0, 0, 0);
    b.position.y += 0.12;                                          // settle onto the springs instead of starting inside the ground
    stats.switches++;
  }

  /** One arcade step of a far vehicle. */
  function step(v, dt) {
    const k = v.kinS, inp = v.input, b = v.body, ph = ctx.physics;
    const driven = !!v.driver && !v.dead;
    if (v.isTank) {                                                 // track speeds like tank-chassis.js (same pedals, same slew)
      const thr = driven ? inp.throttle : 0, st = driven ? inp.steer : 0;
      let cl = thr + TURN * st, cr = thr - TURN * st;
      const m = Math.max(1, Math.abs(cl), Math.abs(cr)); cl /= m; cr /= m;
      const rev = thr < -0.1 ? TANK_REV : TANK_SPEED, tg = [cl >= 0 ? cl * TANK_SPEED : cl * rev, cr >= 0 ? cr * TANK_SPEED : cr * rev];
      for (let i = 0; i < 2; i++) {
        const r = (Math.abs(tg[i]) < Math.abs(v.cmd[i]) || tg[i] * v.cmd[i] < 0 ? DEC : ACC) * dt;
        v.cmd[i] += clamp(tg[i] - v.cmd[i], -r, r);
      }
      k.sp = (v.cmd[0] + v.cmd[1]) / 2;
      k.yaw += ((v.cmd[1] - v.cmd[0]) / TRACK_GAUGE) * dt;
      v.load = 0;
    } else {                                                        // jeep / transporter: pedals -> speed, steering angle -> bicycle model
      const thr = driven ? inp.throttle * (1 - 0.6 * inp.hand) : 0;
      const target = thr > 0.05 ? thr * v.maxSpeed : thr < -0.05 ? thr * REV_SPEED : 0;
      const braking = !driven || inp.hand > 0.4 || Math.abs(target) < Math.abs(k.sp) || target * k.sp < 0;
      k.sp += clamp(target - k.sp, -(braking ? 9 : 5) * dt, (braking ? 9 : 5) * dt);
      if (!driven && Math.abs(k.sp) < 0.1) k.sp = 0;
      k.steerA += ((driven ? inp.steer : 0) * 0.55 / (1 + Math.abs(k.sp) * 0.12) - k.steerA) * Math.min(1, dt * 7);
      k.yaw += (-k.sp * Math.tan(k.steerA) / k.wb) * dt;
      v.steer = k.steerA; v.load = Math.min(1, Math.abs(thr));
    }
    const fx = -Math.sin(k.yaw), fz = -Math.cos(k.yaw), p = b.position;
    let sp = k.sp;
    if (Math.abs(sp) > 0.3) {                                       // wall ahead / behind: stop (tanks drive through light props, Tank.ram smashes them)
      const dir = sp > 0 ? 1 : -1, half = v.isTank ? 3.6 : v.transporter ? 2.5 : 2.0, len = Math.abs(sp) * dt + 1.0;
      _o.set(p.x + fx * dir * half, p.y + 0.3, p.z + fz * dir * half); _d.set(fx * dir, 0, fz * dir);
      const hit = ph.raycast(_o, _d, len, { terrain: false, actors: false, filter: v.isTank ? tankFilter(v) : selfFilter(v) });
      if (hit) { k.sp = 0; sp = 0; if (v.isTank) { v.cmd[0] = 0; v.cmd[1] = 0; } }
    }
    p.x += fx * sp * dt; p.z += fz * sp * dt;
    // ground: height + slope from one ray (terrain, bridge decks)
    _o.set(p.x, p.y + 1.2, p.z); _d.set(0, -1, 0);
    const gh = ph.raycast(_o, _d, 6, { actors: false, filter: noVehicle });
    const gy = gh ? gh.point.y : ph.heightAt(p.x, p.z);
    if (gh) _n.copy(gh.normal); else ph.normalAt(p.x, p.z, _n);
    if (_n.y < 0.5) _n.set(0, 1, 0);
    p.y += (gy + k.ride - p.y) * Math.min(1, dt * 10);
    _f.set(fx, 0, fz); _f.addScaledVector(_n, -_f.dot(_n)).normalize();      // heading projected onto the ground plane
    _r.crossVectors(_f, _n);                                                 // right = forward x up
    _q.setFromRotationMatrix(_m.makeBasis(_r, _n, _f.negate()));             // basis: x = right, y = up, z = back (forward is -Z)
    const c = b.quaternion;
    _t.set(c.x, c.y, c.z, c.w).slerp(_q, Math.min(1, dt * 6));
    c.set(_t.x, _t.y, _t.z, _t.w);
    b.velocity.set(fx * sp, 0, fz * sp); b.aabbNeedsUpdate = true;
    v.fwdSpeed = sp; v.speed = Math.abs(sp);
  }

  const selfFilter = (v) => (v._kinF || (v._kinF = (c) => !(c.data && c.data.vehicle === v)));
  const tankFilter = (v) => (v._kinF || (v._kinF = (c) => !(c.data && (c.data.vehicle === v || (c.data.destructible && CRUSH.has(c.data.material))))));

  return {
    stats,
    update(dt) {
      dt = Math.min(dt, 0.1);
      const near = [];
      let kin = 0;
      for (const v of list) {
        if (v.isHeli || v.isJet || v.isBoat) continue;
        if (v.dead || v.wreck || v.frozen || !v.C) { if (v.kin) exit(v); continue; }
        v.kinCd = Math.max(0, (v.kinCd || 0) - dt);
        const d = nearest(v.body.position);
        v.kinDist = d;
        if (human(v) || d < NEAR + (v.kin ? HYST : -HYST)) near.push(v);
      }
      near.sort((a, b) => (human(a) ? -1 : 0) - (human(b) ? -1 : 0) || a.kinDist - b.kinDist);
      const full = new Set(near.slice(0, MAX_FULL));
      for (const v of list) {
        if (v.isHeli || v.isJet || v.isBoat || !v.C || v.dead || v.wreck || v.frozen) continue;
        const wantFull = v.kinForce === true ? false : v.kinForce === false ? true : full.has(v);      // kinForce: test hook
        if (wantFull && v.kin && (v.kinCd <= 0 || human(v) || v.kinForce === false)) exit(v);
        else if (!wantFull && !v.kin && (v.kinCd <= 0 || v.kinForce === true)) enter(v);
        if (v.kin) { step(v, dt); kin++; }
      }
      stats.kin = kin; stats.full = list.filter((v) => v.C && !v.kin && !v.dead && !v.wreck).length;
    },
  };
}
