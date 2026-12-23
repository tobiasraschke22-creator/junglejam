// Perception: periodic scans (FOV cone + line of sight + foliage + accumulated spotting), hearing, damage reactions.
import * as THREE from 'three';
import { noteHeard, noteSeen } from './recall.js';

const _eye = new THREE.Vector3(), _chest = new THREE.Vector3(), _head = new THREE.Vector3();
const _seen2 = new Set(), _fade = { bot: null, d: 0 };
function fadeSpot(v, id, m) { if (_seen2.has(id)) return; if (v <= _fade.d) m.delete(id); else m.set(id, v - _fade.d); }

/** Scan interval (s) for a bot; engaged bots look more often. */
function scanInterval(bot) {
  const q = 0.55 + 0.45 * Math.min(1, bot.diff.reaction / 0.55);      // hard / elite bots look around more often
  return (bot.target ? 0.12 : 0.2 + Math.random() * 0.06) * q;
}

export function updatePerception(bot, dt, S) {
  bot.scanT -= dt;
  if (bot.scanT > 0) return;
  const L = S.lod && S.lod.active ? S.lod : null;            // Bauplan 19 E2: Stufen + Strahlen-Budget (lod.js)
  if (L && !L.canScan(bot)) { bot.scanT = 0; return; }       // Budget dieses Ticks verbraucht: im nächsten Tick blicken
  const step = scanInterval(bot) * (L ? L.scanMul(bot) : 1);
  bot.scanT = step;
  scan(bot, step, S, L);
}

const _near = [], _seen = new Set(), _pick = [];
/** Bei mehr Gegnern im Blickfeld als `cap`: das Ziel, die nächsten und reihum einige weitere prüfen (Rest bleibt unverändert). */
function pickChecks(bot, enemies, cap, baseRange, fx, fz, cosHalf, S) {
  _pick.length = 0;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    const dx = e.position.x - bot.position.x, dz = e.position.z - bot.position.z;
    const dist = Math.hypot(dx, dz, e.position.y - bot.position.y);
    if (dist >= baseRange * (S.time - (S.shotTime.get(e.id) || -99) < 0.7 ? 1.5 : 1)) continue;   // wie scan(): laut = weiter sichtbar
    const dh = Math.hypot(dx, dz) || 1;
    if (dist < 7 || (dx * fx + dz * fz) / dh > cosHalf) _pick.push(e === bot.target ? -1 : dist, e);
  }
  const m = _pick.length >> 1;
  if (m <= cap) return null;
  _idx.length = 0;
  for (let i = 0; i < m; i++) _idx.push(i * 2);
  _idx.sort(byPick);
  _seen.clear();
  const near = Math.ceil(cap / 2);                                    // Ziel + die nächsten …
  for (let k = 0; k < near; k++) _seen.add(_pick[_idx[k] + 1]);
  const rest = m - near, off = (bot.scanRot = ((bot.scanRot | 0) + cap - near) % rest);   // … und reihum der Rest, damit jeder Gegner drankommt
  for (let k = 0; k < cap - near; k++) _seen.add(_pick[_idx[near + (off + k) % rest] + 1]);
  return _seen;
}
const _idx = [], byPick = (a, b) => _pick[a] - _pick[b];

function foliage(S, a, b) {
  const w = S.ctx.world;
  if (w && typeof w.foliageBetween === 'function') {
    const d = w.foliageBetween(a, b);
    if (typeof d === 'number' && d > 0) return d > 1 ? 1 : d;
  }
  return 0;
}

function scan(bot, step, S, L) {
  const D = bot.diff, ph = S.ctx.physics, now = S.time;
  bot.eyePosition(_eye);
  const fx = -Math.sin(bot.yaw), fz = -Math.cos(bot.yaw);
  const cosHalf = Math.cos((D.fov * Math.PI) / 360);
  const baseRange = D.viewDist * (bot.role === 'sniper' ? 1.8 : 1) * (bot.aimRaised > 0.7 ? 1 : 0.85);
  const enemies = L ? L.enemiesNear(bot, baseRange * 1.5, _near) : S.enemiesOf(bot);   // Raster statt Vollliste
  const cap = L ? L.losCap(bot) : Infinity;
  const allow = cap < enemies.length ? pickChecks(bot, enemies, cap, baseRange, fx, fz, cosHalf, S) : null;
  if (L) _seen2.clear();
  let best = null, bestScore = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) { bot.spot.delete(e.id); continue; }
    let spot = bot.spot.get(e.id) || 0;
    if (L) _seen2.add(e.id);
    const dx = e.position.x - bot.position.x, dz = e.position.z - bot.position.z;
    const dy = e.position.y - bot.position.y;
    const dist = Math.hypot(dx, dz, dy);
    const loud = now - (S.shotTime.get(e.id) || -99) < 0.7;
    const range = baseRange * (loud ? 1.5 : 1);
    let visible = false, dens = 0;
    if (dist < range) {
      const dh = Math.hypot(dx, dz) || 1;
      const inCone = dist < 7 || (dx * fx + dz * fz) / dh > cosHalf;
      if (inCone && allow && !allow.has(e)) { bot.spot.set(e.id, Math.max(0, spot - L.capFade * step)); continue; }   // nicht geprüft (Obergrenze je Blick): langsam vergessen
      if (inCone) {
        const eh = e.height;
        _chest.set(e.position.x, e.position.y + eh * 0.55, e.position.z);
        _head.set(e.position.x, e.position.y + eh - 0.2, e.position.z);
        if (L) L.spend(1);
        if (ph.lineOfSight(_eye, _chest)) { visible = true; bot.seePoint = 0; }
        else if ((L && L.spend(1), ph.lineOfSight(_eye, _head))) { visible = true; bot.seePoint = 1; }
        if (visible && S.ctx.match.frontline && S.ctx.match.frontline.support.smokeBlocks(_eye, _chest)) visible = false;   // Frontlinie: Rauchwolke
        if (visible && S.ctx.classes && S.ctx.classes.gadgets.smokeBlocks(_eye, _chest)) visible = false;                    // Gadget Nebelkerze
        if (visible) { if (L) L.spend(1); dens = foliage(S, _eye, _chest); }
      }
    }
    if (visible) {
      const sp = Math.hypot(e.velocity.x, e.velocity.z);
      let rate = 1 / Math.max(0.06, D.reaction);
      rate *= Math.max(0.25, 1.15 - dist / range);
      if (e.lying) rate *= dist > 45 && !loud ? 0.2 : 0.4;            // liegend, weit weg und still: kaum zu entdecken
      else if (e.crouching) rate *= 0.65;
      if (sp > 3) rate *= 1.2;
      if (loud) rate *= 2.5;
      rate *= 1 - 0.85 * dens;
      if (e.isPlayer && D.accuracy < 0.3) rate *= 0.6;   // beginner friendly
      if (bot.target === e) rate *= 3;
      spot = Math.min(1.2, spot + rate * step);
      if (S.memory && spot >= 0.6) { noteSeen(bot, e, now); S.memory.addPresence(bot.team, e.position.x, e.position.z, 0.25); }   // recall + memory grid
      if (bot.target === e || spot >= 1) {
        if (spot >= 0.99) {
          const score = dist * (bot.target === e ? 0.6 : 1) * (e.vehicle ? 0.35 : 1);   // enemy drivers first
          if (score < bestScore) { bestScore = score; best = e; }
        }
      }
    } else {
      spot = Math.max(0, spot - 0.5 * step);
    }
    bot.spot.set(e.id, spot);
  }
  if (L) { _fade.bot = bot; _fade.d = 0.5 * step; bot.spot.forEach(fadeSpot); }   // außer Reichweite: langsam vergessen
  if (best) {
    if (bot.target !== best || bot.called) acquire(bot, best, S);   // gerufene Bots kennen den Gegner, reagieren beim ersten Blick aber wie alle anderen
    bot.targetSeenT = now;
    bot.lastKnown.copy(best.position);
    bot.lastKnownT = now;
    bot.huntUntil = now + hunDur(D);
  }
}

function hunDur(D) { return D.reaction < 0.3 ? 9 : D.reaction < 0.4 ? 7 : D.reaction < 0.6 ? 4 : 2; }

function acquire(bot, e, S) {
  bot.target = e; bot.called = false;
  bot.fireAfter = S.time + bot.diff.reaction * bot.persona.react * (0.25 + Math.random() * 0.4);
  if (e.isPlayer) bot.fireAfter = Math.max(bot.fireAfter, S.time + (bot.diff.humanDelay ?? 0.3) + bot.diff.reaction * (0.5 + Math.random() * 0.3));   // fair reaction time vs the human (shrinks on hard / elite)
  bot.burstLeft = 0; bot.burstPause = 0;
  bot.trackT = 0;
  bot.cs = bot.cs === 1 ? 1 : bot.cs;
  S.shareContact(bot, e);
}

/** A shot was fired somewhere. Bots of the other team within earshot turn / investigate. */
export function hearShot(S, shooter, origin, weaponId, hearMul) {
  const stamp = S.time;
  if (shooter._heardStamp === stamp) return;       // de-dup (own call + 'shot' event)
  shooter._heardStamp = stamp;
  S.shotTime.set(shooter.id, stamp);
  const range = (weaponId === 'sniper' ? 150 : weaponId === 'pistol' ? 45 : 62) * (hearMul || 1);   // hearMul: suppressor < 1, muzzle brake > 1
  const r2 = range * range;
  const bots = S.bots;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.team === shooter.team) continue;
    const dx = origin.x - b.position.x, dz = origin.z - b.position.z;
    if (dx * dx + dz * dz > r2) continue;
    if (S.memory) noteHeard(b, origin.x, origin.z, S.time);   // short memory (bearing + blurred position)
    if (b.target && S.time - b.targetSeenT < 1.5) continue;   // busy
    onHeard(b, origin.x, origin.z, S, origin.y - 1.7);
  }
}

function onHeard(b, x, z, S, y) {
  if (S.time - b.alertT < 0.4) return;
  b.alertT = S.time; b.alertX = x; b.alertZ = z;
  b.alertY = y - S.ctx.physics.heightAt(x, z) > 1.6 ? y : undefined;
  b.alertR = Math.random();
  if (b.holdT > 0 && b.diff.reaction < 0.5) b.holdT = Math.min(b.holdT, 0.3);
}

/** Bot was hit: remember attacker, turn toward them. */
export function onDamaged(S, ev) {
  const b = ev.target;
  if (!(b instanceof S.BotClass)) return;
  b.lastHitT = S.time;
  const a = ev.attacker;
  b.body.doFlinch(b, a && a.position);
  if (!a || a === b || a.team === b.team || !a.alive) return;
  b.lastKnown.copy(a.position);
  b.lastKnownT = S.time;
  b.alertT = S.time; b.alertX = a.position.x; b.alertZ = a.position.z;
  b.alertY = a.position.y - S.ctx.physics.heightAt(a.position.x, a.position.z) > 1.6 ? a.position.y : undefined;
  b.alertR = 0;                                    // hit -> always investigate
  // we know where he is: spotting is much easier right now
  b.spot.set(a.id, Math.max(b.spot.get(a.id) || 0, 0.7));
  b.scanT = Math.min(b.scanT, 0.03);
  if (!b.target || S.time - b.targetSeenT > 1) {
    b.huntUntil = S.time + 4;
    if (!b.target) b.target = a;
  }
  b.relocateHint = true;
  if (S.memory) noteSeen(b, a, S.time);
}
