// Bot decision making: combat, cover, hunting, retreat, shooting and grenades.
import { proneStep } from './prone.js';
import * as THREE from 'three';
import { MAP, WEAPONS } from '../config.js';
import { updatePerception } from './perception.js';
import { navTo, setWant, lookAtPoint, WALK, SPRINT } from './move.js';
import { patrol, investigate, hold, elevatedY } from './goals.js';
import { findCover } from './tactics.js';
import { freeCover } from './goals-free.js';
import { rpgPick, rpgStep, rocketReady } from './rpg.js';
import { jeepDodge, dodgeStep, jeepGrenade } from './vehicles.js';
import { aimAt, distTo } from './brain-aim.js';
import { coverStep, startRetreat, retreat, hunt, tryGrenade } from './brain-cover.js';
import { aimFactor } from './personality.js';

const _from = new THREE.Vector3(), _to = new THREE.Vector3();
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
  } else if (bot.carrying && S.capBots && S.capBots.carry(bot, dt)) {
    // Gefangennahme: carrying a prisoner to the own base (ai/capture-bot.js)
  } else if (e && bot.cs > 0 && now < bot.huntUntil + 2) {
    coverStep(bot, e, seen, dt, S);
    if (bot.cs === 3) peekTarget = e;
  } else if (bot.retreatUntil > now && !(seen && distTo(bot, e) < 13)) {
    retreat(bot, e, seen, dt, S);
  } else if (!seen && S.ctx.classes && S.ctx.classes.botStep(bot, dt, S)) {
    // class duty: medic walking to / reviving a downed team mate
  } else if (!seen && S.capBots && S.capBots.step(bot, dt)) {
    // Gefangennahme: fetching a fallen enemy, escorting or hunting a carrier (ai/capture-bot.js)
  } else if (seen) {
    combat(bot, e, dt, S);
  } else if (e && now < bot.huntUntil) {
    hunt(bot, dt, S);
  } else {
    if (e) { bot.target = null; bot.cs = 0; }
    if (bot.reloadT <= 0 && bot.mags[bot.weapon] < WEAPONS[bot.weapon].mag * 0.6) bot.startReload();
    if (bot.role === 'sniper' && bot.weapon === 'pistol') bot.switchWeapon('sniper');
    bot.objFar = !!S.objective && bot.objRole !== 'roam' && S.objective.dist(bot) > (bot.objFar ? 20 : 30);   // mit Spielraum, sonst pendelt der Bot an der 30-m-Grenze zwischen zwei Zielen
    if (now - bot.alertT < 7 && bot.holdT <= 0 && !bot.objFar) investigate(bot, dt, S);
    else patrol(bot, dt, S);
  }

  proneStep(bot, e, seen, S);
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

export function updateBias(bot, dt) {
  bot.biasT -= dt;
  if (bot.biasT > 0) return;
  bot.biasT = 0.16 + Math.random() * 0.18;
  const D = bot.diff;
  const sn = bot.weapon === 'sniper';
  const base = lerp(0.11, 0.0055, Math.min(1, D.accuracy)) * (sn ? 0.5 : 1);
  const hsp = Math.hypot(bot.velocity.x, bot.velocity.z);
  const tg = bot.target;
  const kind = (D.accuracy < 0.3 ? 2.1 : D.accuracy < 0.5 ? 1.25 : D.accuracy < 0.7 ? 1.05 : 1) * (tg && tg.isPlayer ? (D.accuracy < 0.3 ? 1.4 : D.accuracy < 0.5 ? 1.2 : 1) : 1);   // easy bots are sloppy, and gentle with the human
  let s = aimFactor(bot.persona) * kind * base * (hsp > 1.5 ? (sn ? 2.4 : 1.35) : 1) * (tg && Math.hypot(tg.velocity.x, tg.velocity.z) > 2 ? (sn ? 2.0 : 1) : 1) * (bot.lying ? 0.75 : 1) * (1 + 0.9 * Math.exp(-bot.trackT / 0.9)) * (bot.crouching ? 0.75 : 1);
  const fd = tg && D.farAim !== undefined && D.farAim < 1 ? Math.hypot(tg.position.x - bot.position.x, tg.position.z - bot.position.z) : 0;
  if (fd > 40) s *= lerp(1, D.farAim, Math.min(1, (fd - 40) / 35));   // better aim at range on hard / elite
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
  if (dist > range * (bot.weapon === 'sniper' ? 1 : Math.min(1, bot.persona.engage))) return;   // Persönlichkeit: Draufgänger schießen erst auf kurze Distanz (sie laufen vorher heran)
  if (!bot.canFire()) return;
  const thresh = bot.weapon === 'sniper' ? 0.02 : 0.015 + 1.0 / Math.max(dist, 5) + 0.4 * (bot.sigma || 0.03);
  if (bot.turnErr > thresh) return;
  // do not shoot into walls / trees: re-check the line to the aim point every ~0.1 s
  if (now > bot.losCheckT) {
    bot.losCheckT = now + (S.lod ? S.lod.shotLos(bot) : 0.1);   // Bauplan 19 E2: fernere Stufen prüfen seltener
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
  const P = bot.persona;                                             // Persönlichkeit (ai/personality.js)
  if (bot.health < P.retreatHp && D.accuracy > 0.3 && now > bot.retreatCd) { startRetreat(bot, S, false); return; }
  if (bot.cs === 0 && now > bot.coverCd && now > bot.coverCheckT) {
    bot.coverCheckT = now + 0.4;
    const use = Math.min(1, Math.max(0, (D.accuracy - 0.15) * 1.5 * P.cover));
    const hurt = now - bot.lastHitT < 2 && Math.random() < use * 0.6;
    const lowAmmo = bot.mags[bot.weapon] < 7 && Math.random() < use;
    const hot = !!S.memory && S.memory.danger(bot.team, bot.position.x, bot.position.z) > 1.5 && Math.random() < use * 0.5;   // standing where we keep losing people
    const early = P.pre > 0 && Math.random() < P.pre;                 // Vorsichtige suchen Deckung schon vor dem ersten Treffer
    if (hurt || lowAmmo || hot || early) {
      let spot = findCover(bot, e.position, S);
      const M = S.memory;                                  // E3/E4: no cover found, or it lies where we keep losing people -> free point off the route
      if (M && (!spot || M.danger(bot.team, spot.x, spot.z) + M.presence(bot.team, spot.x, spot.z) > 1)) spot = freeCover(bot, e.position, S) || spot;
      if (spot) {
        bot.cs = 1; bot.csT = 0; bot.cx = spot.x; bot.cz = spot.z; bot.cycles = 0; bot.cfree = !!spot.free;
        bot.firePosX = bot.position.x; bot.firePosZ = bot.position.z;
        return;
      }
      bot.coverCd = now + 2.5;
    }
  }
  S.team.call(bot, e, dist);
  if (S.posts && S.posts.holding(bot, e)) return;                  // at an upper-floor post: keep it, shoot from the window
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
  const far = (28 + bot.aggr * 18) * P.engage, near = P.keep;
  const approach = dist > far ? Math.min(1, P.rush) : dist < near ? -1 : 0;
  const fx = dx / dist, fz = dz / dist;
  const rx = -fz, rz = fx;
  let mx = rx * bot.strafeDir * 0.9 + fx * approach, mz = rz * bot.strafeDir * 0.9 + fz * approach;
  const bn = S.hazards.barrelNear(bot, 4.5);                       // do not stand next to an explosive barrel in a fight
  if (bn) { const ax = bot.position.x - bn.cx, az = bot.position.z - bn.cz, al = Math.hypot(ax, az) || 1; mx += (ax / al) * 1.6; mz += (az / al) * 1.6; }
  const sp = bot.sabTask && S.objective && S.objective.sab.push(bot);   // Frontlinie: Sprengziel-Bots rücken im Gefecht zum Ziel vor (ai/objective-sab.js)
  if (sp) { mx = mx * 0.35 + sp.x; mz = mz * 0.35 + sp.z; }
  const ml = Math.hypot(mx, mz);
  const settle = !sp && D.accuracy > 0.6 && dist > 25 && now - bot.lastFiredAt < 0.3 && approach <= 0;   // stop to shoot at range
  const px = bot.position.x, pz = bot.position.z, deep = MAP.waterLevel - 1.2, ph = S.ctx.physics;      // im Gefecht nicht rückwärts in Kanal oder Fluss laufen (auf Brücken gilt das nicht)
  if (ml > 0.05 && ph.heightAt(px + mx / ml * 1.6, pz + mz / ml * 1.6) < deep && bot.position.y > deep && bot.position.y - ph.heightAt(px, pz) < 0.6) { bot.strafeDir = -bot.strafeDir; bot.wantCrouch = bot.combatCrouch; }
  else if (ml > 0.05 && !settle) setWant(bot, mx / ml, mz / ml, approach > 0 ? (P.rush >= 1.3 ? SPRINT * 0.92 : WALK * (0.6 + 0.4 * P.rush)) : WALK * (0.5 + 0.5 * D.strafe));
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

export { hold };
