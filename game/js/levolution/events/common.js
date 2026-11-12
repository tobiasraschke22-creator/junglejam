// Shared helpers for the per-map levolution events (events/<map-id>.js): effects, area damage, quiet prop removal, nav updates.
// Rules for every event: German banner, once per round, never blocks play (all damage is noScore, nothing is placed on players).
import * as THREE from 'three';
import { createLevoFx } from '../fx.js';

export const rnd = Math.random;
export const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** Effects shared by the events: the tower's set when the map has one (berlin-winter), otherwise a private one. */
export function sharedFx(ctx) {
  const own = ctx.levolution?.L?.fx;
  return own ? { fx: own, own: false } : { fx: createLevoFx(ctx), own: true };
}

/** The destruct core (S): objs, fx, fire, breakables, destroyPart, removeCell ... */
export const coreOf = (ctx) => ctx.destruct?._core;

export const sound = (ctx, name, at, volume) => ctx.audio?.play?.(name, at ? v3(at.x, at.y ?? 0, at.z) : null, volume ? { volume } : undefined);

export const groundAt = (ctx, x, z) => ctx.physics.heightAt(x, z);

/** Damage every living actor within r (horizontal) of (x, z). Falls off to (1 - falloff) at the rim. Counts no score for anyone. */
export function hurtArea(ctx, x, z, r, dmg, weapon = 'debris', o = {}) {
  let n = 0;
  const fall = o.falloff ?? 0.5;
  for (const a of ctx.match?.actors || []) {
    if (!a.alive) continue;
    const dx = a.position.x - x, dz = a.position.z - z, d = Math.hypot(dx, dz);
    if (d > r) continue;
    if (o.y !== undefined && (a.position.y > o.y + (o.hy ?? 4) || a.position.y + a.height < o.y - 0.6)) continue;
    ctx.match.applyDamage(a, dmg * (1 - fall * d / r), null, { weapon, noScore: true, dir: new THREE.Vector3(dx, 0.3, dz).normalize() });
    n++;
  }
  return n;
}

/** Damage every living actor inside the rectangle [x0,x1] x [z0,z1] (full damage). */
export function hurtRect(ctx, x0, x1, z0, z1, dmg, weapon = 'debris') {
  for (const a of ctx.match?.actors || []) {
    const p = a.position;
    if (!a.alive || p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) continue;
    ctx.match.applyDamage(a, dmg, null, { weapon, noScore: true });
  }
}

/** Push living actors out of a vertical cylinder (a rock that landed on them): nobody stays stuck inside a new collider. */
export function pushOut(ctx, x, z, r) {
  for (const a of ctx.match?.actors || []) {
    if (!a.alive || a.vehicle) continue;
    const dx = a.position.x - x, dz = a.position.z - z, d = Math.hypot(dx, dz);
    if (d >= r + 0.45) continue;
    const k = (r + 0.6) / (d || 1);
    a.position.x = x + (d ? dx : 1) * k; a.position.z = z + (d ? dz : 0) * k;
  }
}

export function navDirty(ctx, b) {
  ctx.events.emit('navChanged', { minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ });
}

/** Add a static collider (cylinder) that belongs to an event and tell the bots. Returns the collider. */
export function addRockCollider(ctx, x, z, y0, y1, r, material = 'stone') {
  const c = ctx.physics.addCylinder(x, z, y0, y1, r, { static: true, material, levo: true });
  navDirty(ctx, ctx.physics.bounds(c));
  return c;
}

export function removeCollider(ctx, c) {
  if (!c) return;
  const b = ctx.physics.bounds(c);
  ctx.physics.remove(c);
  navDirty(ctx, b);
}

/** Props of one destruct type (S.objs), e.g. 'hut', 'clothesline', 'crane'. */
export const objsOfType = (ctx, type) => (coreOf(ctx)?.objs || []).filter((o) => o.type === type);

export const nearest = (list, x, z) => list.reduce((best, o) => (!best || Math.hypot(o.x - x, o.z - z) < Math.hypot(best.x - x, best.z - z) ? o : best), null);

/** Remove a destruct prop without debris (its parts leave their pools, its colliders go, bots are told). */
export function removeQuietly(S, obj) {
  for (const p of obj.parts) {
    if (!p.alive) continue;
    p.alive = false;
    S.pools[p.poolName]?.release(p.idx);
    p.idx = -1;
  }
  for (const c of obj.cells) S.removeCell(c);
}

/** Smooth 0..1 ramp. */
export const ease = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

/** Pick one entry of a list (Math.random, so every round differs). */
export const pick = (list) => list[Math.floor(rnd() * list.length)];

/** Fisher-Yates copy of a list (Math.random). */
export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
