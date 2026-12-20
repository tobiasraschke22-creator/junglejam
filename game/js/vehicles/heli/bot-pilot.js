// Bot helicopter pilot (Ausbaustufe 12, E3). One state machine per pilot, state in bot.drive:
//   spin (rotor starts, waits a few seconds for a gunner) -> climb -> fly (to a cluster / flag, loiters there) <-> attack
//   (circles the target at ~50 m, nose on it or side-on for the door gun, fires cannon + rockets) -> return -> land -> out.
// Writes only v.input and calls v.fireCannon / v.fireRocket (same code as the player). Gunner: bot-gunner.js.
import * as THREE from 'three';
import { CANNON } from './consts.js';
import { clamp, surfaceAhead, blockedAhead, holdHeight, descend, orbitVelocity, flyTo } from './bot-fly.js';
import { acquire, targetPoint, targetAlive, friendlyNear, pickGoal } from './bot-target.js';

export const heliStats = { cannon: 0, rockets: 0, door: 0, launches: 0, landings: 0, attacks: 0 };
const CRUISE = 30, CRUISE_ALT = 32, ATTACK_ALT = 26, R_FRONT = 52, R_SIDE = 46, SORTIE = 150;
const _t = new THREE.Vector3(), _m = new THREE.Vector3(), _d = new THREE.Vector3(), _g = { x: 0, z: 0, kind: '' };

/** Fresh pilot state for a sortie from the parking spot. */
export function newHeliDrive(v, gx, gz, now) {
  return {
    heli: true, kind: 'heli', gx, gz, state: 'spin', stateT: now, t0: now, sortie: SORTIE * (0.8 + Math.random() * 0.5),
    tgt: null, seenT: -99, lockT: 0, scanT: 0, goalT: 0, goalKind: '', dir: Math.random() < 0.5 ? 1 : -1, dirT: 0,
    side: false, sideT: 0, surf: 0, surfT: 0, upT: 0, avoid: 0, avoidSign: 1, landT: 0,
    burstLeft: 0, burstPause: 0, salvo: 0, rocketPause: 0, biasX: 0, biasY: 0, biasZ: 0, biasT: 0,
  };
}

function go(h, state, now) { h.state = state; h.stateT = now; }

/** Terrain / roof height under the flight path and a side step when something solid is ahead (every 0.25 s). */
function sense(ctx, v, h, now) {
  if (now < h.surfT) return;
  h.surfT = now + 0.25;
  const sp = v.speed, vel = v.body.velocity;
  const hx = sp > 2.5 ? vel.x / sp : -Math.sin(v.yaw), hz = sp > 2.5 ? vel.z / sp : -Math.cos(v.yaw);
  h.surf = surfaceAhead(ctx, v, hx, hz, Math.min(75, 30 + sp * 1.4));
  if (sp > 4 && blockedAhead(ctx, v, hx, hz, 28 + sp * 1.4)) {
    h.upT = now + 3; h.avoid = now + 1.6;
    const l = !blockedAhead(ctx, v, hx * Math.cos(1) - hz * Math.sin(1), hx * Math.sin(1) + hz * Math.cos(1), 40);
    h.avoidSign = l ? 1 : -1;
  }
}

function heading(h, now) { return now < h.avoid ? h.avoidSign * 1.1 : 0; }
const altitude = (ctx, v, h, base, now) => holdHeight(v, h.surf + base + (now < h.upT ? 25 : 0), ctx);

function lookForTarget(ctx, S, bot, v, h, now) {
  if (now < h.scanT) return;
  h.scanT = now + 0.35;
  const n = acquire(ctx, S, bot, v, h.tgt);
  if (!n) return;
  const same = h.tgt && (n.actor ? n.actor === h.tgt.actor : n.veh === h.tgt.veh);
  if (!same) h.lockT = now + bot.diff.reaction * (0.7 + Math.random() * 0.5);
  h.tgt = n; h.seenT = now;
}

function goHome(h, now) { h.tgt = null; go(h, 'return', now); }

/** Fire cannon / rockets when the nose is on the target. `tp` = (biased) aim point. */
function shoot(ctx, bot, v, h, tp, dist, now, dt) {
  v.local(CANNON.muzzle, _m);
  _d.copy(tp).sub(_m).normalize();
  const err = Math.acos(clamp(v._fwdV.dot(_d), -1, 1));
  const veh = !!h.tgt.veh;
  if (h.burstPause > 0) h.burstPause -= dt;
  else if (dist < 170 && err < 0.03 + 1.3 / Math.max(dist, 30)) {
    if (h.burstLeft <= 0) h.burstLeft = Math.max(6, Math.round(bot.diff.burst * 2.5 * (0.6 + Math.random() * 0.8)));
    if (v.fireCannon(bot)) {
      heliStats.cannon++; h.burstLeft--;
      if (h.burstLeft <= 0) h.burstPause = 0.5 + (1 - bot.diff.accuracy) * 1.2;
    }
  }
  if (h.salvo > 0 && err > 0.09) { h.salvo = 0; h.rocketPause = now + 1.5; }
  if (h.salvo <= 0 && now >= h.rocketPause && err < 0.05 && dist > 38 && dist < 165 && v.rocketCount >= 2
      && !friendlyNear(ctx, bot, tp.x, tp.z, 11)) h.salvo = veh ? 4 : 2;
  if (h.salvo > 0 && v.fireRocket(bot)) {
    heliStats.rockets++; h.salvo--;
    if (h.salvo <= 0) h.rocketPause = now + (veh ? 3.5 : 5);
  }
}

function attack(ctx, S, bot, v, h, now, dt) {
  lookForTarget(ctx, S, bot, v, h, now);
  if (!h.tgt || !targetAlive(h.tgt) || now - h.seenT > 3.5) { h.tgt = null; h.goalT = 0; go(h, 'fly', now); return; }
  const p = v.body.position, i = v.input;
  targetPoint(h.tgt, _t);
  if (now > h.biasT) {                                                       // aiming error from the difficulty
    h.biasT = now + 0.45;
    const k = (1 - bot.diff.accuracy) * 0.03 * Math.hypot(_t.x - p.x, _t.z - p.z);
    h.biasX = (Math.random() * 2 - 1) * k; h.biasZ = (Math.random() * 2 - 1) * k; h.biasY = (Math.random() * 2 - 1) * k * 0.5;
  }
  _t.x += h.biasX; _t.z += h.biasZ; _t.y += h.biasY;
  const dx = _t.x - p.x, dz = _t.z - p.z, dist = Math.hypot(dx, dz), b = Math.atan2(-dx, -dz);
  if (now > h.sideT) { h.side = !h.side && !!v.passenger && v.passenger.alive; h.sideT = now + (h.side ? 5 : 7); }   // gun phase / cannon phase
  if (now > h.dirT) { h.dirT = now + 6 + Math.random() * 4; h.dir = -h.dir; }
  orbitVelocity(v, _t.x, _t.z, h.side ? R_SIDE : R_FRONT, 14, h.side ? 1 : h.dir);
  altitude(ctx, v, h, ATTACK_ALT, now);
  if (h.side) { i.yawCmd = b + Math.PI / 2; i.pitchCmd = 0; return; }
  i.yawCmd = b;
  i.pitchCmd = clamp(Math.atan2(_t.y - (p.y - 0.5), Math.max(dist, 1)), -0.55, 0.3);
  if (now >= h.lockT) shoot(ctx, bot, v, h, _t, Math.hypot(dist, _t.y - p.y), now, dt);
}

function fly(ctx, S, bot, v, h, now) {
  const p = v.body.position;
  if (now > h.goalT) {
    pickGoal(ctx, S, bot, v, _g);
    h.gx = _g.x; h.gz = _g.z; h.goalKind = _g.kind; h.goalT = now + 6;
    if (_g.kind === 'home') { goHome(h, now); return; }
  }
  lookForTarget(ctx, S, bot, v, h, now);
  if (h.tgt && now - h.seenT < 0.5) { heliStats.attacks++; h.sideT = 0; go(h, 'attack', now); return; }
  altitude(ctx, v, h, CRUISE_ALT, now);
  const dist = Math.hypot(h.gx - p.x, h.gz - p.z);
  if (dist > 48) { flyTo(v, h.gx, h.gz, CRUISE, heading(h, now)); return; }
  const ux = (h.gx - p.x) / Math.max(dist, 1), uz = (h.gz - p.z) / Math.max(dist, 1);     // loiter: circle the goal
  orbitVelocity(v, h.gx, h.gz, 40, 13, h.dir);
  v.input.yawCmd = Math.atan2(-(uz * h.dir), -(-ux * h.dir));
}

/** One frame of piloting. `leave(bot)` = shared eject. Does nothing while the machine falls. */
export function heliPilotStep(ctx, S, bot, v, dt, leave) {
  bot.hasLook = false; bot.wantFire = false; bot.wantSpeed = 0; bot.yaw = v.yaw; bot.pitch = 0;
  if (v.dead) return;
  const h = bot.drive, now = ctx.time, i = v.input;
  i.throttle = 0; i.steer = 0; i.climb = 0;
  sense(ctx, v, h, now);
  if (v.missileWarning && !v.grounded && v.popFlares(bot)) heliStats.flares = (heliStats.flares || 0) + 1;   // E10: flares when a missile comes
  const air = h.state !== 'spin' && h.state !== 'return' && h.state !== 'land';
  if (air && h.state !== 'climb' && (v.landOrder || now - h.t0 > h.sortie || v.hp < v.maxHp * 0.3)) goHome(h, now);
  switch (h.state) {
    case 'spin': {
      const wait = v.passenger ? 0 : v.reservedPass ? 14 : 5;
      if (v.rotor >= 0.95 && now - h.stateT > wait) { h.t0 = now; heliStats.launches++; go(h, 'climb', now); }
      break;
    }
    case 'climb':
      i.climb = 1; i.yawCmd = v.yaw;
      if (v.agl > 10) holdHeight(v, h.surf + CRUISE_ALT, ctx);
      if (v.agl > 16) go(h, 'fly', now);
      break;
    case 'attack': attack(ctx, S, bot, v, h, now, dt); break;
    case 'fly': fly(ctx, S, bot, v, h, now); break;
    case 'return': {
      altitude(ctx, v, h, CRUISE_ALT, now);
      if (flyTo(v, v.spot.x, v.spot.z, 26, heading(h, now)) < 14) go(h, 'land', now);
      break;
    }
    case 'land': {
      const dist = flyTo(v, v.spot.x, v.spot.z, 5);
      if (dist > 20) { h.landT = 0; go(h, 'return', now); break; }
      if (descend(v)) {
        if (!h.landT) h.landT = now;
        if (now - h.landT > 1.5) { v.crewCd = now + 45; v.landOrder = false; heliStats.landings++; leave(bot); }
      }
      break;
    }
  }
}
