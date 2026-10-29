// Rigid-body physics (cannon-es) for debris, collapsing structures and ragdolls.
//   createRigidWorld(ctx) -> { world, update(dt), addBody(body, opts), remove(body), explosion(pos, radius, impulse), ... }
// Terrain = lazily built Heightfield tiles; static colliders of ctx.physics are mirrored lazily near active bodies.
import * as CANNON from 'cannon-es';
import { GROUP, SURF } from './groups.js';
import { createTerrain } from './terrain.js';
import { createMirror } from './mirror.js';

const BUDGET = { low: 70, medium: 150, high: 250 };
const PERSISTENT_MAX = 24;

export function createRigidWorld(ctx) {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -18, 0) });
  world.allowSleep = true;
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.solver.iterations = 8;
  world.defaultContactMaterial.friction = 0.5;
  world.defaultContactMaterial.restitution = 0.1;

  const materials = {};
  for (const k of Object.keys(SURF)) materials[k] = new CANNON.Material(k);
  const keys = Object.keys(SURF);
  for (let a = 0; a < keys.length; a++) {
    for (let b = a; b < keys.length; b++) {
      const A = SURF[keys[a]], B = SURF[keys[b]];
      world.addContactMaterial(new CANNON.ContactMaterial(materials[keys[a]], materials[keys[b]], {
        friction: Math.sqrt(A[0] * B[0]), restitution: Math.max(A[1], B[1]) * 0.8,
      }));
    }
  }

  const terrain = createTerrain(ctx, world, materials.ground);
  const mirror = createMirror(ctx, world, materials);
  const max = BUDGET[ctx.quality?.key] || BUDGET.medium;
  const list = [];          // entries, oldest first
  const stepHooks = [];
  const woke = [];
  let now = 0, refreshT = 0, pruneT = 0;
  const _p = new CANNON.Vec3();

  function wakeNear(x, z, r) {
    for (const e of list) {
      const p = e.body.position;
      if (Math.abs(p.x - x) < r + 2 && Math.abs(p.z - z) < r + 2) e.body.wakeUp();
    }
  }

  ctx.events.on('terrainChanged', (b) => {
    const bb = { minX: b.minX ?? b.x - b.radius, maxX: b.maxX ?? b.x + b.radius, minZ: b.minZ ?? b.z - b.radius, maxZ: b.maxZ ?? b.z + b.radius };
    if (terrain.changed(bb)) wakeNear((bb.minX + bb.maxX) / 2, (bb.minZ + bb.maxZ) / 2, Math.max(bb.maxX - bb.minX, bb.maxZ - bb.minZ) / 2 + 2);
  });

  function dispose(e) {
    const i = list.indexOf(e);
    if (i >= 0) list.splice(i, 1);
    world.removeBody(e.body);
    e.onDispose?.(e.body, e);
  }

  const api = {
    world, materials, GROUP, max,
    get count() { return list.length; },
    get mirrorCount() { return mirror.count; },
    get tileCount() { return terrain.count; },
    /** Register a dynamic body. opts: { life, persistent, onDispose(body, entry), onSleep, onWake } */
    addBody(body, opts = {}) {
      const e = { body, age: 0, life: opts.life ?? (10 + Math.random() * 4), persistent: !!opts.persistent, onDispose: opts.onDispose, onSleep: opts.onSleep, onWake: opts.onWake, fade: 1 };
      body.userData = body.userData || {};
      body.userData.entry = e;
      terrain.ensure(body.position.x, body.position.z, now);
      mirror.ensure(body.position.x, body.position.z, now);
      world.addBody(body);
      body.addEventListener('sleep', () => e.onSleep?.(body, e));
      body.addEventListener('wakeup', () => e.onWake?.(body, e));
      list.push(e);
      // budget: recycle oldest non-persistent, then oldest persistent
      let over = list.filter((x) => !x.persistent).length - max;
      for (let i = 0; i < list.length && over > 0;) {
        if (!list[i].persistent && list[i] !== e) { dispose(list[i]); over--; } else i++;
      }
      let pers = list.filter((x) => x.persistent);
      while (pers.length > PERSISTENT_MAX) { dispose(pers.shift()); }
      return body;
    },
    remove(body) {
      const e = body.userData?.entry;
      if (e && list.includes(e)) dispose(e);
      else world.removeBody(body);
    },
    entryOf(body) { return body.userData?.entry || null; },
    onStep(fn) { stepHooks.push(fn); },
    /** Radial velocity kick (m/s at the centre, mass-scaled, linear falloff). */
    explosion(position, radius, impulse) {
      for (const e of list) {
        const b = e.body, p = b.position;
        const dx = p.x - position.x, dy = p.y - position.y, dz = p.z - position.z;
        const d = Math.hypot(dx, dy, dz);
        if (d > radius) continue;
        const f = (1 - d / radius) * impulse / (1 + b.mass / 40);
        const l = d || 1;
        b.wakeUp();
        b.velocity.x += (dx / l) * f; b.velocity.y += (dy / l) * f + f * 0.3; b.velocity.z += (dz / l) * f;
        b.angularVelocity.x += (Math.random() - 0.5) * f * 0.8;
        b.angularVelocity.y += (Math.random() - 0.5) * f * 0.8;
        b.angularVelocity.z += (Math.random() - 0.5) * f * 0.8;
      }
    },
    update(dt) {
      if (!list.length) return;
      dt = Math.min(dt, 0.05);
      now += dt;
      refreshT += dt; pruneT += dt;
      if (refreshT > 0.15) {
        refreshT = 0;
        for (const e of list) {
          if (e.body.sleepState === CANNON.Body.SLEEPING) continue;
          const p = e.body.position;
          terrain.ensure(p.x, p.z, now);
          mirror.ensure(p.x, p.z, now);
        }
        woke.length = 0;
        mirror.validate(now, woke);
        for (const w of woke) wakeNear(w[0], w[1], w[2]);
      }
      if (pruneT > 2) { pruneT = 0; terrain.prune(now); }
      world.step(1 / 60, dt, 3);
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        e.age += dt;
        if (!e.persistent) {
          e.fade = Math.min(1, Math.max(0, (e.life - e.age) / 1.2));
          if (e.age >= e.life || e.body.position.y < -40) { dispose(e); continue; }
        }
      }
      for (const fn of stepHooks) fn(dt, list);
    },
    _list: list,
  };
  void _p;
  return api;
}
