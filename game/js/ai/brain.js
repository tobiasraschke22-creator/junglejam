// Bot decision making: combat, cover, hunting, retreat, shooting and grenades.
import * as THREE from 'three';
import { WEAPONS } from '../config.js';
import { SPAWNS } from '../world/layout.js';
import { updatePerception } from './perception.js';
import { navTo, setWant, lookAtPoint, WALK, SPRINT } from './move.js';
import { patrol, investigate, hold, elevatedY } from './goals.js';
import { findCover, lobVelocity } from './tactics.js';
import { rpgPick, rpgStep, rocketReady } from './rpg.js';
import { jeepDodge, dodgeStep, jeepGrenade } from './vehicles.js';

const _from = new THREE.Vector3(), _to = new THREE.Vector3();
const _free = { x: 0, z: 0 };
const lerp = (a, b, t) => a + (b - a) * t;

export function think(bot, dt, S) {
  const D = bot.diff, now = S.time;
  bot.wantSpeed = 0; bot.wantCrouch = false; bot.wantFire = false; bot.hasLook = false; bot.aimRaised = 0.3;
  updatePerception(bot, dt, S);

  let e = bot.target;
  if (e && !e.alive) { bot.target = null; e = null; bot.huntUntil = 0; bot.cs = 0; }
  const seen = !!e && now - bot.targetSeenT < 0.55;
  const clear = !!e && now - bot.targetSeenT < 0.3;       // line of sight confirmed very recently
  let peekTarget = null;                                  // realism: lean toward this enemy while peeking from cover

  if (bot.throwT >= 0) {
    lookAtPoint(bot, bot.tgx, bot.tgy, bot.tgz);
    bot.aimRaised = 0.2;
  } else if (jeepDodge(bot, S, dt)) {
    dodgeStep(bot);                                               // enemy jeep about to run us over: sidestep
  } else if (S.hazards.threatFor(bot)) {
    S.hazards.flee(bot, S.hazards.threatFor(bot));                // live enemy grenade nearby: run
  } else if (bot.barrelC && S.hazards.barrelStep(bot, dt)) {
    // shooting an explosive barrel next to enemies
  } else if (bot.rpgT > 0) {
    rpgStep(bot, S, dt);                                          // raising / aiming the launcher
  } else if (e && bot.cs > 0 && now < bot.huntUntil + 2) {
    coverStep(bot, e, seen, dt, S);
    if (bot.cs === 3) peekTarget = e;
  } else if (bot.retreatUntil > now && !(seen && distTo(bot, e) < 13)) {
    retreat(bot, e, seen, dt, S);
  } else if (!seen && S.ctx.classes && S.ctx.classes.botStep(bot, dt, S)) {
    // class duty: medic walking to / reviving a downed team mate
  } else if (seen) {
    combat(bot, e, dt, S);
  } else if (e && now < bot.huntUntil) {
    hunt(bot, dt, S);
  } else {
    if (e) { bot.target = null; bot.cs = 0; }
    if (bot.reloadT <= 0 && bot.mags[bot.weapon] < WEAPONS[bot.weapon].mag * 0.6) bot.startReload();
    if (bot.role === 'sniper' && bot.weapon === 'pistol') bot.switchWeapon('sniper');
    if (now - bot.alertT < 7 && bot.holdT <= 0 && !(S.objective && bot.objRole !== 'roam' && S.objective.dist(bot) > 30)) investigate(bot, dt, S);
    else patrol(bot, dt, S);
  }

  leanBot(bot, peekTarget, dt, S);                        // lean out while peeking, back in otherwise

  if (!bot.barrelC && now > bot.barrelCheckT && bot.reloadT <= 0 && bot.throwT < 0) {
    bot.barrelCheckT = now + 0.6 + Math.random() * 0.4;
    const c = S.hazards.pickBarrel(bot);
    if (c) { bot.barrelC = c; bot.barrelUntil = now + 2.5; bot.fireAfter = Math.max(bot.fireAfter, now + D.reaction * 0.5); }
  }
  if (bot.rpgRole && bot.rockets > 0 && bot.rpgT <= 0 && now > bot.rpgCd && now > bot.rpgCheckT && bot.throwT < 0 && bot.cs === 0 && rocketReady(S)) {
    bot.rpgCheckT = now + 0.7 + Math.random() * 0.4;
    rpgPick(bot, S);
  }
  if (D.grenades && !jeepGrenade(bot, S)) tryGrenade(bot, S, dt);
  shoot(bot, e, clear, dt, S);
  updateBias(bot, dt);
}

function distTo(bot, e) {
  return e ? Math.hypot(e.position.x - bot.position.x, e.position.z - bot.position.z) : 999;
}

// ------------------------------------------------------------------ aiming
function aimAt(bot, e, dist) {
  const D = bot.diff;
  let frac = 0.46 + 0.14 * D.accuracy;
  if (bot.seePoint === 1) frac = 0.9;
  if (e.vehicle) frac = 0.82;                       // seated driver: aim at head / shoulders above the hull
  lookAtPoint(bot, e.position.x, e.position.y + e.height * frac, e.position.z);
  bot.aimRaised = 1;
}

function updateBias(bot, dt) {
  bot.biasT -= dt;
  if (bot.biasT > 0) return;
  bot.biasT = 0.16 + Math.random() * 0.18;
  const D = bot.diff;
  const sn = bot.weapon === 'sniper';
  const base = lerp(0.11, 0.0055, Math.min(1, D.accuracy)) * (sn ? 0.5 : 1);
  const hsp = Math.hypot(bot.velocity.x, bot.velocity.z);
  const tg = bot.target;
  const kind = (D.accuracy < 0.3 ? 2.1 : D.accuracy < 0.5 ? 1.25 : D.accuracy < 0.7 ? 1.05 : 1) * (tg && tg.isPlayer ? (D.accuracy < 0.3 ? 1.4 : D.accuracy < 0.5 ? 1.2 : 1) : 1);   // easy bots are sloppy, and gentle with the human
  let s = kind * base * (hsp > 1.5 ? (sn ? 2.4 : 1.35) : 1) * (tg && Math.hypot(tg.velocity.x, tg.velocity.z) > 2 ? (sn ? 2.0 : 1) : 1) * (1 + 0.9 * Math.exp(-bot.trackT / 0.9)) * (bot.crouching ? 0.75 : 1);
  bot.sigma = s;
  bot.aimBiasY = (Math.random() * 2 - 1) * s;
  bot.aimBiasP = (Math.random() * 2 - 1) * s * 0.7;
}

function shoot(bot, e, seen, dt, S) {
  if (!bot.wantFire || !e || !seen || !bot.alive) return;
  const D = bot.diff, now = S.time;
  if (now < bot.fireAfter) return;
  const dist = distTo(bot, e);
  if (bot.role === 'sniper') {
    if (dist < 13 && bot.weapon === 'sniper') { bot.switchWeapon('pistol'); return; }
    if (dist > 22 && bot.weapon === 'pistol') { bot.switchWeapon('sniper'); return; }
  }
  const range = bot.weapon === 'sniper' ? D.viewDist * 1.5 : bot.weapon === 'pistol' ? 40 : Math.min(D.viewDist * 1.1, 95, WEAPONS[bot.weapon].range * 0.9);
  if (dist > range) return;
  if (!bot.canFire()) return;
  const thresh = bot.weapon === 'sniper' ? 0.02 : 0.015 + 1.0 / Math.max(dist, 5) + 0.4 * (bot.sigma || 0.03);
  if (bot.turnErr > thresh) return;
  // do not shoot into walls / trees: re-check the line to the aim point every ~0.1 s
  if (now > bot.losCheckT) {
    bot.losCheckT = now + 0.1;
    bot.eyePosition(_from);
    _to.set(bot.lookX, bot.lookY, bot.lookZ);
    bot.losOk = S.ctx.physics.lineOfSight(_from, _to);
    const w = S.ctx.world;
    if (bot.losOk && w && typeof w.foliageBetween === 'function' && w.foliageBetween(_from, _to) > 0.5) bot.losOk = false;   // cannot see through dense bushes
  }
  if (!bot.losOk) return;
  if (bot.weapon === 'sniper' && bot.trackT < 0.3 + D.reaction * 0.8) return;
  if (bot.burstPause > 0) { bot.burstPause -= dt; return; }
  if (bot.burstLeft <= 0) {
    bot.burstLeft = WEAPONS[bot.weapon].auto ? Math.max(2, Math.round(D.burst * (0.6 + Math.random() * 0.8))) : bot.weapon === 'pistol' ? 2 : 1;
  }
  bot.fire(bot.sigma || 0.03);
  bot.burstLeft--;
  if (bot.weapon === 'sniper') { bot.fireAfter = now + 0.9 + Math.random() * 1.0; bot.trackT = 0; }
  if (bot.burstLeft <= 0) bot.burstPause = (0.12 + (1 - D.accuracy) * 0.75) * (0.7 + Math.random() * 0.6);
}

// ------------------------------------------------------------------ combat
function combat(bot, e, dt, S) {
  const D = bot.diff, now = S.time;
  const dx = e.position.x - bot.position.x, dz = e.position.z - bot.position.z;
  const dist = Math.hypot(dx, dz) || 1;
  aimAt(bot, e, dist);
  bot.wantFire = true;
  bot.trackT += dt;

  if (bot.role === 'sniper') {
    bot.wantCrouch = dist > 18;
    if (S.time - bot.lastHitT < 1.0 && bot.health < 70 && now > bot.retreatCd) startRetreat(bot, S, true);
    return;
  }
  // low health -> run away; hurt / empty -> cover
  if (bot.health < 32 && D.accuracy > 0.3 && now > bot.retreatCd) { startRetreat(bot, S, false); return; }
  if (bot.cs === 0 && now > bot.coverCd && now > bot.coverCheckT) {
    bot.coverCheckT = now + 0.4;
    const use = Math.min(1, Math.max(0, (D.accuracy - 0.15) * 1.5));
    const hurt = now - bot.lastHitT < 2 && Math.random() < use * 0.6;
    const lowAmmo = bot.mags[bot.weapon] < 7 && Math.random() < use;
    if (hurt || lowAmmo) {
      const spot = findCover(bot, e.position, S);
      if (spot) {
        bot.cs = 1; bot.csT = 0; bot.cx = spot.x; bot.cz = spot.z; bot.cycles = 0;
        bot.firePosX = bot.position.x; bot.firePosZ = bot.position.z;
        return;
      }
      bot.coverCd = now + 2.5;
    }
  }
  // enemy on a roof / temple top: some bots climb toward him (path via stairs) while shooting what they can see
  const ey = elevatedY(S, e.position.x, e.position.y, e.position.z);
  if (ey !== undefined && ey - bot.position.y > 2 && bot.aggr > 0.35 && now > bot.climbCd) {
    if (navTo(bot, e.position.x, e.position.z, WALK * 1.15, S, 6, true, ey)) bot.climbCd = now + 4;
    else return;
  }
  // strafe + range keeping
  bot.strafeT -= dt;
  if (bot.strafeT <= 0 || (bot.hitWall && bot.strafeDir !== 0 && bot.strafeFlipT < now - 0.4)) {
    if (bot.hitWall) { bot.strafeDir = -bot.strafeDir || 1; bot.strafeFlipT = now; }
    else {
      bot.strafeDir = Math.random() < D.strafe ? (Math.random() < 0.5 ? -1 : 1) : 0;
      bot.combatCrouch = bot.strafeDir === 0 && Math.random() < 0.1 + 0.45 * D.accuracy;
    }
    bot.strafeT = 0.5 + Math.random() * 1.1;
  }
  const far = 28 + bot.aggr * 18, near = 6;
  const approach = dist > far ? 1 : dist < near ? -1 : 0;
  const fx = dx / dist, fz = dz / dist;
  const rx = -fz, rz = fx;
  let mx = rx * bot.strafeDir * 0.9 + fx * approach, mz = rz * bot.strafeDir * 0.9 + fz * approach;
  const bn = S.hazards.barrelNear(bot, 4.5);                       // do not stand next to an explosive barrel in a fight
  if (bn) { const ax = bot.position.x - bn.cx, az = bot.position.z - bn.cz, al = Math.hypot(ax, az) || 1; mx += (ax / al) * 1.6; mz += (az / al) * 1.6; }
  const ml = Math.hypot(mx, mz);
  const settle = D.accuracy > 0.6 && dist > 25 && now - bot.lastFiredAt < 0.3 && approach <= 0;   // stop to shoot at range
  if (ml > 0.05 && !settle) setWant(bot, mx / ml, mz / ml, approach > 0 ? WALK : WALK * (0.5 + 0.5 * D.strafe));
  else if (!settle) bot.wantCrouch = bot.combatCrouch;
}

// ------------------------------------------------------------------ cover
/** Realism: bots lean out toward the enemy while peeking from cover, back in otherwise. */
function leanBot(bot, e, dt, S) {
  if (S.ctx.settings.realism !== 'tactical') return;
  const lo = bot.leanOffset, rx = Math.cos(bot.yaw), rz = -Math.sin(bot.yaw);
  let k = 0;
  if (e) k = Math.sign((e.position.x - bot.position.x) * rx + (e.position.z - bot.position.z) * rz) * 0.4;
  const a = Math.min(1, dt * 6);
  lo.x += (rx * k - lo.x) * a; lo.z += (rz * k - lo.z) * a;
}

function coverStep(bot, e, seen, dt, S) {
  const D = bot.diff, now = S.time;
  bot.csT += dt;
  bot.aimRaised = 1;
  if (bot.cs === 1) {                                       // run to cover
    if (seen) lookAtPoint(bot, e.position.x, e.position.y + 1.2, e.position.z);
    const arrived = navTo(bot, bot.cx, bot.cz, SPRINT, S, 1.0);
    if (arrived || bot.csT > 6 || bot.pathFail) {
      bot.cs = 2; bot.csT = 0;
      bot.waitT = (0.8 + Math.random() * 1.4) * (1.3 - Math.min(1, D.accuracy) * 0.6);
      if (bot.pathFail) { bot.pathFail = false; bot.hasGoal = false; }
    }
    return;
  }
  if (bot.cs === 2) {                                       // hidden, crouched, reloading
    bot.wantCrouch = true;
    bot.wantSpeed = 0;
    lookAtPoint(bot, e.position.x, e.position.y + 1.2, e.position.z);
    if (bot.reloadT <= 0 && bot.mags[bot.weapon] < WEAPONS[bot.weapon].mag * 0.8) bot.startReload();
    bot.waitT -= dt;
    if (bot.waitT <= 0 && bot.reloadT <= 0) {
      bot.cs = 3; bot.csT = 0; bot.peekT = 1.0 + Math.random() * 1.4; bot.noSeeT = 0;
    }
    return;
  }
  // peek and shoot
  bot.wantCrouch = false;
  bot.wantSpeed = 0;
  lookAtPoint(bot, e.position.x, e.position.y + e.height * 0.6, e.position.z);
  if (seen) { bot.wantFire = true; bot.noSeeT = 0; bot.trackT += dt; }
  else bot.noSeeT += dt;
  if (bot.noSeeT > 0.9) { bot.cs = 0; bot.coverCd = now + 1.5; return; }       // cannot see him from here -> hunt
  if (bot.csT > bot.peekT) {
    bot.cycles++;
    if (bot.cycles >= 2 + (D.accuracy > 0.7 ? 1 : 0) || bot.health > 70 && bot.cycles >= 2) { bot.cs = 0; bot.coverCd = now + 3.5; return; }
    bot.cs = 2; bot.csT = 0; bot.waitT = 0.5 + Math.random() * 1.0;
  }
}

// ------------------------------------------------------------------ retreat / hunt
function startRetreat(bot, S, toNest) {
  const now = S.time;
  bot.retreatUntil = now + 5 + Math.random() * 3;
  bot.retreatCd = now + 18;
  const base = SPAWNS[bot.team][0];
  let x, z;
  if (toNest && S.sniperSpots[bot.team]?.length) {
    const s = S.sniperSpots[bot.team][Math.floor(Math.random() * S.sniperSpots[bot.team].length)];
    x = s.x; z = s.z;
  } else {
    x = bot.position.x + (base.x - bot.position.x) * 0.4 + (Math.random() - 0.5) * 12;
    z = bot.position.z + (base.z - bot.position.z) * 0.4;
  }
  if (S.nav.nearestFree(x, z, _free, 6)) { x = _free.x; z = _free.z; }
  bot.retreatX = x; bot.retreatZ = z;
  bot.cs = 0;
}

function retreat(bot, e, seen, dt, S) {
  bot.aimRaised = 0.7;
  const arrived = navTo(bot, bot.retreatX, bot.retreatZ, SPRINT, S, 2.5);
  if (bot.pathFail) { bot.pathFail = false; bot.retreatUntil = 0; }
  if (arrived) {
    bot.wantCrouch = true; bot.wantSpeed = 0;
    if (e) lookAtPoint(bot, e.position.x, e.position.y + 1.2, e.position.z);
    if (bot.reloadT <= 0 && bot.mags[bot.weapon] < WEAPONS[bot.weapon].mag) bot.startReload();
    if (seen) { bot.wantFire = true; aimAt(bot, e, 0); }
  }
}

function hunt(bot, dt, S) {
  const D = bot.diff, now = S.time;
  bot.aimRaised = 1;
  if (S.objective && bot.objRole !== 'roam' && S.objective.dist(bot) > 38) { bot.huntUntil = 0; bot.target = null; return; }   // stay near the objective
  const lk = bot.lastKnown;
  const dist = Math.hypot(lk.x - bot.position.x, lk.z - bot.position.z);
  const ey = elevatedY(S, lk.x, lk.y, lk.z);
  if (dist < 7 && now - bot.lastKnownT > 1.5 && (ey === undefined || Math.abs(bot.position.y - ey) < 3 || bot.pathPartial)) {   // reached the spot, enemy gone: look around
    bot.huntUntil = 0; bot.target = null; bot.holdT = 1.5 + Math.random() * 1.5;
    bot.holdYaw = Math.atan2(-(lk.x - bot.position.x), -(lk.z - bot.position.z));
    bot.holdCrouch = false;
    return;
  }
  const speed = D.reaction < 0.4 ? SPRINT * 0.8 : WALK;
  navTo(bot, lk.x, lk.z, speed, S, 5, false, ey);
  if (bot.pathFail) { bot.pathFail = false; bot.huntUntil = 0; }
}

// ---------------------------------------------------------------- grenades
function tryGrenade(bot, S, dt) {
  const D = bot.diff, now = S.time;
  if (bot.role === 'sniper' || bot.grenades <= 0 || bot.throwT >= 0 || bot.reloadT > 0 || now < bot.grenadeCd || !bot.target) return;
  if (now < bot.grenadeCheckT) return;
  bot.grenadeCheckT = now + 0.5;
  const lost = now - bot.targetSeenT;
  if (lost < 0.7 || lost > 9) return;
  const lk = bot.lastKnown;
  const dist = Math.hypot(lk.x - bot.position.x, lk.z - bot.position.z);
  if (dist < 10 || dist > 32) return;
  const chance = D.accuracy > 0.75 ? 0.7 : D.accuracy > 0.55 ? 0.4 : 0.2;
  if (Math.random() > chance) return;
  bot.eyePosition(_from);
  _to.set(lk.x, S.ctx.physics.heightAt(lk.x, lk.z) + 0.3, lk.z);
  const g = S.ctx.weapons.grenadeGravity ?? 15;
  const v = lobVelocity(S, _from, _to, g);
  if (!v) { bot.grenadeCheckT = now + 1.5; return; }
  bot.pendingThrow = v;
  bot.tgx = lk.x; bot.tgy = _from.y; bot.tgz = lk.z;
  bot.throwT = 0;
  bot.yaw = Math.atan2(-(lk.x - bot.position.x), -(lk.z - bot.position.z));     // face the throw
  bot.body.startThrow();
  bot.grenadeCd = now + (D.accuracy > 0.75 ? 12 : D.accuracy > 0.55 ? 20 : 40) + Math.random() * 6;
}

export { hold };
