// Bot brain, part 2: cover cycle (run, hide + reload, peek + shoot), retreat, hunting the last known position,
// grenade throws. Called from think() in brain.js.
import * as THREE from 'three';
import { WEAPONS } from '../config.js';
import { SPAWNS } from '../world/layout.js';
import { navTo, lookAtPoint, WALK, SPRINT } from './move.js';
import { elevatedY } from './goals.js';
import { lobVelocity } from './tactics.js';
import { aimAt } from './brain-aim.js';
import { huntFree } from './goals-free.js';
import { navToLocal } from './move-free.js';

const _from = new THREE.Vector3(), _to = new THREE.Vector3();
const _free = { x: 0, z: 0 };

export function coverStep(bot, e, seen, dt, S) {
  const D = bot.diff, now = S.time;
  bot.csT += dt;
  bot.aimRaised = 1;
  if (bot.cs === 1) {                                       // run to cover
    if (seen) lookAtPoint(bot, e.position.x, e.position.y + 1.2, e.position.z);
    const arrived = bot.cfree ? navToLocal(bot, bot.cx, bot.cz, SPRINT, S, 1.0) : navTo(bot, bot.cx, bot.cz, SPRINT, S, 1.0);   // cfree: free point off the route (move-free.js limits)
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
    if (now < bot.pinnedUntil && bot.csT < 5) bot.waitT = Math.max(bot.waitT, 0.25);   // unter Beschuss: Kopf unten lassen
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
export function startRetreat(bot, S, toNest) {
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

export function retreat(bot, e, seen, dt, S) {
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

export function hunt(bot, dt, S) {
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
  if (S.team.step(bot, dt)) return;                                  // Niederhalten, während andere von der Seite kommen
  if (S.memory && ey === undefined && huntFree(bot, S)) return;      // E3/E4: first to a free attack point near the last known spot
  const speed = D.reaction < 0.4 ? SPRINT * 0.8 : WALK;
  navTo(bot, lk.x, lk.z, speed, S, 5, false, ey);
  if (bot.pathFail) { bot.pathFail = false; bot.huntUntil = 0; }
}

// ---------------------------------------------------------------- grenades
export function tryGrenade(bot, S, dt) {
  const D = bot.diff, now = S.time;
  if (bot.role === 'sniper' || bot.grenades <= 0 || bot.throwT >= 0 || bot.reloadT > 0 || now < bot.grenadeCd || !bot.target) return;
  if (now < bot.grenadeCheckT) return;
  bot.grenadeCheckT = now + 0.5;
  const lost = now - bot.targetSeenT;
  if (lost < 0.7 || lost > 9) return;
  const lk = bot.lastKnown;
  const dist = Math.hypot(lk.x - bot.position.x, lk.z - bot.position.z);
  if (dist < 10 || dist > (D.grenadeMax ?? 32)) return;
  const chance = bot.persona.grenade * (D.grenadeChance ?? (D.accuracy > 0.75 ? 0.7 : D.accuracy > 0.55 ? 0.4 : 0.2));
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
  bot.grenadeCd = now + (D.grenadeCd ?? (D.accuracy > 0.75 ? 12 : D.accuracy > 0.55 ? 20 : 40)) + Math.random() * 6;
}
