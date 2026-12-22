// Shared parts of the gadget effects (docs/archiv 17, E3): throw arc, shootable gadget bodies, limits, status effects (stun, boost).
// Damage to actors only through ctx.match.applyDamage (the gadget files); this file only damages gadget bodies.
import * as THREE from 'three';
import { WEAPONS, MAP } from '../../config.js';
import { thrown } from './fx-models.js';

const S = { ctx: null };
const systems = [], targets = [], projectiles = [];
const GRAV = 16;
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _f = new THREE.Vector3(), _t = new THREE.Vector3();
const _down = new THREE.Vector3(0, -1, 0);

/** A gadget file registers its per-frame logic: { update(ctx, dt), clear(ctx) }. */
export const addSystem = (s) => { systems.push(s); };
export const toast = (t) => { const u = S.ctx && S.ctx.classes && S.ctx.classes.ui; if (u) u.toast(t); };
export const play = (name, pos, opts) => { try { if (S.ctx.audio) S.ctx.audio.play(name, pos || null, opts); } catch (e) { /* sound is optional */ } };

/** Aim ray of an actor: player = camera, bot = eye + view. A bot rule may set actor.gadgetAim (Vector3) / actor.gadgetSpeed. */
export function aimOf(ctx, a) {
  if (a.gadgetAim) { a.eyePosition(_o); _d.copy(a.gadgetAim).normalize(); }
  else if (a.isPlayer) { _o.copy(ctx.camera.position); ctx.camera.getWorldDirection(_d); }
  else { a.eyePosition(_o); a.forward(_d); }
  return { o: _o, d: _d };
}

/** Ground point ahead of an actor (mine-like placement) or null (water / no ground / wall right in front). */
export function groundAhead(ctx, a, dist = 1.3) {
  a.flatForward(_f); a.eyePosition(_o);
  const wall = ctx.physics.raycast(_o, _f, dist + 0.4, { actors: false });
  if (wall && wall.distance < dist) { if (wall.distance < 0.7) return null; dist = wall.distance - 0.35; }
  _o.set(a.position.x + _f.x * dist, a.position.y + 1.4, a.position.z + _f.z * dist);
  const h = ctx.physics.raycast(_o, _down, 4, { actors: false });
  if (!h || h.point.y < MAP.waterLevel + 0.1) return null;
  return { x: h.point.x, y: h.point.y, z: h.point.z, normal: h.normal, yaw: a.yaw, fx: _f.x, fz: _f.z };
}

/** Throw a canister: onLand(p) when it hits something (no fuse), or onFuse(p) `fuse` s after the throw (it keeps rolling meanwhile). */
export function launch(ctx, actor, speed, o) {
  const { o: org, d } = aimOf(ctx, actor);
  const sp = actor.gadgetSpeed || speed;
  const mesh = thrown(o.color);
  const p = { owner: actor, team: actor.team, pos: org.clone().addScaledVector(d, 0.6), vel: d.clone().multiplyScalar(sp), age: 0, landed: false, fuse: o.fuse || 0, onLand: o.onLand, onFuse: o.onFuse, mesh, done: false };
  p.vel.y += 2.2;
  if (actor.velocity) { p.vel.x += actor.velocity.x * 0.4; p.vel.z += actor.velocity.z * 0.4; }
  mesh.position.copy(p.pos); ctx.scene.add(mesh);
  projectiles.push(p);
  play('grenade_throw', actor.isPlayer ? null : actor.position);
  return p;
}

function land(p) { p.landed = true; p.vel.set(0, 0, 0); }
function stepProjectile(ctx, p, dt) {
  const P = ctx.physics;
  p.age += dt;
  if (!p.landed) {
    _d.copy(p.vel).multiplyScalar(dt);
    const len = _d.length();
    if (len > 1e-4) {
      _n.copy(_d).divideScalar(len);
      const h = P.raycast(p.pos, _n, len + 0.1, { actors: false });
      if (h) { p.pos.copy(h.point).addScaledVector(h.normal, 0.1); land(p); } else p.pos.add(_d);
    }
    p.vel.y -= GRAV * dt;
    const gy = P.heightAt(p.pos.x, p.pos.z) + 0.1;
    if (!p.landed && p.pos.y <= gy) { p.pos.y = gy; land(p); }
    p.mesh.position.copy(p.pos); p.mesh.rotation.x += dt * 9;
  }
  if (p.fuse > 0) { if (p.age >= p.fuse) { p.done = true; if (p.onFuse) p.onFuse(p); } }
  else if (p.landed || p.age > 7) { p.done = true; if (p.onLand) p.onLand(p); }
}

/** Drop the oldest entries of `list` while the owner / team limits of `def` are exceeded. e.kill() must remove e from list. */
export function enforce(list, e, def) {
  if (def.maxActiveOwner) { const own = list.filter((x) => x.owner === e.owner); while (own.length > def.maxActiveOwner) own.shift().kill(); }
  if (def.maxActiveTeam) { const tm = list.filter((x) => x.team === e.team); while (tm.length > def.maxActiveTeam) tm.shift().kill(); }
}

// ---------------------------------------------------------------- shootable gadget bodies (turret, drone, sensor, beacon, charge)
/** t = { pos: Vector3, r, team, hp, dead, onDeath(by) }. Enemy bullets (event 'shot') and explosions damage it. */
export const addTarget = (t) => { targets.push(t); return t; };
export function removeTarget(t) { const i = targets.indexOf(t); if (i >= 0) targets.splice(i, 1); }
export function hurtTarget(t, dmg, by) {
  if (t.dead) return;
  t.hp -= dmg;
  if (by && by.isPlayer) play('hitmarker');
  if (t.hp <= 0) { t.dead = true; if (t.onDeath) t.onDeath(by); }
}

function onShot({ shooter, weapon, origin, dir }) {
  const ctx = S.ctx, w = WEAPONS[weapon];
  if (!shooter || !w || w.projectile || !origin || !dir) return;
  for (const t of targets.slice()) {
    const mend = w.repairRate && t && t.repairable && t.team === shooter.team;   // torch mends the own team's repairable gadget
    if (!t || t.dead || (t.team === shooter.team && !mend)) continue;
    _t.subVectors(t.pos, origin);
    const proj = _t.dot(dir);
    if (proj < 0 || proj > w.range) continue;
    const perp2 = _t.lengthSq() - proj * proj;
    if (perp2 > t.r * t.r) continue;
    _n.copy(origin).addScaledVector(dir, Math.max(0, proj - Math.sqrt(t.r * t.r - perp2)));
    if (!ctx.physics.lineOfSight(origin, _n)) continue;
    if (mend) mendTarget(t, w.repairRate * (w.beam ? 60 / w.rpm : 1)); else hurtTarget(t, w.damage, shooter);
  }
}
/** Heal a repairable gadget body (turret) up to its maxHp. Returns the amount healed. */
export function mendTarget(t, amount) {
  if (!t || t.dead || !t.repairable || amount <= 0) return 0;
  const before = t.hp; t.hp = Math.min(t.maxHp, t.hp + amount);
  return t.hp - before;
}
/** Damaged repairable gadget of the actor's team within r metres (engineer repair ability), or null. */
export function damagedTargetNear(actor, r = 4.2) {
  let best = null, bd = r;
  for (const t of targets) {
    if (t.dead || !t.repairable || t.team !== actor.team || t.hp >= t.maxHp - 0.5) continue;
    const d = Math.hypot(t.pos.x - actor.position.x, t.pos.z - actor.position.z);
    if (d < bd && Math.abs(t.pos.y - actor.position.y) < 4) { bd = d; best = t; }
  }
  return best;
}
function onExplosion({ position, radius, owner, structure }) {
  if (!owner) return;
  for (const t of targets.slice()) {
    if (!t || t.dead || t.team === owner.team) continue;
    const d = t.pos.distanceTo(position), reach = radius + t.r;
    if (d < reach) hurtTarget(t, Math.max(40, (structure || 200) * 0.5) * (1 - d / reach), owner);
  }
}

// ---------------------------------------------------------------- status: stun (flash), boost / tired (sprintshot)
/** Stun an actor for `sec` seconds: bots stop thinking (ai/bot.js), the player moves slowly (player.js gadgetSpeedMul). */
export function stun(ctx, actor, sec) { actor.stunUntil = Math.max(actor.stunUntil || 0, ctx.time + sec); }
const statusSystem = {
  update(ctx) {
    const pl = ctx.player;
    if (!pl) return;
    const t = ctx.time, b = pl.fxBoost, tr = pl.fxTired;
    let m = 1, draw = 1;
    if (b && t < b.until) { m = b.mul; draw = b.draw; } else if (tr && t < tr.until) m = tr.mul;
    if (pl.stunUntil > t) m *= 0.35;
    pl.gadgetSpeedMul = m; pl.gadgetDrawMul = draw;
  },
  clear(ctx) { const pl = ctx.player; if (pl) { pl.fxBoost = pl.fxTired = null; pl.stunUntil = 0; pl.gadgetSpeedMul = pl.gadgetDrawMul = 1; } },
};

export function clearAll() {
  for (const p of projectiles) S.ctx.scene.remove(p.mesh);
  projectiles.length = 0; targets.length = 0;
  for (const s of systems) if (s.clear) s.clear(S.ctx);
}

export function setupCommon(ctx) {
  S.ctx = ctx;
  systems.unshift(statusSystem);
  ctx.events.on('matchStart', clearAll);
  ctx.events.on('shot', onShot);
  ctx.events.on('explosion', onExplosion);
  ctx.events.on('spawn', ({ actor }) => { if (actor) { actor.fxBoost = actor.fxTired = null; actor.stunUntil = 0; if (actor.isPlayer) { actor.gadgetSpeedMul = actor.gadgetDrawMul = 1; } } });
}

export function updateFx(dt) {
  const ctx = S.ctx;
  if (!ctx || !ctx.match || ctx.paused) return;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    stepProjectile(ctx, p, dt);
    if (p.done) { ctx.scene.remove(p.mesh); projectiles.splice(i, 1); }
  }
  for (const s of systems) s.update(ctx, dt);
}
