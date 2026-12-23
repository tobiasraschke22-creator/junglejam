// Tactical helpers: cover search, grenade lob solution, sniper nests, flank goals.
import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { WAYPOINTS, LANES, BASES } from '../world/layout.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const _list = [];
const _tmp = { x: 0, z: 0 };
const EYE_STAND = PLAYER.height - PLAYER.eyeOffset;
const EYE_CROUCH = PLAYER.crouchHeight - PLAYER.eyeOffset;

/**
 * Find a spot near the bot that hides it from `enemy`. Prefers low cover (hidden while crouched, exposed when
 * standing -> peek) and fully hidden spots. Returns {x,z,full} or null.
 */
export function findCover(bot, enemy, S, radius = 14) {
  const ph = S.ctx.physics, nav = S.nav;
  const px = bot.position.x, pz = bot.position.z;
  const cols = ph.query(px - radius, pz - radius, px + radius, pz + radius, _list);
  let best = null, bestScore = -Infinity, checked = 0;
  const ex = enemy.x, ez = enemy.z, ey = ph.heightAt(ex, ez) + EYE_STAND;
  for (let i = 0; i < cols.length && checked < 14; i++) {
    const c = cols[i];
    if (!c.active) continue;
    const b = ph.bounds(c);
    const g = ph.heightAt((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
    const h = b.maxY - g;
    if (h < 0.8) continue;
    checked++;
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const half = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) / 2;
    let dx = cx - ex, dz = cz - ez;
    const dl = Math.hypot(dx, dz) || 1;
    dx /= dl; dz /= dl;
    // candidate directly behind the collider (seen from the enemy), plus two sidesteps
    for (let k = 0; k < 3; k++) {
      const off = half + 0.9;
      let x = cx + dx * off, z = cz + dz * off;
      if (k) { x += -dz * (k === 1 ? 1 : -1) * (half * 0.6); z += dx * (k === 1 ? 1 : -1) * (half * 0.6); }
      if (!nav.nearestFree(x, z, _tmp, 1)) continue;
      x = _tmp.x; z = _tmp.z;
      const dBot = Math.hypot(x - px, z - pz);
      if (dBot > radius + 2 || S.team.taken(bot, x, z)) continue;
      const gy = ph.heightAt(x, z);
      _a.set(ex, ey, ez);
      _b.set(x, gy + EYE_CROUCH, z);
      const hiddenCrouch = !ph.lineOfSight(_a, _b);
      if (!hiddenCrouch) continue;
      _b.set(x, gy + EYE_STAND, z);
      const hiddenStand = !ph.lineOfSight(_a, _b);
      const dEnemy = Math.hypot(x - ex, z - ez);
      // closer to us is better; keep some distance to the enemy; low cover (can peek) slightly preferred
      let score = -dBot * 1.0 + (hiddenStand ? 2 : 4) + (dEnemy > 12 ? 2 : -3);
      if (dBot < 1.5) score -= 1;
      if (score > bestScore) { bestScore = score; best = { x, z, full: hiddenStand }; }
    }
  }
  return best;
}

/**
 * Lob velocity for a grenade from `from` to `to` (Vector3-like). g = grenade gravity.
 * Returns {x,y,z} or null if the trajectory is blocked / out of range.
 */
export function lobVelocity(S, from, to, g, maxSpeed = 24) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const D = Math.hypot(dx, dz);
  if (D < 3) return null;
  const dh = to.y - from.y;
  const ph = S.ctx.physics;
  for (const ang of [0.75, 1.0, 0.55]) {
    const cos = Math.cos(ang), tan = Math.tan(ang);
    const den = 2 * cos * cos * (D * tan - dh);
    if (den <= 0.01) continue;
    const v2 = (g * D * D) / den;
    if (v2 <= 0) continue;
    const v = Math.sqrt(v2);
    if (v > maxSpeed) continue;
    const hv = v * cos, vy = v * Math.sin(ang);
    const ux = dx / D, uz = dz / D;
    // trajectory clearance check
    const T = D / hv;
    let ok = true;
    _a.copy(from);
    for (let i = 1; i <= 8; i++) {
      const t = (T * i) / 8;
      _b.set(from.x + ux * hv * t, from.y + vy * t - 0.5 * g * t * t, from.z + uz * hv * t);
      if (i < 8 && !ph.lineOfSight(_a, _b)) { ok = false; break; }
      _a.copy(_b);
    }
    if (ok) return { x: ux * hv, y: vy, z: uz * hv };
  }
  return null;
}

/** Positions with long sight lines for snipers (computed once per team). */
export function computeSniperSpots(S, team) {
  const ph = S.ctx.physics, nav = S.nav;
  const bl = Math.hypot(BASES[team].x, BASES[team].z) || 1, ux = BASES[team].x / bl, uz = BASES[team].z / bl;   // from the centre toward the own base
  const targets = [];
  for (const lane of Object.values(LANES)) for (const p of lane) targets.push(p);
  const scored = [];
  for (let i = 0; i < 70; i++) {
    const along = 28 + Math.random() * 50, side = (Math.random() * 2 - 1) * 75;
    const x = ux * along - uz * side, z = uz * along + ux * side;
    if (nav.isBlockedAt(x, z)) continue;
    const y = ph.heightAt(x, z);
    if (y < -0.5) continue;
    _a.set(x, y + 1.2, z);
    let seen = 0;
    for (let k = 0; k < targets.length; k += 2) {
      const t = targets[k];
      const d = Math.hypot(t[0] - x, t[1] - z);
      if (d < 35 || d > 140) continue;
      _b.set(t[0], ph.heightAt(t[0], t[1]) + 1.2, t[1]);
      if (ph.lineOfSight(_a, _b)) seen += 1;
    }
    scored.push({ x, z, score: seen * 3 + y * 0.8 });
  }
  scored.sort((p, q) => q.score - p.score);
  return scored.slice(0, 4);
}

/** Pick a waypoint to approach the enemy from the side. contact = {x,z}. */
export function flankGoal(bot, contact) {
  let best = null, bestScore = -Infinity;
  const cx = bot.position.x - contact.x, cz = bot.position.z - contact.z;
  const cl = Math.hypot(cx, cz) || 1;
  for (const w of WAYPOINTS) {
    const dContact = Math.hypot(w.x - contact.x, w.z - contact.z);
    if (dContact < 22 || dContact > 75) continue;
    const dBot = Math.hypot(w.x - bot.position.x, w.z - bot.position.z);
    if (dBot < 15 || dBot > 110) continue;
    // lateral offset relative to the line bot -> contact
    const lat = Math.abs(((w.x - contact.x) * cz - (w.z - contact.z) * cx) / cl);
    const score = lat - dBot * 0.25 + Math.random() * 8;
    if (score > bestScore) { bestScore = score; best = w; }
  }
  return best;
}
