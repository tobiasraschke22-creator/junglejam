// Free goals (Ausbaustufe 9 E3): cover and attack points scored on a few sampled positions around the bot
// (memory grid + line of sight), plus goals from the bot's own recall and the team's hottest remembered spot.
// Cost cap: at most CANDS (12) sampled points per decision, at most 2 line-of-sight rays per point.
// Walking there: move-free.js navToLocal (leaves the route network only within FREE_LIMIT metres).
import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { recallGoal } from './recall.js';
import { navToLocal, FREE_LIMIT } from './move-free.js';

const CANDS = 12;
const OFF = [-1.2, -0.4, 0.4, 1.2], COVER_R = [8, 15, 22], ATTACK_R = [12, 17, 23];
const EYE_STAND = PLAYER.height - PLAYER.eyeOffset, EYE_CROUCH = PLAYER.crouchHeight - PLAYER.eyeOffset;
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const _n = { x: 0, z: 0, y: 0 }, _r = {}, _h = {};

/** Candidate i (0..11) on a ring around (cx,cz): angle offset OFF[i & 3] from `base`, radius R[i >> 2]. Writes _n, returns false if unusable. */
function candidate(S, cx, cz, base, i, R, bx, bz) {
  const a = base + OFF[i & 3] + (Math.random() - 0.5) * 0.4, r = R[i >> 2] * (0.9 + Math.random() * 0.2);
  const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
  if (!S.nav.isSafeAt(x, z, 4) || !S.nav.nearestFree(x, z, _n, 1) || !S.nav.isSafeAt(_n.x, _n.z, 3)) return false;
  return Math.hypot(_n.x - bx, _n.z - bz) <= FREE_LIMIT;
}

/**
 * Cover from a visible threat at thr {x,z} (off the route): hidden from him when crouched, close to the bot, away
 * from remembered danger / enemy presence. Returns {x,z,full,free:true} or null. Samples <= 12 points.
 */
export function freeCover(bot, thr, S) {
  const ph = S.ctx.physics, mem = S.memory, px = bot.position.x, pz = bot.position.z;
  _a.set(thr.x, ph.heightAt(thr.x, thr.z) + EYE_STAND, thr.z);
  const base = Math.atan2(px - thr.x, pz - thr.z);            // from the enemy through the bot: hide behind / beside ourselves
  let best = null, bestScore = -Infinity;
  for (let i = 0; i < CANDS; i++) {
    if (!candidate(S, px, pz, base, i, COVER_R, px, pz)) continue;
    const x = _n.x, z = _n.z, gy = _n.y;
    if (S.team.taken(bot, x, z)) continue;
    _b.set(x, gy + EYE_CROUCH, z);
    if (ph.lineOfSight(_a, _b)) continue;                     // still visible while crouched: no cover
    _b.set(x, gy + EYE_STAND, z);
    const full = !ph.lineOfSight(_a, _b);
    const dBot = Math.hypot(x - px, z - pz), dEn = Math.hypot(x - thr.x, z - thr.z);
    let score = -dBot * 0.6 + (full ? 2 : 3.5) + (dEn > 12 ? 2 : -3);
    if (mem) score -= mem.danger(bot.team, x, z) * 2.5 + mem.presence(bot.team, x, z) * 2;
    if (score > bestScore) { bestScore = score; best = { x, z, full, free: true }; }
  }
  return best;
}

/**
 * Attack point against a last known enemy position lk {x,z}: a spot 12-23 m from him that sees him (standing) and is
 * not remembered as dangerous; flankers prefer the sides. Returns {x,z} or null. Samples <= 12 points, 1 ray each.
 */
export function freeAttack(bot, lk, S) {
  const ph = S.ctx.physics, mem = S.memory, px = bot.position.x, pz = bot.position.z;
  _a.set(lk.x, ph.heightAt(lk.x, lk.z) + 1.1, lk.z);
  const base = Math.atan2(px - lk.x, pz - lk.z);
  const side = bot.flanker || bot.aggr > 0.6 ? 0.9 : 0.2;
  const want = S.team.side(bot);                              // Zusammenspiel: feste Seite, während ein anderer niederhält
  let best = null, bestScore = -Infinity;
  for (let i = 0; i < CANDS; i++) {
    if (!candidate(S, lk.x, lk.z, base, i, ATTACK_R, px, pz)) continue;
    const x = _n.x, z = _n.z;
    _b.set(x, _n.y + EYE_STAND, z);
    if (!ph.lineOfSight(_b, _a)) continue;                    // must see the spot we attack
    const dLk = Math.hypot(x - lk.x, z - lk.z), dBot = Math.hypot(x - px, z - pz);
    let score = -Math.abs(dLk - 16) * 0.25 - dBot * 0.12 + ((i & 3) === 0 || (i & 3) === 3 ? side : 0) + want * OFF[i & 3] * 3;
    if (mem) score -= mem.danger(bot.team, x, z) * 2;
    if (score > bestScore) { bestScore = score; best = { x, z }; }
  }
  return best;
}

/**
 * Hunting a last known position: walk to a free attack point first (once per sighting). Returns true while it drives the bot.
 * State in bot.fp = { lkT, x, z, st: 0 none / 1 walking / 2 done }.
 */
export function huntFree(bot, S) {
  const now = S.time, lk = bot.lastKnown;
  let fp = bot.fp;
  if (!fp || fp.lkT !== bot.lastKnownT) {
    fp = bot.fp = { lkT: bot.lastKnownT, x: 0, z: 0, st: 2, until: now + 8 };
    if (Math.hypot(lk.x - bot.position.x, lk.z - bot.position.z) > 12) {
      const p = freeAttack(bot, lk, S);
      if (p) { fp.x = p.x; fp.z = p.z; fp.st = 1; }
    }
  }
  if (fp.st !== 1) return false;
  const done = navToLocal(bot, fp.x, fp.z, bot.diff.reaction < 0.4 ? 7 : 5, S, 2);
  if (done || now > fp.until || bot.pathFail) { fp.st = 2; fp.end = done ? 'arrived' : bot.pathFail ? 'pathFail' : 'timeout'; bot.pathFail = false; bot.hasGoal = false; return false; }
  return true;
}

/**
 * Goal from the bot's own memory (recall: seen / heard) or the team's hottest remembered enemy spot. Returns
 * {x,z,y,mode,yaw} (valid until the next call) or null. Objective bots only take it close to their post.
 */
export function memoryGoal(bot, S) {
  if (bot.role !== 'rifle') return null;
  const conq = S.objective && bot.objRole !== 'roam';
  if (conq && S.objective.dist(bot) > 30) return null;
  const px = bot.position.x, pz = bot.position.z, k = conq ? 0.5 : 1;
  if (recallGoal(bot, S.time, 16, _r) && Math.random() < (_r.kind === 'seen' ? 0.5 : 0.35) * (0.5 + bot.aggr) * k) {
    return { x: _r.x + (Math.random() - 0.5) * 6, z: _r.z + (Math.random() - 0.5) * 6, y: _r.y, mode: 'recall', yaw: _r.yaw };
  }
  if (bot.aggr > 0.45 && Math.random() < 0.3 * k && S.memory.hottest(bot.team, px, pz, 20, 80, _h)) {
    return { x: _h.x, z: _h.z, y: undefined, mode: 'hotspot', yaw: Math.atan2(-(_h.x - px), -(_h.z - pz)) };
  }
  return null;
}
