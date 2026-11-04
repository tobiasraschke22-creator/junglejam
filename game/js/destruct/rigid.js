// Debris and collapsing structures as cannon-es rigid bodies. Every body renders through the
// instanced pools: a single part, a small splinter, or a compound chunk of several welded parts
// (wall section, tower platform, hut roof half). Settled big chunks become static colliders again.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { GROUP, surfKey } from '../rb/groups.js';

const DENS = { concrete: 2400, drum: 1700, wood: 450, bamboo: 520, stone: 2200, sandbag: 1500, metal: 140, thatch: 130, leaf: 90 };
const SHRINK = { concrete: 0.98, drum: 0.8, sandbag: 0.84, stone: 0.98, wood: 0.96, bamboo: 0.9, metal: 0.95, thatch: 0.95, leaf: 0.9 };
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bp = new THREE.Vector3();
const STATIC_MIN_MASS = 150;
const NAV_MIN_H = 0.45;   // rubble lower than the walking step height does not change the navigation grid

export function createRigid(ctx, pools) {
  const rb = ctx.rb;
  const recs = [];
  const queue = [];     // pending bodies (spread over frames)
  const PER_FRAME = { low: 6, medium: 14, high: 20 }[ctx.quality?.key] || 12;
  const QUEUE_MAX = 160;
  const statics = [];   // adopted visual-only pieces (fallen tree trunks)
  let dmgT = 0;

  const baseName = (pool) => pool.split('@')[0];

  function enqueue(items, mat, o) {
    for (const it of items) { it.pos = it.pos.clone(); it.quat = it.quat.clone(); it.size = it.size.clone(); }
    if (queue.length >= QUEUE_MAX) {
      // too many pending: drop the oldest small piece (its visual just disappears)
      const i = queue.findIndex((j) => j.items.length === 1 && !j.o.chunk);
      const d = queue.splice(i >= 0 ? i : 0, 1)[0];
      for (const it of d.items) pools[it.pool].release(it.idx);
    }
    queue.push({ items, mat, o });
    return true;
  }

  /** items: [{pool, idx, pos, quat, size, phys?, mat}] -> rec (body created, added to rb) */
  function build(items, mat, o = {}) {
    let mass = 0; const cen = new THREE.Vector3();
    for (const it of items) {
      const m = Math.max(0.15, it.size.x * it.size.y * it.size.z * (DENS[it.mat || mat] || 400));
      it.m = m; mass += m; cen.addScaledVector(it.pos, m);
    }
    cen.divideScalar(mass);
    mass = Math.min(mass, 4000);
    const body = new CANNON.Body({
      mass, material: rb.materials[surfKey(mat)], linearDamping: 0.03, angularDamping: 0.12,
      allowSleep: true, sleepSpeedLimit: rb.sleep[0], sleepTimeLimit: rb.sleep[1],
    });
    let radius = 0.1, shapes = 0;
    const parts = [];
    for (const it of items) {
      const k = SHRINK[it.mat || mat] ?? 0.95;
      if (it.phys !== false) {
        const he = new CANNON.Vec3(Math.max(0.04, it.size.x * 0.5 * k), Math.max(0.04, it.size.y * 0.5 * k), Math.max(0.04, it.size.z * 0.5 * k));
        body.addShape(new CANNON.Box(he), new CANNON.Vec3(it.pos.x - cen.x, it.pos.y - cen.y, it.pos.z - cen.z), new CANNON.Quaternion(it.quat.x, it.quat.y, it.quat.z, it.quat.w));
        shapes++;
      }
      radius = Math.max(radius, it.pos.distanceTo(cen) + it.size.length() * 0.5);
      parts.push({ pool: it.pool, idx: it.idx, mat: it.mat, hide: !!it.hide, lp: new THREE.Vector3().subVectors(it.pos, cen), lq: it.quat.clone(), size: it.hide ? new THREE.Vector3(0.001, 0.001, 0.001) : it.size.clone() });
    }
    if (!shapes) body.addShape(new CANNON.Box(new CANNON.Vec3(0.3, 0.1, 0.3)));
    body.position.set(cen.x, cen.y, cen.z);
    const small = mass < 2.5;
    body.collisionFilterGroup = small ? GROUP.SMALL : GROUP.BIG;
    body.collisionFilterMask = small ? GROUP.TERRAIN | GROUP.BIG : GROUP.TERRAIN | GROUP.BIG | GROUP.SMALL;
    const rec = { body, parts, mass, mat, radius, staticOn: false, collider: null, attacker: o.attacker || null, cd: new Map(), big: mass >= STATIC_MIN_MASS && o.chunk };
    if (o.vel) body.velocity.set(o.vel.x, o.vel.y, o.vel.z);
    if (o.ang) body.angularVelocity.set(o.ang.x, o.ang.y, o.ang.z);
    body.userData = { rec };
    rb.addBody(body, {
      life: o.life == null ? undefined : Math.min(o.life, rb.cfg.cap), onDispose: () => release(rec), onSleep: () => onSleep(rec), onWake: () => onWake(rec),
    });
    recs.push(rec);
    write(rec, 1);
    o.onBody?.(rec);
    return rec;
  }

  function release(rec) {
    for (const p of rec.parts) if (p.idx >= 0) pools[p.pool].release(p.idx);
    if (rec.collider) removeCollider(rec);
    const i = recs.indexOf(rec);
    if (i >= 0) { recs[i] = recs[recs.length - 1]; recs.pop(); }
  }

  function write(rec, k) {
    const b = rec.body;
    _bq.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    _bp.set(b.position.x, b.position.y, b.position.z);
    for (const p of rec.parts) {
      _v.copy(p.lp).applyQuaternion(_bq).add(_bp);
      _q.copy(_bq).multiply(p.lq);
      _s.copy(p.size).multiplyScalar(k);
      if (k < 1) _v.y -= (1 - k) * 0.1;
      pools[p.pool].set(p.idx, _v, _q, _s);
    }
  }

  // ---------------------------------------------------------------- settle as static cover
  function removeCollider(rec) {
    const b = ctx.physics.bounds(rec.collider);
    ctx.physics.remove(rec.collider);
    if (b.maxY - b.minY > NAV_MIN_H) ctx.events.emit('navChanged', { minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ });
    rec.collider = null;
  }
  function onSleep(rec) {
    const e0 = rec.body.userData.entry;
    if (e0 && !rec.big) e0.life = Math.min(e0.life, e0.age + rb.cfg.sleepLife);
    if (!rec.big || rec.collider || rec.mass < STATIC_MIN_MASS) return;
    const b = rec.body, q = b.quaternion;
    // only settled chunks: one body axis must point (almost) straight up, the yaw comes from another axis
    _q.set(q.x, q.y, q.z, q.w);
    let upAxis = -1;
    const axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
    for (let k = 0; k < 3; k++) { axes[k].applyQuaternion(_q); if (Math.abs(axes[k].y) > 0.93) upAxis = k; }
    if (upAxis < 0) return;
    const hAx = axes[(upAxis + 1) % 3];
    const yaw = Math.atan2(-hAx.z, hAx.x);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const sh of b.shapes) {
      const i = b.shapes.indexOf(sh), off = b.shapeOffsets[i], ori = b.shapeOrientations[i], he = sh.halfExtents;
      for (let k = 0; k < 8; k++) {
        const w = new CANNON.Vec3((k & 1 ? 1 : -1) * he.x, (k & 2 ? 1 : -1) * he.y, (k & 4 ? 1 : -1) * he.z);
        ori.vmult(w, w); w.vadd(off, w); b.quaternion.vmult(w, w);
        const x = b.position.x + w.x, y = b.position.y + w.y, z = b.position.z + w.z;
        const u = x * c - z * s, v = x * s + z * c;
        if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (y1 - y0 > 3 || (u1 - u0) * (v1 - v0) > 60 || y1 - y0 < 0.25) return;
    const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
    // back to world: u = x c - z s, v = x s + z c
    const cx = mu * c + mv * s, cz = -mu * s + mv * c;
    // shrink a little: the box is an OBB approximation of a tumbled pile
    rec.collider = ctx.physics.addBox(cx, (y0 + y1) / 2, cz, Math.max(0.15, (u1 - u0) / 2 * 0.92), (y1 - y0) / 2 * 0.9, Math.max(0.15, (v1 - v0) / 2 * 0.92), yaw,
      { static: true, material: rec.mat === 'sandbag' ? 'sandbag' : rec.mat, rbBody: b });
    const e = b.userData.entry;
    if (e) e.persistent = true;
    const bb = ctx.physics.bounds(rec.collider);
    if (bb.maxY - bb.minY > NAV_MIN_H) ctx.events.emit('navChanged', { minX: bb.minX, minZ: bb.minZ, maxX: bb.maxX, maxZ: bb.maxZ });
  }
  function onWake(rec) {
    if (!rec.collider) return;
    removeCollider(rec);
    const e = rec.body.userData.entry;
    if (e) { e.persistent = false; e.age = 0; e.life = 10; }
  }

  // ---------------------------------------------------------------- per-step work
  function insideStatic(p) {
    const list = ctx.physics.query(p.x - 0.3, p.z - 0.3, p.x + 0.3, p.z + 0.3, []);
    for (const c of list) {
      if (!c.active) continue;
      if (c.kind === 'box') {
        const dx = p.x - c.cx, dz = p.z - c.cz;
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        if (Math.abs(lx) < c.hx + 0.15 && Math.abs(lz) < c.hz + 0.15 && Math.abs(p.y - c.cy) < c.hy + 0.15) return true;
      } else if (Math.hypot(p.x - c.cx, p.z - c.cz) < c.r + 0.15 && p.y > c.y0 - 0.15 && p.y < c.y1 + 0.15) return true;
    }
    return false;
  }

  function hitActors(dt) {
    const actors = ctx.match?.actors;
    if (!actors) return;
    for (const rec of recs) {
      const b = rec.body;
      if (rec.mass < 30 || b.sleepState === CANNON.Body.SLEEPING) continue;
      const sp = Math.hypot(b.velocity.x, b.velocity.y, b.velocity.z);
      if (sp < 4) continue;
      for (const a of actors) {
        if (!a.alive) continue;
        const cd = rec.cd.get(a) || 0;
        if (cd > ctx.time) continue;
        const ay = Math.max(a.position.y, Math.min(b.position.y, a.position.y + a.height));
        const d = Math.hypot(a.position.x - b.position.x, ay - b.position.y, a.position.z - b.position.z);
        if (d > rec.radius * 0.8 + 0.4) continue;
        rec.cd.set(a, ctx.time + 0.6);
        const dmg = Math.min(90, rec.mass * sp * 0.025);
        _v.set(b.velocity.x, b.velocity.y, b.velocity.z).normalize();
        ctx.match.applyDamage(a, dmg, rec.attacker, { weapon: 'debris', dir: _v.clone() });
        a.velocity && (a.velocity.x += b.velocity.x * 0.15, a.velocity.z += b.velocity.z * 0.15);
      }
    }
    void dt;
  }

  let farT = 0;
  rb.onStep((dt) => {
    farT -= dt;
    if (farT <= 0) {            // pieces far from the camera fade out sooner (nobody sees them)
      farT = 0.5;
      const cam = ctx.camera.position;
      for (const rec of recs) {
        const e = rec.body.userData.entry;
        if (!e || e.persistent || rec.far) continue;
        const dx = rec.body.position.x - cam.x, dz = rec.body.position.z - cam.z;
        if (dx * dx + dz * dz > rb.cfg.far * rb.cfg.far) { rec.far = true; e.life = Math.min(e.life, e.age + 2.5); }
      }
    }
    for (const rec of recs) {
      const e = rec.body.userData.entry;
      const sleeping = rec.body.sleepState === CANNON.Body.SLEEPING;
      if (!rec.staticOn && e && e.age > 0.35) {
        if (!insideStatic(rec.body.position) || e.age > 3) { rec.staticOn = true; rec.body.collisionFilterMask |= GROUP.STATIC; }
      }
      const fade = e && !e.persistent ? e.fade : 1;
      if (fade < 1) write(rec, Math.max(0.001, fade));
      else if (!sleeping || !rec.drawn) { write(rec, 1); rec.drawn = sleeping; }
    }
    dmgT += dt;
    if (dmgT > 0.08) { dmgT = 0; hitActors(dt); }
  });

  // ---------------------------------------------------------------- public
  const api = {
    get count() { return rb.count + statics.length; },

    /** A destroyed part continues as a rigid body in its own instance slot. */
    launch(part, vel, ang, o = {}) {
      if (part.idx < 0) return null;
      const r = enqueue([{ pool: part.poolName, idx: part.idx, pos: part.pos, quat: part.quat, size: part.size, mat: part.mat }], part.mat, { vel, ang, attacker: o.attacker, life: o.life, chunk: true });
      part.idx = -1;
      return r;
    },

    /** Like launch() but creates the body right away and returns the record (rec.body). o.mass overrides the mass. */
    launchNow(part, vel, ang, o = {}) {
      if (part.idx < 0) return null;
      const rec = build([{ pool: part.poolName, idx: part.idx, pos: part.pos.clone(), quat: part.quat.clone(), size: part.size.clone(), mat: part.mat }], part.mat, { vel, ang, attacker: o.attacker, life: o.life, chunk: false });
      part.idx = -1;
      part.alive = false;
      if (o.mass) { rec.body.mass = o.mass; rec.body.updateMassProperties(); rec.mass = o.mass; }
      return rec;
    },

    /** Extra splinter/chunk from a free slot of the same pool. */
    spawn(poolName, pos, quat, size, vel, ang, tint, o = {}) {
      if (!o.force && rb.count > rb.max * 0.85) return null;
      const pool = pools[poolName];
      const idx = pool.alloc();
      if (idx < 0) return null;
      if (tint) pool.setColor(idx, tint, 0.9);
      const mat = o.mat || (baseName(poolName) === 'crate' ? 'wood' : baseName(poolName));
      return enqueue([{ pool: poolName, idx, pos, quat, size, mat }], mat, { vel, ang, attacker: o.attacker, chunk: o.chunk, life: o.life ?? 6 + Math.random() * 3 });
    },

    /** Weld several (already released) parts into one compound rigid body. */
    chunk(parts, o = {}) {
      const items = [];
      for (const p of parts) {
        if (p.idx < 0) continue;
        items.push({ pool: p.poolName, idx: p.idx, pos: p.pos, quat: p.quat, size: p.size, mat: p.mat, phys: p.phys !== false, hide: p.hide });
        p.idx = -1;
      }
      if (!items.length) return null;
      return enqueue(items, parts[0].mat, { vel: o.vel, ang: o.ang, attacker: o.attacker, chunk: true, life: o.life ?? 14, onBody: o.onBody });
    },

    /**
     * Break a chunk apart: every visual part becomes its own rigid piece flying outward from the chunk centre
     * (hidden helper parts are just released). The compound body is removed.
     */
    splitAll(rec, o = {}) {
      const b = rec.body;
      if (!b.world) return;
      const bq = new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      const bp = new THREE.Vector3(b.position.x, b.position.y, b.position.z);
      const bv = new THREE.Vector3(b.velocity.x, b.velocity.y, b.velocity.z);
      const list = rec.parts;
      rec.parts = [];
      for (const p of list) {
        if (p.hide) { pools[p.pool].release(p.idx); continue; }
        const pos = p.lp.clone().applyQuaternion(bq).add(bp), quat = bq.clone().multiply(p.lq);
        const out = new THREE.Vector3(pos.x - bp.x, 0, pos.z - bp.z);
        const l = out.length() || 1;
        out.multiplyScalar((o.speed ?? 5) * (0.4 + Math.random() * 0.9) / l);
        out.y = 1 + Math.random() * (o.up ?? 5);
        out.addScaledVector(bv, 0.35);
        enqueue([{ pool: p.pool, idx: p.idx, pos, quat, size: p.size.clone(), mat: p.mat || 'wood' }], p.mat || 'wood',
          { vel: out, ang: new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10), attacker: rec.attacker, life: 8 + Math.random() * 4 });
      }
      rb.remove(b);
    },

    /** Visual-only piece with a long life (fallen tree trunks). */
    adopt(part, life = 40) {
      if (part.idx < 0) return;
      statics.push({ pool: part.poolName, idx: part.idx, pos: part.pos.clone(), quat: part.quat.clone(), size: part.size.clone(), age: 0, life });
      part.idx = -1;
    },

    get pending() { return queue.length; },

    update(dt) {
      // create queued bodies, at most PER_FRAME (compound chunks weigh more)
      let w = 0;
      while (queue.length && w < PER_FRAME) {
        const j = queue.shift();
        build(j.items, j.mat, j.o);
        w += 1 + Math.floor(j.items.length / 5);
      }
      for (let i = statics.length - 1; i >= 0; i--) {
        const b = statics[i];
        b.age += dt;
        const remain = b.life - b.age;
        if (remain <= 0) { pools[b.pool].release(b.idx); statics.splice(i, 1); continue; }
        if (remain < 1.2) { _s.copy(b.size).multiplyScalar(Math.max(0.001, remain / 1.2)); pools[b.pool].set(b.idx, b.pos, b.quat, _s); }
      }
    },
  };
  return api;
}
