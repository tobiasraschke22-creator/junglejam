// Bots and vehicles: dodge approaching jeeps, treat burning jeeps like bombs, go after enemy drivers.
import * as THREE from 'three';
import { setWant, SPRINT } from './move.js';
import { lobVelocity } from './tactics.js';

const _from = new THREE.Vector3(), _to = new THREE.Vector3();
const DODGE_CHANCE = (D) => (D.accuracy > 0.75 ? 0.95 : D.accuracy > 0.55 ? 0.8 : D.accuracy > 0.4 ? 0.55 : 0.35);

export function jeeps(S) { const v = S.ctx.vehicles; return v && v.list ? v.list : null; }

/** Enemy-driven, living jeeps. */
export function enemyJeeps(S, bot, out) {
  out.length = 0;
  const list = jeeps(S);
  if (!list) return out;
  for (const v of list) if (!v.dead && !v.wreck && v.driver && v.driver.alive && v.driver.team !== bot.team) out.push(v);
  return out;
}

/** Predict an approaching enemy jeep (1.5 s) and start a sidestep when it would run the bot over. */
export function jeepDodge(bot, S, dt) {
  if (bot.dodgeT > 0) { bot.dodgeT -= dt; return true; }
  const list = jeeps(S);
  if (!list || S.time < bot.dodgeCheckT) return false;
  bot.dodgeCheckT = S.time + 0.12 + Math.random() * 0.06;
  for (const v of list) {
    if (v.dead || v.wreck || !v.driver || v.driver.team === bot.team) continue;
    const p = v.body.position, vel = v.body.velocity;
    if (v.isTank && tankLineSide(bot, v, S)) return true;            // standing in the barrel's line of fire: step aside
    const sp2 = vel.x * vel.x + vel.z * vel.z;
    if (sp2 < 16) continue;                                           // slower than 4 m/s cannot run anybody over
    const rx = bot.position.x - p.x, rz = bot.position.z - p.z;
    if (rx * rx + rz * rz > 1600) continue;
    let t = (rx * vel.x + rz * vel.z) / sp2;
    if (t < 0 || t > 1.5) continue;
    const cx = rx - vel.x * t, cz = rz - vel.z * t;
    const d = Math.hypot(cx, cz);
    if (d > (v.dodgeR || 3.4) || Math.abs(bot.position.y - p.y) > 3) continue;
    if (S.time < bot.dodgeDecideT) continue;                           // decide once per approach, not every check
    bot.dodgeDecideT = S.time + 1.2;
    if (Math.random() > DODGE_CHANCE(bot.diff)) continue;
    // away from the jeep's line, on the side the bot is already on
    const l = Math.hypot(cx, cz);
    let dx, dz;
    if (l > 0.2) { dx = cx / l; dz = cz / l; }
    else { const sp = Math.sqrt(sp2); dx = -vel.z / sp; dz = vel.x / sp; }
    bot.dodgeX = dx; bot.dodgeZ = dz; bot.dodgeT = 0.55 + Math.min(0.4, t * 0.3);
    bot.jumpT = 0.1;
    return true;
  }
  return false;
}

/** Enemy tank whose gun points at the bot (driver present, 70 m, lane ~6 m): sidestep out of the line. */
function tankLineSide(bot, v, S) {
  const g = v.gunDir, m = v.muzzlePos, gl = Math.hypot(g.x, g.z) || 1;
  const gx = g.x / gl, gz = g.z / gl;
  const rx = bot.position.x - m.x, rz = bot.position.z - m.z;
  const along = rx * gx + rz * gz, perp = -rx * gz + rz * gx;
  if (along < 4 || along > 70 || Math.abs(perp) > 6 || S.time < bot.dodgeDecideT) return false;
  bot.dodgeDecideT = S.time + 1.0;
  if (Math.random() > DODGE_CHANCE(bot.diff)) return false;
  const sgn = perp >= 0 ? 1 : -1;
  bot.dodgeX = -gz * sgn; bot.dodgeZ = gx * sgn;
  bot.dodgeT = 0.9; bot.jumpT = 0;
  return true;
}

export function dodgeStep(bot) {
  setWant(bot, bot.dodgeX, bot.dodgeZ, SPRINT);
  bot.aimRaised = 0.6;
}

/** A burning jeep (about to blow, 6.5 m blast) within r of the bot -> point to run from, else null. */
export function burningJeep(S, bot, r = 9.5) {
  const list = jeeps(S);
  if (!list) return null;
  for (const v of list) {
    if (!v.dead || v.wreck) continue;
    const p = v.body.position;
    if (Math.hypot(p.x - bot.position.x, p.z - bot.position.z) < r) return { x: p.x, z: p.z };
  }
  return null;
}

/** Grenade at a parked / slow enemy-driven jeep (fast ones cannot be led with a 2.6 s fuse). Returns true if thrown. */
export function jeepGrenade(bot, S) {
  const D = bot.diff, now = S.time;
  if (!D.grenades || bot.role === 'sniper' || bot.grenades <= 0 || bot.throwT >= 0 || bot.reloadT > 0 || now < bot.grenadeCd) return false;
  if (now < bot.jeepGrenCheckT) return false;
  bot.jeepGrenCheckT = now + 0.8;
  const list = enemyJeeps(S, bot, S._jtmp || (S._jtmp = []));
  for (const v of list) {
    const p = v.body.position, sp = Math.hypot(v.body.velocity.x, v.body.velocity.z);
    const d = Math.hypot(p.x - bot.position.x, p.z - bot.position.z);
    if (sp > 3 || d < 10 || d > 30) continue;
    bot.eyePosition(_from);
    _to.set(p.x, p.y, p.z);
    if (!S.ctx.physics.lineOfSight(_from, _to, (c) => !(c.data && c.data.vehicle))) continue;
    const g = S.ctx.weapons.grenadeGravity ?? 15;
    const vel = lobVelocity(S, _from, _to, g);
    if (!vel) continue;
    bot.pendingThrow = vel;
    bot.tgx = p.x; bot.tgy = _from.y; bot.tgz = p.z;
    bot.throwT = 0;
    bot.yaw = Math.atan2(-(p.x - bot.position.x), -(p.z - bot.position.z));
    bot.body.startThrow();
    bot.grenadeCd = now + 10 + Math.random() * 5;
    return true;
  }
  return false;
}
