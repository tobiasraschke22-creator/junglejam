// Strategic behaviour: goal selection, patrolling, holding positions, investigating noises.
import { MAP } from '../config.js';
import { WAYPOINTS, LANES, BASES, SPAWN_YAW } from '../world/layout.js';
import { navTo, lookYaw, WALK, SPRINT } from './move.js';
import { flankGoal } from './tactics.js';
import { memoryGoal } from './goals-free.js';

/** Progress toward the enemy base along the axis between the two bases (jungle / Berlin: just +-z). */
function forwardOf(team, x, z) {
  const a = BASES[team], b = BASES[team === 'A' ? 'B' : 'A'], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  return (x * dx + z * dz) / l;
}
const _free = { x: 0, z: 0 };

function laneDist(lane, x, z) {
  let best = Infinity;
  for (const p of LANES[lane]) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < best) best = d; }
  return best;
}

/** Ziel liegt im tiefen Wasser: nächster trockener Punkt im Umkreis (in _free). */
function dryGoal(x, z, S) {
  for (let r = 4; r <= 16; r += 4) for (let a = 0; a < 6.28; a += 0.785) {
    const gx = x + Math.cos(a) * r, gz = z + Math.sin(a) * r;
    if (S.ctx.physics.heightAt(gx, gz) > MAP.waterLevel && S.nav.nearestFree(gx, gz, _free, 3) && S.ctx.physics.heightAt(_free.x, _free.z) > MAP.waterLevel) return true;
  }
  return false;
}

/** Brücke oder Steg über dem Wasser an dieser Stelle (in _free, mit Höhe). */
function deckGoal(x, z, S) {
  for (let up = 1.5; up < 9; up += 2.5) if (S.nav.nearestFree(x, z, _free, 2, MAP.waterLevel + up, true)) return true;
  return false;
}

export function setGoal(bot, x, z, mode, S, y) {
  if (S.nav.built) {
    if (y !== undefined && S.nav.nearestFree(x, z, _free, 6, y, true)) { x = _free.x; z = _free.z; y = _free.y; }
    else { y = undefined; if (S.nav.nearestFree(x, z, _free, 6)) { x = _free.x; z = _free.z; } }
    if (y === undefined && S.ctx.physics.heightAt(x, z) < MAP.waterLevel - 1.2) {
      if (deckGoal(x, z, S)) { x = _free.x; z = _free.z; y = _free.y; } else if (dryGoal(x, z, S)) { x = _free.x; z = _free.z; }
    }
  }
  bot.gx = x; bot.gz = z; bot.gy = y; bot.goalActive = true; bot.goalMode = mode; bot.stuckCount = 0;
}

/** y if a position is clearly above the ground (roof / temple / bridge), else undefined. */
export function elevatedY(S, x, y, z) {
  return y - S.ctx.physics.heightAt(x, z) > 1.6 ? y : undefined;
}

/** Überleben: Gegner suchen den nächsten Kameraden oder dich, Kameraden bleiben in deiner Nähe. */
function survivalGoal(bot, S) {
  let t = null, bd = Infinity;
  if (bot.team === 'A') { t = S.ctx.player.alive ? S.ctx.player : null; if (!t || Math.random() < 0.3) return null; }
  else for (const a of S.ctx.match.actors) {
    const d = a.alive && a.team === 'A' ? Math.hypot(a.position.x - bot.position.x, a.position.z - bot.position.z) : Infinity;
    if (d < bd) { bd = d; t = a; }
  }
  if (!t) return null;
  const p = t.position, y = elevatedY(S, p.x, p.y, p.z), a = Math.random() * Math.PI * 2, r = y !== undefined ? 0 : bot.team === 'A' ? 5 + Math.random() * 9 : 4 + Math.random() * 10;
  return { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, y, mode: bot.team === 'A' ? 'follow' : 'contact' };
}

export function pickGoal(bot, S) {
  const D = bot.diff, now = S.time;
  const px = bot.position.x, pz = bot.position.z;
  if (bot.sabTask && S.objective && S.objective.pickGoal(bot)) return;   // Frontlinie: Sprengziel-Auftrag vor Befehlen / Erinnerung (objective-sab.js)
  const od = S.orders && S.orders.goalFor(bot);                 // player's team command (keys 5-7), see orders.js
  if (od) { setGoal(bot, od.x, od.z, od.mode, S, od.y); return; }
  const op=S.ctx.operation?.goal(bot);
  if(op){setGoal(bot,op.x,op.z,op.mode,S);return;}
  const sv = S.ctx.match.survival && survivalGoal(bot, S);
  if (sv) { setGoal(bot, sv.x, sv.z, sv.mode, S, sv.y); return; }
  const mg = S.memory && memoryGoal(bot, S);                    // own recall (seen / heard) or remembered hot spot, see goals-free.js
  if (mg) { setGoal(bot, mg.x, mg.z, mg.mode, S, mg.y); bot.goalYaw = mg.yaw; return; }
  const post = S.posts && S.posts.choose(bot);                  // upper-floor fighting post (window / roof), see floors.js
  if (post) { S.posts.go(bot, post, setGoal); return; }
  if (S.objective && bot.role === 'rifle' && S.objective.pickGoal(bot)) return;         // conquest: play the objective
  // sniper: go to a nest
  if (bot.role === 'sniper') {
    const spots = S.sniperSpots[bot.team];
    if (spots && spots.length) {
      bot.spotIdx = (bot.spotIdx + 1 + Math.floor(Math.random() * 2)) % spots.length;
      const s = spots[bot.spotIdx];
      setGoal(bot, s.x + (Math.random() - 0.5) * 3, s.z + (Math.random() - 0.5) * 3, 'nest', S);
      return;
    }
  }
  // follow the human player (team A)
  const pl = S.ctx.player;
  if (bot.team === 'A' && pl && pl.alive && bot.aggr < 0.3 && Math.random() < 0.5) {
    const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 8;
    const py = elevatedY(S, pl.position.x, pl.position.y, pl.position.z);
    if (py !== undefined) setGoal(bot, pl.position.x, pl.position.z, 'follow', S, py);
    else setGoal(bot, pl.position.x + Math.cos(a) * r, pl.position.z + Math.sin(a) * r, 'follow', S);
    return;
  }
  // contact reports from teammates
  const ct = S.contact[bot.team];
  if (ct && now - ct.t < 25) {
    if (bot.flanker && Math.random() < (D.flankPush ?? 0.75)) {
      const w = flankGoal(bot, ct);
      if (w) { setGoal(bot, w.x + (Math.random() - 0.5) * 8, w.z + (Math.random() - 0.5) * 8, 'flank', S); return; }
    }
    if (Math.hypot(ct.x - px, ct.z - pz) > 22 && Math.random() < (D.contactChance ?? 0.45)) {
      const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 16;
      setGoal(bot, ct.x + Math.cos(a) * r, ct.z + Math.sin(a) * r, 'contact', S);
      return;
    }
  }
  // weighted waypoint pick
  let total = 0;
  const scores = S.scoreBuf;
  for (let i = 0; i < WAYPOINTS.length; i++) {
    const w = WAYPOINTS[i];
    const dist = Math.hypot(w.x - px, w.z - pz);
    let s = 0;
    if (dist > 14 && w !== bot.lastWp) {
      const forward = forwardOf(bot.team, w.x, w.z);       // > 0: enemy half
      s = w.weight * (1 + 1.6 * Math.exp(-laneDist(bot.lane, w.x, w.z) / 22));
      s *= Math.exp((forward / 80) * (bot.aggr * 2.4 - 0.7));
      s *= Math.exp(-Math.abs(dist - 55) / 70);
      // keep teams spread: avoid waypoints already crowded by teammates
      s *= 1 / (1 + S.crowd(bot, w.x, w.z) * 0.6);
      if (S.memory) s *= (1 + 0.5 * S.memory.presence(bot.team, w.x, w.z)) / (1 + 0.35 * (1 - bot.aggr) * S.memory.danger(bot.team, w.x, w.z));   // remembered enemies attract, remembered losses repel the careful
    }
    scores[i] = s; total += s;
  }
  let r = Math.random() * total, pick = WAYPOINTS[0];
  for (let i = 0; i < WAYPOINTS.length; i++) { r -= scores[i]; if (r <= 0) { pick = WAYPOINTS[i]; break; } }
  bot.lastWp = pick;
  if (pick.id === 'temple' && Math.random() < 0.5 && S.nav.highestNear(pick.x, pick.z, 7, _free)) {
    setGoal(bot, _free.x, _free.z, 'push', S, _free.y);          // climb the temple
    return;
  }
  setGoal(bot, pick.x + (Math.random() - 0.5) * 12, pick.z + (Math.random() - 0.5) * 12, 'push', S);
}

export function patrol(bot, dt, S) {
  const D = bot.diff;
  if (bot.holdT > 0) { hold(bot, dt, S); return; }
  bot.aimRaised = 0.35;
  if (!bot.goalActive || bot.pathFail) {
    if (bot.pathFail) { bot.pathFail = false; bot.hasGoal = false; }
    pickGoal(bot, S);
  }
  const contact = S.contact[bot.team];
  const urgent = bot.goalMode === 'flank' || bot.goalMode === 'contact' || bot.goalMode === 'orderAttack' || (contact && S.time - contact.t < 10);
  const speed = urgent ? SPRINT * 0.92 : WALK * 1.2;
  const arrived = navTo(bot, bot.gx, bot.gz, speed, S, 2.2, bot.goalMode === 'follow', bot.gy);
  if (arrived) {
    bot.goalActive = false;
    const nest = bot.goalMode === 'nest';
    const atPost = bot.goalMode === 'post';
    if (atPost) bot.postUntil = S.time + 26;
    bot.holdT = atPost ? 10 + Math.random() * 14 : nest ? 18 + Math.random() * 22 : bot.goalMode === 'objective' ? (bot.objRole === 'defend' ? 3 + Math.random() * 5 : 1 + Math.random() * 2.5) : (1.5 + Math.random() * 6) * (1.2 - D.accuracy * 0.5);
    bot.holdYaw = (bot.goalMode === 'recall' || bot.goalMode === 'hotspot' || atPost) && bot.goalYaw !== undefined ? bot.goalYaw : SPAWN_YAW[bot.team] + (Math.random() - 0.5) * 1.0;   // recall: keep looking where the sound / enemy was
    bot.holdCrouch = nest || (!atPost && Math.random() < 0.15 + D.accuracy * 0.35);
    if(bot.profile&&!atPost&&!nest&&bot.goalMode!=='objective')bot.holdT*=bot.profile.patience;
    if (bot.goalMode === 'flank') { bot.flanker = false; bot.holdT = 0.5; }
    if (S.orders) S.orders.onArrive(bot);
  }
}

export function hold(bot, dt, S) {
  bot.holdT -= dt;
  bot.wantSpeed = 0;
  bot.aimRaised = 0.55;
  bot.wantCrouch = bot.holdCrouch;
  const sweep = Math.sin(S.time * 0.55 + bot.id * 1.7) * (bot.role === 'sniper' ? 0.5 : 0.65);
  lookYaw(bot, bot.holdYaw + sweep);
}

/** Heard a shot / got hit: go and look. */
export function investigate(bot, dt, S) {
  const D = bot.diff;
  const age = S.time - bot.alertT;
  bot.aimRaised = 0.85;
  const curiosity = 0.3 + D.accuracy * 0.8;
  const dist = Math.hypot(bot.alertX - bot.position.x, bot.alertZ - bot.position.z);
  if (bot.alertR > curiosity || bot.role === 'sniper' || dist > 85) {
    // only turn toward the noise
    bot.wantSpeed = 0;
    const yaw = Math.atan2(-(bot.alertX - bot.position.x), -(bot.alertZ - bot.position.z));
    lookYaw(bot, yaw);
    if (age > 2.2) bot.alertT = -99;
    return;
  }
  if ((dist < 11 && (bot.alertY === undefined || Math.abs(bot.position.y - bot.alertY) < 3)) || age > 9) {
    bot.alertT = -99; bot.holdT = 1.2 + Math.random() * 1.5;
    bot.holdYaw = Math.atan2(-(bot.alertX - bot.position.x), -(bot.alertZ - bot.position.z));
    bot.holdCrouch = false;
    return;
  }
  navTo(bot, bot.alertX, bot.alertZ, D.reaction < 0.4 ? SPRINT * 0.8 : WALK, S, 8, true, bot.alertY);
}
