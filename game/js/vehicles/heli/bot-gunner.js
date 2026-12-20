// Bot door gunner (Ausbaustufe 12, E3): sits in the second seat, picks visible enemies inside the door gun's sweep
// (right side of the hull), swings the gun with v.aimDoorAt and fires bursts with v.fireDoor. Gets out once the pilot has
// left and the machine stands on the ground. State lives in bot.gun.
import * as THREE from 'three';
import { DOOR } from './consts.js';
import { heliStats } from './bot-pilot.js';
import { nearestEnemies } from '../bot/scan-cap.js';

const _from = new THREE.Vector3(), _to = new THREE.Vector3(), _ang = { yaw: 0, pitch: 0 }, _cand = [];
const notOwn = (v) => (c) => !(c.data && c.data.vehicle === v);

export function newHeliGunner() {
  return { tgt: null, scanT: 0, lockT: 0, seenT: -99, burstLeft: 0, burstPause: 0, biasT: 0, bx: 0, by: 0, bz: 0, losT: 0, losOk: false };
}

function point(t, out) {
  if (t.actor) return out.set(t.actor.position.x, t.actor.position.y + t.actor.height * 0.55, t.actor.position.z);
  const p = t.veh.body.position;
  return out.set(p.x, p.y + 0.8, p.z);
}
const alive = (t) => (t.actor ? t.actor.alive : !t.veh.dead && !t.veh.wreck && !!t.veh.driver && t.veh.driver.alive);

/** Closest enemy that the gun can reach from where it is (angles inside the sweep, line of sight, range). */
function pick(ctx, S, bot, v, g) {
  const range = Math.min(150, 60 + bot.diff.viewDist);
  v.local(DOOR.pivot, _from);
  let best = null, bs = Infinity;
  const test = (t, d) => {
    point(t, _to);
    if (d > range || d < 6) return;
    v.doorAnglesTo(_to, _ang);
    if (_ang.yaw < DOOR.yawMin - 0.08 || _ang.yaw > DOOR.yawMax + 0.08 || _ang.pitch < DOOR.pitchMin || _ang.pitch > DOOR.pitchMax) return;
    if (!ctx.physics.lineOfSight(_from, _to, notOwn(v))) return;
    const s = d * (g.tgt && (g.tgt.actor === t.actor && g.tgt.veh === t.veh) ? 0.6 : 1);
    if (s < bs) { bs = s; best = t; }
  };
  for (const e of nearestEnemies(S, bot, _from.x, _from.z, range, _cand, 14, g.tgt && g.tgt.actor)) {   // E10: grid + at most 14 candidates
    if (!e.alive || (e.vehicle && e.vehicle.isTank)) continue;
    test({ actor: e, veh: null }, Math.hypot(e.position.x - _from.x, e.position.y - _from.y, e.position.z - _from.z));
  }
  for (const o of ctx.vehicles.list) {
    if (o === v || o.team === v.team || o.dead || o.wreck || o.isTank || !o.driver || !o.driver.alive) continue;
    test({ actor: null, veh: o }, Math.hypot(o.body.position.x - _from.x, o.body.position.y - _from.y, o.body.position.z - _from.z));
  }
  return best;
}

/** One frame of gunnery for the bot in the second seat. `leave(bot)` = shared eject. */
export function heliGunnerStep(ctx, S, bot, v, dt, leave) {
  bot.hasLook = false; bot.wantFire = false; bot.wantSpeed = 0; bot.yaw = v.yaw; bot.pitch = 0;
  if (v.dead) return;
  if (!v.driver) { if (v.canExit()) leave(bot); return; }
  const g = bot.gun || (bot.gun = newHeliGunner()), now = ctx.time;
  if (now > g.scanT) {
    g.scanT = now + 0.3;
    const n = pick(ctx, S, bot, v, g);
    if (n) {
      const same = g.tgt && g.tgt.actor === n.actor && g.tgt.veh === n.veh;
      if (!same) g.lockT = now + bot.diff.reaction * (0.7 + Math.random() * 0.5);
      g.tgt = n; g.seenT = now;
    }
  }
  if (g.tgt && (!alive(g.tgt) || now - g.seenT > 0.8)) g.tgt = null;
  if (!g.tgt) {                                                            // rest position: out to the side, slightly down
    v.aimDoor(v.gun.yaw + (Math.PI / 2 - v.gun.yaw) * Math.min(1, dt * 2), v.gun.pitch + (-0.15 - v.gun.pitch) * Math.min(1, dt * 2));
    return;
  }
  point(g.tgt, _to);
  v.local(DOOR.pivot, _from);
  const dist = _from.distanceTo(_to);
  if (now > g.biasT) {
    g.biasT = now + 0.4;
    const k = (1 - bot.diff.accuracy) * 0.03 * dist * (1 + Math.min(1, v.speed / 25));       // a moving platform shoots worse
    g.bx = (Math.random() * 2 - 1) * k; g.by = (Math.random() * 2 - 1) * k * 0.5; g.bz = (Math.random() * 2 - 1) * k;
  }
  _to.x += g.bx; _to.y += g.by; _to.z += g.bz;
  v.aimDoorAt(_to, dt);
  v.doorAnglesTo(_to, _ang);
  if (now < g.lockT) return;
  if (g.burstPause > 0) { g.burstPause -= dt; return; }
  const err = Math.hypot(_ang.yaw - v.gun.yaw, _ang.pitch - v.gun.pitch);
  if (err > 0.035 + 1.2 / Math.max(dist, 25)) return;
  if (now > g.losT) { g.losT = now + 0.15; g.losOk = ctx.physics.lineOfSight(_from, _to, notOwn(v)); }
  if (!g.losOk) return;
  if (g.burstLeft <= 0) g.burstLeft = Math.max(4, Math.round(bot.diff.burst * 1.6 * (0.6 + Math.random() * 0.8)));
  if (v.fireDoor(bot)) {
    heliStats.door++; g.burstLeft--;
    if (g.burstLeft <= 0) g.burstPause = 0.4 + (1 - bot.diff.accuracy) * 1.0;
  }
}
