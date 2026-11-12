// Drivable vehicles (military jeeps). Contract:
//   createVehicles(ctx) -> { list, update(dt), nearest(actor, maxDist), hudInfo(), eject(actor) }
// While the player drives, ctx.player.vehicle is set; player.update() then returns early and this
// module moves the player with the vehicle and sets the camera (third-person chase).
import * as THREE from 'three';
import { PLAYER, MAP } from '../config.js';
import { BASES } from '../world/layout.js';
import { Jeep, MAX_HP } from './jeep.js';
import { createChaseCam } from './chase-cam.js';
import { Tank, MAX_HP as TANK_HP } from './tank.js';
import { createTankDrive } from './tank-drive.js';
import { findTankSpot, spotUsable } from './tank-spot.js';
import { RELOAD as TANK_RELOAD } from './tank-fire.js';
import { createCrews } from './bot/index.js';
import { createRunOver } from './runover.js';
import { PASS_SIDES } from './bot/seat.js';
import { Heli, createHeliDrive } from './heli/index.js';
import { findHeliSpot, heliSpotFree } from './heli/spot.js';
import { placeHelis } from './heli/places.js';

const RESPAWN = 45;
const YAW = { A: Math.PI, B: 0 };

const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _a = new THREE.Vector3(), _c = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0);
const _ov = [];
const SIDES = [[-1.7, 0.1], [1.7, 0.1], [-2.4, 1.2], [2.4, 1.2], [0, 2.7], [0, -2.9], [-2.2, -1.6], [2.2, -1.6], [-3.2, 0.3], [3.2, 0.3]];
const noVeh = (c) => !(c.data && c.data.vehicle);

export function createVehicles(ctx) {
  const list = [];
  const chase = createChaseCam(ctx);
  const tankDrive = createTankDrive(ctx);
  const runOver = createRunOver(ctx);
  const heliDrive = createHeliDrive(ctx);
  let handT = 0, wasDriving = false;
  const low = ctx.quality.key === 'low';

  /** Flat, prop-free ground near the team's base, away from the spawn rings and other jeeps. */
  function findSpot(team, taken) {
    const sg = team === 'A' ? -1 : 1, B = BASES[team] || { x: 0, z: sg * 96 };   // search window is relative to the team base (jungle: z 70..104)
    const P = ctx.physics, cands = [];
    for (let x = B.x - 30; x <= B.x + 30; x += 2) {
      for (let off = -8; off <= 26; off += 2) {
        const z = B.z - sg * off;
        let mn = 1e9, mx = -1e9;
        for (const [dx, dz] of FOOT) { const h = P.heightAt(x + dx, z + dz); if (h < mn) mn = h; if (h > mx) mx = h; }
        if (mx - mn > 0.45 || mn < -0.5) continue;
        const dsp = Math.hypot(x - B.x, z - (B.z + sg * 2));
        if (dsp < 9) continue;
        if (taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < 6)) continue;
        const gy = P.heightAt(x, z);
        const cs = P.query(x - 2.5, z - 3.5, x + 2.5, z + 3.5, []);
        if (cs.some((c) => c.active && !(c.data && (c.data.vehicle || c.data.rbBody)) && P.bounds(c).maxY > gy + 0.25)) continue;
        // the way out (towards the map centre) must be clear for ~10 m
        const z2 = z - sg * 10;
        const ahead = P.query(x - 1.6, Math.min(z, z2), x + 1.6, Math.max(z, z2), []);
        if (ahead.some((c) => c.active && !(c.data && (c.data.vehicle || c.data.rbBody)) && P.bounds(c).maxY > gy + 0.25)) continue;
        cands.push([x, z, Math.hypot(x - B.x, z - B.z)]);
      }
    }
    cands.sort((p, q) => p[2] - q[2]);
    return cands.length ? cands[0] : [B.x + (taken.length ? 6 : -6), B.z - sg * 20, 0];
  }
  const FOOT = [[-1, -2], [1, -2], [-1, 2], [1, 2], [0, 0], [-1, 0], [1, 0], [0, -2], [0, 2]];

  let nextId = 1;
  function spawn(sp) { if (sp.heli) return new Heli(ctx, sp.team, sp.x, sp.z, sp.yaw, nextId++); return sp.tank ? new Tank(ctx, sp.team, sp.x, sp.z, sp.yaw, nextId++) : new Jeep(ctx, sp.team, sp.x, sp.z, YAW[sp.team], nextId++); }
  const spots = [];
  const takenBy = { A: [], B: [] };
  for (const team of ['A', 'B']) {
    for (let i = 0; i < (low ? 1 : 2) + (MAP.size > 300 ? 1 : 0); i++) {   // the big Gebirge map gets one more jeep per team
      const s = findSpot(team, takenBy[team]);
      takenBy[team].push(s);
      const sp = { team, x: s[0], z: s[1] };
      spots.push(sp); list.push(spawn(sp));
    }
  }

  // one battle tank per team (both maps), parked on flat ground near the base
  for (const team of ['A', 'B']) {
    const s = findTankSpot(ctx, team, takenBy[team]);
    takenBy[team].push([s.x, s.z]);
    const sp = { team, x: s.x, z: s.z, yaw: s.yaw, tank: true };
    spots.push(sp); list.push(spawn(sp));
  }

  function nearest(actor, maxDist = 3) {
    let best = null, bd = maxDist;
    for (const v of list) {
      if (v.dead || v.wreck) continue;
      if (v.driver && !(v.isHeli && !v.passenger && v.driver !== actor && v.driver.team === actor.team)) continue;   // helicopter: second seat (door gun)
      const d = Math.hypot(v.body.position.x - actor.position.x, v.body.position.z - actor.position.z) - (v.reach || 0);
      if (d < bd && Math.abs(v.body.position.y - actor.position.y) < 3) { bd = d; best = v; }
    }
    return best;
  }

  function enter(v) {
    const pl = ctx.player;
    if (v.isHeli && v.driver) v.setPassenger(pl); else v.setDriver(pl);
    pl.vehicle = v;
    pl.crouching = true; pl.height = 1.3;
    pl.sprinting = false; pl.moving = false;
    if (v.isHeli) heliDrive.reset(v, pl); else if (v.isTank) tankDrive.reset(v); else chase.reset(v);
    ctx.audio && ctx.audio.play('vehicle_door', null);
    ctx.events.emit('vehicleEnter', { vehicle: v, actor: pl });
  }

  /** Would a standing capsule at (x, gy, z) overlap a collider (other than the ground under it)? */
  function blocked(x, gy, z) {
    for (const yy of [gy + 0.55, gy + 1.3]) {
      ctx.physics.overlapSphere(x, yy, z, 0.4, _ov);
      for (const c of _ov) if (c.active && !(c.data && c.data.vehicle)) return true;
    }
    return false;
  }

  /** Put the occupant next to the jeep. silent = no door sound (vehicle is exploding). */
  function eject(actor, silent) {
    const v = actor.vehicle;
    if (!v) return;
    const b = v.body.position;
    _q.set(v.body.quaternion.x, v.body.quaternion.y, v.body.quaternion.z, v.body.quaternion.w);
    let px = b.x, py = b.y + 1.7, pz = b.z, found = false;       // last resort: on the roof
    for (const s of v.exitSidesFor ? v.exitSidesFor(actor) : actor.vehRole === 'pass' ? PASS_SIDES : (v.exitSides || SIDES)) {
      _v.set(s[0], 0, s[1]).applyQuaternion(_q);
      const x = b.x + _v.x, z = b.z + _v.z;
      // ground under the exit point: terrain, bridge decks, piers (not the river below them)
      const hit = ctx.physics.raycast(_a.set(x, b.y + 1.2, z), _down, 6, { actors: false, filter: noVeh });
      if (!hit) continue;
      const gy = hit.point.y;
      if (Math.abs(gy - b.y) > 2.6 || gy < MAP.waterLevel + 0.3) continue;
      if (!ctx.physics.lineOfSight(_c.set(b.x, b.y + 0.9, b.z), _v.set(x, gy + 1.0, z), noVeh)) continue;
      if (blocked(x, gy, z)) continue;
      px = x; py = gy + 0.05; pz = z; found = true;
      break;
    }
    void found;
    actor.position.set(px, py, pz);
    actor.velocity.set(v.body.velocity.x * 0.4, 0, v.body.velocity.z * 0.4);
    actor.vehicle = null;
    actor.height = PLAYER.height; actor.crouching = false;
    actor.pitch = 0; actor.yaw = v.yaw;
    if (v.passenger === actor) v.setPassenger(null); else v.setDriver(null);
    if (ctx.audio) { if (actor.isPlayer) ctx.audio.engineStop(v.engineKey || 'jeep' + v.id); if (!silent) ctx.audio.play('vehicle_door', actor.isPlayer ? null : v.body.position, actor.isPlayer ? undefined : { volume: 0.5 }); }
    ctx.events.emit('vehicleExit', { vehicle: v, actor });
  }

  // round over: leave the vehicle so the normal player camera takes over again (bot crews too)
  ctx.events.on('matchEnd', () => { const pl = ctx.player; if (pl && pl.vehicle) eject(pl, true); crews.releaseAll(); });

  // explosions hurt jeeps a lot
  ctx.events.on('explosion', ({ position, radius, owner }) => {
    for (const v of list) {
      if (v.dead) continue;
      if (v.onExplosion) { v.onExplosion(position, radius, owner); continue; }
      const p = v.body.position;
      const d = Math.hypot(p.x - position.x, p.y - position.y, p.z - position.z);
      if (d < radius + 2) v.takeDamage(radius * 55 * (1 - d / (radius + 2)), owner);
    }
  });
  // driving is a bit protective: 30 % of damage is given back
  ctx.events.on('damage', ({ target, amount }) => {
    if (target && target.vehicle && target.alive && amount > 0 && target.isPlayer) target.health = Math.min(target.maxHealth, target.health + amount * 0.3);
  });

  function drive(dt, v, pl, inp) {
    if (v.isHeli) { heliDrive.update(dt, v, pl, inp); return; }
    if (v.isTank) { tankDrive.update(dt, v, pl, inp); return; }
    if (inp.jump) handT = 0.9;
    handT = Math.max(0, handT - dt);
    v.input.throttle = inp.moveY;
    v.input.steer = inp.moveX;
    v.input.hand = inp.crouch ? 1 : Math.min(1, handT / 0.4);   // held crouch = full, jump/BREMSE pulse fades out
    // actor follows the seat (so bots can shoot the driver)
    _q.set(v.body.quaternion.x, v.body.quaternion.y, v.body.quaternion.z, v.body.quaternion.w);
    _v.set(-0.4, 0.05, 0.3).applyQuaternion(_q);
    pl.position.set(v.body.position.x + _v.x, v.body.position.y + _v.y - 0.35, v.body.position.z + _v.z);
    pl.velocity.set(v.body.velocity.x, v.body.velocity.y, v.body.velocity.z);
    pl.yaw = v.yaw; pl.pitch = 0; pl.onGround = true; pl.inWater = false;
    pl.height = 1.3; pl.crouching = true;
    chase.update(dt, v, inp);
    if (ctx.audio) ctx.audio.engine('jeep' + v.id, v.rpm, v.load || 0, 0.9);
  }

  const crews = createCrews(ctx, { list, eject, fire: tankDrive.fire });

  /** Place a helicopter (tests, later maps / modes). Respawns at the same spot after its wreck has burnt out. */
  function spawnHeli(team, x, z, yaw = 0) {
    const s = findHeliSpot(ctx, x, z, yaw, spots);             // nearest dry, level, building-free spot (never inside a house or tree)
    if (s.moved < 0) return null;
    const sp = { team, x: s.x, z: s.z, yaw, heli: true };
    spots.push(sp);
    const h = spawn(sp);
    list.push(h);
    return h;
  }

  placeHelis(ctx, spawnHeli);                                  // map pads / Frontlinie: one helicopter per team

  return {
    list,
    nearest,
    spawnHeli,
    eject,
    crews,
    update(dt) {
      const pl = ctx.player, inp = ctx.input.state;
      if (!pl) return;
      tankDrive.updateShells(dt);
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        v.update(dt);
        if (v.wreck && v.deadT > (v.respawnTime || RESPAWN)) {
          const sp = spots[i];
          if (sp.tank && !spotUsable(ctx, sp)) {            // cratered since: park the new tank on fresh ground, never in a pit
            const others = spots.filter((o, k) => k !== i && o.team === sp.team).map((o) => [o.x, o.z]);
            Object.assign(sp, findTankSpot(ctx, sp.team, others));
          }
          if (sp.heli && !heliSpotFree(ctx, sp.x, sp.z)) Object.assign(sp, findHeliSpot(ctx, sp.x, sp.z, sp.yaw, spots.filter((o, k) => k !== i)));
          v.dispose();
          list[i] = spawn(sp);
        }
      }
      // drivers who died / match over
      if (pl.vehicle && ctx.match.over) eject(pl, true);
      if (pl.vehicle && (!pl.alive || pl.vehicle.wreck || pl.vehicle.dead && pl.vehicle.wreck)) eject(pl, true);
      if (inp.use && pl.alive && !ctx.match.over) {
        if (pl.vehicle) { if (!pl.vehicle.canExit || pl.vehicle.canExit(pl)) eject(pl); }
        else { const v = nearest(pl, 3); if (v) enter(v); }
      }
      for (let i = 0; i < list.length; i++) { const v = list[i]; if (v.driver && !v.driver.isPlayer && !v.isHeli) runOver(v, dt); }   // bot-driven: rams enemies
      crews.update(dt);
      if (pl.vehicle) { drive(dt, pl.vehicle, pl, inp); if (!pl.vehicle.isHeli) runOver(pl.vehicle, dt); wasDriving = true; }
      else if (wasDriving) { wasDriving = false; }
    },
    hudInfo() {
      const pl = ctx.player;
      const v = pl && pl.vehicle;
      if (!v) return null;
      if (v.isHeli) return heliDrive.hudInfo(v);
      if (v.isTank) return { name: 'PANZER', speed: Math.round(v.speed * 3.6), hp: Math.round(v.hp), maxHp: TANK_HP, reload: 1 - v.reloadT / TANK_RELOAD, crosshair: true };
      return { name: 'Jeep', speed: Math.round(v.speed * 3.6), hp: Math.round(v.hp), maxHp: MAX_HP };
    },
  };
}
