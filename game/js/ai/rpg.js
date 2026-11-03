// Rocket launcher carrier (hard / elite, one bot per team, 2 rockets per life): picks clusters of enemies or enemies
// hiding behind destructible cover, raises the tube (~0.8 s) and fires through ctx.weapons.fireRocket.
import * as THREE from 'three';
import { WEAPONS } from '../config.js';
import { lookAtPoint } from './move.js';
import { enemyJeeps } from './vehicles.js';

const _eye = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _mz = new THREE.Vector3(), _dir = new THREE.Vector3();
const PLAYER_GAP = 20;             // min seconds between rockets aimed at the human

export function rocketReady(S) { return typeof S.ctx.weapons.fireRocket === 'function'; }

function teammateNear(bot, S, x, z, r) {
  for (const b of S.bots) if (b !== bot && b.alive && b.team === bot.team && Math.hypot(b.position.x - x, b.position.z - z) < r) return true;
  const pl = S.ctx.player;
  return !!(pl && pl.alive && pl.team === bot.team && Math.hypot(pl.position.x - x, pl.position.z - z) < r);
}

/** Look for a worthwhile target; returns true when a launch was started. */
export function rpgPick(bot, S) {
  const D = bot.diff, now = S.time, ph = S.ctx.physics;
  if (Math.random() > (D.accuracy > 0.75 ? 0.8 : 0.5)) return false;
  bot.eyePosition(_eye);
  const enemies = S.enemiesOf(bot);
  const pl = S.ctx.player;
  let px = 0, py = 0, pz = 0, vx = 0, vz = 0, atPlayer = false, found = false;
  // 0) enemy-driven jeep (lead the target)
  const jl = enemyJeeps(S, bot, S._jtmp || (S._jtmp = []));
  for (const v of jl) {
    const p = v.body.position, d = Math.hypot(p.x - bot.position.x, p.z - bot.position.z);
    if (d < 15 || d > 70) continue;
    _a.set(p.x, p.y + 0.4, p.z);
    if (!ph.lineOfSight(_eye, _a, (c) => !(c.data && c.data.vehicle))) continue;
    found = true; px = p.x; py = p.y - 0.4; pz = p.z; vx = v.body.velocity.x; vz = v.body.velocity.z;
    break;
  }
  // 1) clustered enemies in the open
  let bestN = 0;
  for (const e of found || bot.rpgVehOnly ? [] : enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.position.x - bot.position.x, e.position.z - bot.position.z);
    if (d < 15 || d > 70) continue;
    let n = 0, cx = e.position.x, cz = e.position.z;
    for (const o of enemies) if (o !== e && o.alive && Math.hypot(o.position.x - e.position.x, o.position.z - e.position.z) < 6) { n++; cx += o.position.x; cz += o.position.z; }
    if (!n || n <= bestN) continue;
    _a.set(e.position.x, e.position.y + e.height * 0.55, e.position.z);
    if (!ph.lineOfSight(_eye, _a)) continue;
    bestN = n; found = true;
    px = cx / (n + 1); pz = cz / (n + 1); py = e.position.y; vx = e.velocity.x; vz = e.velocity.z;
  }
  // 2) enemy hiding behind destructible cover
  const t = bot.target;
  if (!found && !bot.rpgVehOnly && t && t.alive && now - bot.targetSeenT > 0.6 && now - bot.targetSeenT < 6) {
    const lk = bot.lastKnown, d = Math.hypot(lk.x - bot.position.x, lk.z - bot.position.z);
    if (d >= 15 && d <= 70) {
      _b.set(lk.x, lk.y + 1, lk.z);
      _dir.subVectors(_b, _eye); const len = _dir.length(); _dir.divideScalar(len);
      const hit = ph.raycast(_eye, _dir, len, { actors: false, terrain: false });
      if (hit && hit.collider && hit.collider.data && hit.collider.data.destructible) {
        px = hit.point.x - _dir.x * 0.3; py = hit.point.y - 0.5; pz = hit.point.z - _dir.z * 0.3; vx = vz = 0; found = true;
      }
    }
  }
  if (!found) return false;
  if (teammateNear(bot, S, px, pz, 10)) return false;
  if (pl && pl.alive && pl.team !== bot.team && Math.hypot(pl.position.x - px, pl.position.z - pz) < 8) {
    if (now - S.lastRocketAtPlayer < PLAYER_GAP) return false;
    atPlayer = true;
  }
  const dist = Math.hypot(px - bot.position.x, pz - bot.position.z);
  const tf = dist / WEAPONS.rpg.speed;
  bot.rpgPoint.set(px + vx * tf, py + 0.15 + 0.5 * WEAPONS.rpg.gravity * tf * tf, pz + vz * tf);   // lead + drop compensation
  bot.rpgAtPlayer = atPlayer;
  bot.rpgT = 0.8; bot.rpgDeadline = now + 2.4;
  return true;
}

/** While raising / aiming the launcher. */
export function rpgStep(bot, S, dt) {
  const now = S.time;
  bot.wantSpeed = 0; bot.aimRaised = 1;
  lookAtPoint(bot, bot.rpgPoint.x, bot.rpgPoint.y, bot.rpgPoint.z);
  bot.rpgT -= dt;
  if (bot.rpgT > 0) return;
  if (bot.turnErr > 0.06 && now < bot.rpgDeadline) { bot.rpgT = 0.04; return; }
  bot.rpgT = 0;
  if (bot.turnErr > 0.25 || !rocketReady(S)) return;
  const m = bot.body.rpgMuzzle;
  if (m) m.getWorldPosition(_mz); else bot.eyePosition(_mz);
  const s = Math.max(0.008, (bot.sigma || 0.03) * 0.5);
  const yaw = bot.yaw + (Math.random() - 0.5) * s, pitch = bot.pitch + (Math.random() - 0.5) * s, cp = Math.cos(pitch);
  _dir.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
  bot.rockets--;
  bot.rpgCd = now + 10 + Math.random() * 5;
  bot.lastFiredAt = S.ctx.time;
  bot.body.kick(2);
  if (bot.rpgAtPlayer) S.lastRocketAtPlayer = now;
  if (bot.rockets <= 0) bot.body.setRpg(false);
  S.ctx.weapons.fireRocket(bot, _mz.clone(), _dir.clone());
}
