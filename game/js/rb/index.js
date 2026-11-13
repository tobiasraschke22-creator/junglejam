// Rigid-body physics (cannon-es) for debris, collapsing structures and ragdolls.
//   createRigidWorld(ctx) -> { world, update(dt), addBody(body, opts), remove(body), explosion(pos, radius, impulse), ... }
// Terrain = lazily built Heightfield tiles; static colliders of ctx.physics are mirrored lazily near active bodies.
import * as CANNON from 'cannon-es';
import { GROUP, SURF } from './groups.js';
import { installTerrainContacts } from './terrain.js';
import { createMirror } from './mirror.js';
import { createActorContacts } from './actors.js';
import { createBudget } from './budget.js';

const BUDGET = { low: 50, medium: 150, high: 250 };
const SOLVER = { low: 5, medium: 7, high: 10 };
const MIRROR_BUDGET = { low: 18, medium: 30, high: 48 };
const MIRROR_MAX = { low: 220, medium: 400, high: 700 };          // hard cap on static copies in the cannon world
// debris lifetime per stage: seconds a resting piece stays, distance beyond which loose pieces fade fast, life cap, settled-chunk limit
const CFG = { low: { sleepLife: 2.5, far: 45, cap: 12, persistent: 24 }, medium: { sleepLife: 4, far: 65, cap: 20, persistent: 32 }, high: { sleepLife: 5, far: 80, cap: 40, persistent: 40 } };
const SLEEP = { low: [0.6, 0.3], medium: [0.45, 0.45], high: [0.4, 0.5] };
const STEP = { low: [1 / 40, 2], medium: [1 / 60, 3], high: [1 / 60, 3] };

export function createRigidWorld(ctx) {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -18, 0) });
  world.allowSleep = true;
  world.broadphase = new CANNON.SAPBroadphase(world);
  const qk = ctx.quality?.key in BUDGET ? ctx.quality.key : 'medium';
  world.solver.iterations = SOLVER[qk];
  const [fixedDt, maxSub] = STEP[qk];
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

  const terrain = installTerrainContacts(ctx, world, materials.ground);
  const cfg = CFG[qk];
  const maxInit = BUDGET[ctx.quality?.key] || BUDGET.medium;
  const list = [];          // entries, oldest first
  let budget = null;
  const mirror = createMirror(ctx, world, materials, { max: () => Math.max(40, Math.round(MIRROR_MAX[qk] * (budget?.scale ?? 1))), stale: cfg.sleepLife + 1, ms: { low: 2, medium: 3, high: 4 }[qk] });
  const stepHooks = [];
  const preHooks = [];
  world.addEventListener('preStep', () => { for (let i = preHooks.length - 1; i >= 0; i--) { if (preHooks[i]() === false) preHooks.splice(i, 1); } });
  const prof = { mirror: 0, step: 0, age: 0, actors: 0, hooks: 0, total: 0 };
  const woke = [];
  const seen = new Set();
  const actorContacts = createActorContacts(ctx, () => list);
  let now = 0, refreshT = 0, mirrorPending = false;
  const _from = new CANNON.Vec3(), _to = new CANNON.Vec3(), _imp = new CANNON.Vec3(), _rel = new CANNON.Vec3();
  const _res = new CANNON.RaycastResult();

  function wakeNear(x, z, r) {
    for (const e of list) {
      const p = e.body.position;
      if (Math.abs(p.x - x) < r + 2 && Math.abs(p.z - z) < r + 2) e.body.wakeUp();
    }
  }

  ctx.events.on('terrainChanged', (b) => {
    const bb = { minX: b.minX ?? b.x - b.radius, maxX: b.maxX ?? b.x + b.radius, minZ: b.minZ ?? b.z - b.radius, maxZ: b.maxZ ?? b.z + b.radius };
    wakeNear((bb.minX + bb.maxX) / 2, (bb.minZ + bb.maxZ) / 2, Math.max(bb.maxX - bb.minX, bb.maxZ - bb.minZ) / 2 + 2);
  });

  // cannon-es iterates world.bodies by a cached length inside step(); removing a body from an
  // event fired during the step (sleep, collide) corrupts that loop. Queue such removals instead.
  let stepping = false;
  const deferredRemovals = [];
  const rawRemoveBody = world.removeBody.bind(world);
  world.removeBody = (b) => {
    if (stepping) { if (!deferredRemovals.includes(b)) deferredRemovals.push(b); }
    else rawRemoveBody(b);
  };

  function dispose(e) {
    const i = list.indexOf(e);
    if (i >= 0) list.splice(i, 1);
    world.removeBody(e.body);
    e.onDispose?.(e.body, e);
  }

  const api = {
    world, materials, GROUP, CANNON, max: maxInit, sleep: SLEEP[qk], cfg,
    get count() { return list.length; },
    get mirrorCount() { return mirror.count; },
    get terrainContacts() { return terrain.lastContacts; },
    /** Register a dynamic body. opts: { life, persistent, pinned, onDispose(body, entry), onSleep, onWake } */
    addBody(body, opts = {}) {
      const e = { body, age: 0, life: opts.life ?? (10 + Math.random() * 4), persistent: !!opts.persistent, pinned: !!opts.pinned, onDispose: opts.onDispose, onSleep: opts.onSleep, onWake: opts.onWake, fade: 1 };
      body.userData = body.userData || {};
      body.userData.entry = e;
      world.addBody(body);
      body.addEventListener('sleep', () => e.onSleep?.(body, e));
      body.addEventListener('wakeup', () => e.onWake?.(body, e));
      list.push(e);
      budget.enforce(e);   // over the cap: farthest / resting / oldest pieces go first
      let pers = list.filter((x) => x.persistent && !x.pinned);   // pinned (vehicles) never count towards, nor fall victim to, the cap
      while (pers.length > cfg.persistent) { dispose(pers.shift()); }
      return body;
    },
    remove(body) {
      const e = body.userData?.entry;
      if (e && list.includes(e)) dispose(e);
      else world.removeBody(body);
    },
    /** Closest dynamic body hit by a ray (dir normalised). -> { body, point, normal, distance } | null */
    raycast(origin, dir, maxDist = 100) {
      if (!list.length) return null;
      _from.set(origin.x, origin.y, origin.z);
      _to.set(origin.x + dir.x * maxDist, origin.y + dir.y * maxDist, origin.z + dir.z * maxDist);
      _res.reset();
      world.raycastClosest(_from, _to, { collisionFilterMask: GROUP.BIG | GROUP.SMALL, skipBackfaces: true }, _res);
      if (!_res.hasHit || !_res.body) return null;
      const h = _res.hitPointWorld, n = _res.hitNormalWorld;
      return { body: _res.body, point: { x: h.x, y: h.y, z: h.z }, normal: { x: n.x, y: n.y, z: n.z }, distance: _res.distance };
    },
    /** Push a body at a world point (impulse vector in N·s, e.g. bullet mass*speed). */
    impulse(body, point, impulse) {
      body.wakeUp();
      _imp.set(impulse.x, impulse.y, impulse.z);
      if (point) _rel.set(point.x - body.position.x, point.y - body.position.y, point.z - body.position.z); else _rel.set(0, 0, 0);
      body.applyImpulse(_imp, _rel);
    },
    entryOf(body) { return body.userData?.entry || null; },
    onStep(fn) { stepHooks.push(fn); },
    /** fn() runs before every internal physics step (apply forces here); return false to unregister. */
    onPreStep(fn) { preHooks.push(fn); },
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
      if (!list.length) {      // nothing loose: still let stale static copies expire
        if (mirror.count) { now += Math.min(dt, 0.05); woke.length = 0; mirror.validate(now, woke); }
        return;
      }
      const T0 = performance.now();
      dt = Math.min(dt, 0.05);
      now += dt;
      refreshT += dt;
      if (refreshT > 0.15 || (mirrorPending && refreshT > 0.05)) {
        refreshT = 0;
        mirror.resetBudget(MIRROR_BUDGET[qk]);
        mirrorPending = false;
        seen.clear();
        const cam = ctx.camera.position;
        for (let pass = 0; pass < 2; pass++) {       // pass 0: near the player first, so the mirror budget goes where it is seen
          for (const e of list) {
            if (e.body.sleepState === CANNON.Body.SLEEPING) continue;
            const p = e.body.position, dx = p.x - cam.x, dz = p.z - cam.z;
            if ((dx * dx + dz * dz < 2500) !== (pass === 0)) continue;
            const key = Math.floor(p.x / 6) * 4096 + Math.floor(p.z / 6);
            if (seen.has(key)) continue;
            seen.add(key);
            if (!mirror.ensure(p.x, p.z, now)) mirrorPending = true;
          }
        }
        woke.length = 0;
        if (mirror.validate(now, woke)) mirrorPending = true;
        for (const w of woke) wakeNear(w[0], w[1], w[2]);
      }
      const T1 = performance.now();
      stepping = true;
      try { world.step(fixedDt, dt, budget.sub); } finally { stepping = false; }
      // bodies removed from inside step callbacks (e.g. 'sleep' events) are removed now
      while (deferredRemovals.length) rawRemoveBody(deferredRemovals.shift());
      const T2 = performance.now();
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        e.age += dt;
        if (!e.persistent) {
          e.fade = Math.min(1, Math.max(0, (e.life - e.age) / 1.2));
          if (e.age >= e.life || e.body.position.y < -40) { dispose(e); continue; }
        }
      }
      const T3 = performance.now();
      actorContacts(dt);
      const T4 = performance.now();
      for (const fn of stepHooks) fn(dt, list);
      const T5 = performance.now();
      budget.observe(T5 - T0);
      prof.mirror = T1 - T0; prof.step = T2 - T1; prof.age = T3 - T2; prof.actors = T4 - T3; prof.hooks = T5 - T4; prof.total = T5 - T0;
    },
    /** Re-apply the (possibly lowered) body cap at once, e.g. after auto quality changed rb.max. */
    trim() { budget.trim(); },
    prof, mirror,
    _list: list,
  };
  budget = createBudget(ctx, list, dispose, maxSub, () => api.max);
  prewarm();
  return api;

  /** A few dummy steps so the JIT / pools are warm before the first real blast. */
  function prewarm() {
    const L = (ctx.physics.limit || 100) - 4;
    const bodies = [];
    for (let i = 0; i < 10; i++) {
      const b = new CANNON.Body({ mass: 5, material: materials.wood, allowSleep: false });
      b.addShape(new CANNON.Box(new CANNON.Vec3(0.4, 0.05, 0.1)));
      b.addShape(new CANNON.Box(new CANNON.Vec3(0.1, 0.1, 0.1)), new CANNON.Vec3(0.3, 0.1, 0), new CANNON.Quaternion().setFromEuler(0.3, 0.2, 0));
      b.position.set(-L + (i % 4) * 0.5, ctx.physics.heightAt(-L, -L) + 0.4 + (i >> 2) * 0.3, -L + (i >> 2) * 0.2);
      b.collisionFilterGroup = GROUP.BIG; b.collisionFilterMask = GROUP.TERRAIN | GROUP.BIG;
      world.addBody(b); bodies.push(b);
    }
    for (let i = 0; i < 24; i++) world.step(1 / 60);
    for (const b of bodies) world.removeBody(b);
  }
}
