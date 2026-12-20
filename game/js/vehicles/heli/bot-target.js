// Helicopter bot pilot (E3): what to shoot at and where to fly. Targets are visible enemy actors and enemy vehicles with a
// driver; the sortie goal is the densest enemy cluster, else a flag the enemy holds (Eroberung), else any enemy, else home.
import * as THREE from 'three';
import { nearestEnemies, countTests } from '../bot/scan-cap.js';

const _eye = new THREE.Vector3(), _to = new THREE.Vector3(), _cand = [];
const notOwn = (v) => (c) => !(c.data && c.data.vehicle === v);

/** Chest-height world position of a target ({ actor } or { veh }). */
export function targetPoint(t, out) {
  if (t.actor) return out.set(t.actor.position.x, t.actor.position.y + t.actor.height * 0.55, t.actor.position.z);
  const p = t.veh.body.position;
  return out.set(p.x, p.y + 0.8, p.z);
}
export function targetVel(t) { return t.actor ? t.actor.velocity : t.veh.body.velocity; }
export function targetAlive(t) {
  if (t.actor) return t.actor.alive;
  const o = t.veh;
  return !o.dead && !o.wreck && !!o.driver && o.driver.alive;
}

/** Max distance at which this bot pilot spots things (grows with the difficulty's view distance). */
export const spotRange = (bot) => Math.min(190, 70 + bot.diff.viewDist * 1.1);

/**
 * Scan for the best visible enemy. Returns { actor, veh } or null.
 * `cur` (the current target) is preferred so the pilot does not flip between targets.
 */
export function acquire(ctx, S, bot, v, cur) {
  const ph = ctx.physics, range = spotRange(bot);
  _eye.set(v.body.position.x, v.body.position.y, v.body.position.z);
  let best = null, bs = Infinity, tested = 0;
  const enemies = nearestEnemies(S, bot, _eye.x, _eye.z, range, _cand, 14, cur && cur.actor);   // E10: grid + at most 14 sight tests per search
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive || (e.vehicle && e.vehicle.isTank)) continue;                   // tank crews: handled as vehicles below
    const d = Math.hypot(e.position.x - _eye.x, e.position.z - _eye.z);
    if (d > range || d < 14) continue;
    _to.set(e.position.x, e.position.y + e.height * 0.55, e.position.z);
    tested++;
    if (!ph.lineOfSight(_eye, _to, notOwn(v))) continue;
    if (ctx.world && ctx.world.foliageBetween && ctx.world.foliageBetween(_eye, _to) > 0.6) continue;
    const s = d * (e.vehicle ? 0.6 : 1) * (cur && cur.actor === e ? 0.6 : 1);
    if (s < bs) { bs = s; best = { actor: e, veh: null }; }
  }
  for (const o of ctx.vehicles.list) {
    if (o === v || o.team === v.team || o.dead || o.wreck || !o.driver || !o.driver.alive) continue;
    const d = Math.hypot(o.body.position.x - _eye.x, o.body.position.z - _eye.z);
    if (d > range || d < 14) continue;
    _to.set(o.body.position.x, o.body.position.y + 0.8, o.body.position.z);
    tested++;
    if (!ph.lineOfSight(_eye, _to, notOwn(o)) && !ph.lineOfSight(_eye, _to, (c) => !(c.data && c.data.vehicle))) continue;
    const s = d * (o.isTank ? 0.35 : 0.7) * (cur && cur.veh === o ? 0.6 : 1);
    if (s < bs) { bs = s; best = { actor: null, veh: o }; }
  }
  countTests(tested);
  return best;
}

/** Is a teammate within `r` metres of (x, z)? (no rockets into our own people) */
export function friendlyNear(ctx, bot, x, z, r) {
  for (const a of ctx.match.actors) {
    if (a === bot || !a.alive || a.team !== bot.team) continue;
    if (Math.hypot(a.position.x - x, a.position.z - z) < r) return true;
  }
  return false;
}

/** Where to fly next: { x, z, kind: 'cluster' | 'flag' | 'enemy' | 'home' }. */
export function pickGoal(ctx, S, bot, v, out) {
  const enemies = S.enemiesOf(bot), p = v.body.position;
  let bestN = 0, bx = 0, bz = 0, bd = 1e9, any = null, ad = 1e9;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    const d = Math.hypot(e.position.x - p.x, e.position.z - p.z);
    if (d < ad) { ad = d; any = e; }
    let n = 0, sx = 0, sz = 0;
    for (let j = 0; j < enemies.length; j++) {
      const o = enemies[j];
      if (!o.alive || Math.abs(o.position.x - e.position.x) > 32 || Math.abs(o.position.z - e.position.z) > 32) continue;
      n++; sx += o.position.x; sz += o.position.z;
    }
    if (n > bestN || (n === bestN && d < bd)) { bestN = n; bd = d; bx = sx / n; bz = sz / n; }
  }
  if (bestN >= 2) { out.x = bx; out.z = bz; out.kind = 'cluster'; return out; }
  const flags = ctx.match.conquest && ctx.match.conquest.flags;
  if (flags) {
    let fb = null, fd = 1e9;
    for (const f of flags) {
      if (f.owner === bot.team && !f.contested) continue;
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      if (d < fd) { fd = d; fb = f; }
    }
    if (fb) { out.x = fb.x; out.z = fb.z; out.kind = 'flag'; return out; }
  }
  if (any) { out.x = any.position.x; out.z = any.position.z; out.kind = 'enemy'; return out; }
  out.x = v.spot.x; out.z = v.spot.z; out.kind = 'home';
  return out;
}
