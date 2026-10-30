// Destruction model: props are made of Parts (one instance in a shared pool each) grouped into
// Cells (one collider each). Parts have HP, break into debris, cascade through support links.
import * as THREE from 'three';

export const MATS = {
  wood:    { snd: 'wood_break',  dust: [0.58, 0.46, 0.32], frag: 1 },
  bamboo:  { snd: 'wood_break',  dust: [0.6, 0.65, 0.36], frag: 1 },
  stone:   { snd: 'stone_break', dust: [0.62, 0.6, 0.54], frag: 3 },
  concrete: { snd: 'stone_break', dust: [0.68, 0.68, 0.66], frag: 3 },
  sandbag: { snd: 'sandbag_hit', dust: [0.72, 0.62, 0.44], frag: 0 },
  metal:   { snd: 'metal_hit',   dust: [0.35, 0.33, 0.3], frag: 0 },
  leaf:    { snd: 'wood_break',  dust: [0.3, 0.5, 0.2], frag: 0 },
  thatch:  { snd: 'wood_break',  dust: [0.64, 0.54, 0.32], frag: 2 },
};

export const REGION_POOLS = ['wood', 'stone', 'sandbag', 'bamboo', 'crate', 'thatch', 'barrel', 'trunk', 'foliage', 'tank'];
export const REGION_N = 3;                       // 3 x 3 map regions for the heavy pools (culling + near-only shadows)
export const regionIndex = (x, z) => Math.max(0, Math.min(REGION_N - 1, Math.floor((x + 120) / (240 / REGION_N)))) + REGION_N * Math.max(0, Math.min(REGION_N - 1, Math.floor((z + 120) / (240 / REGION_N))));
const MIN_HALF = 0.07;
const rnd = Math.random;
const _e = new THREE.Euler();
const _m4 = new THREE.Matrix4();
const _v = new THREE.Vector3();
const WHITE = { r: 1, g: 1, b: 1 };

export function createCore(ctx, pools, fx, debris) {
  const physics = ctx.physics;
  const S = {
    ctx, pools, fx, debris, physics,
    flyers: [], time: 0, budget: { dust: 24, frag: 48 }, objs: [], dirty: [], timers: [], collapseQ: [], anims: [], exploding: 0, explodeCalls: 0,
  };
  const lastSnd = {};

  S.sound = (name, pos) => {
    const t = performance.now();
    if (t - (lastSnd[name] || 0) < 70) return;
    lastSnd[name] = t;
    ctx.audio?.play?.(name, pos);
  };
  /** Heavy pools are split into 4 map quadrants so frustum culling works. */
  S.poolKey = (name, obj) => (REGION_POOLS.includes(name) ? `${name}@${regionIndex(obj.x, obj.z)}` : name);
  S.after = (sec, fn) => S.timers.push({ t: S.time + sec, fn });

  // ------------------------------------------------------------ objects & parts
  S.obj = (type, p, y) => {
    const yaw = p.rot || 0;
    const o = {
      type, p, x: p.x, z: p.z, y, yaw, c: Math.cos(yaw), s: Math.sin(yaw),
      q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
      parts: [], cells: [], hooks: {},
      toWorld(lx, ly, lz, out = new THREE.Vector3()) {
        return out.set(this.x + lx * this.c + lz * this.s, this.y + ly, this.z - lx * this.s + lz * this.c);
      },
      toLocal(p3, out = new THREE.Vector3()) {
        const dx = p3.x - this.x, dz = p3.z - this.z;
        return out.set(dx * this.c - dz * this.s, p3.y - this.y, dx * this.s + dz * this.c);
      },
    };
    S.objs.push(o);
    return o;
  };

  /**
   * spec: { pool, at:[x,y,z] (obj-local centre), size:[sx,sy,sz], rot?:[rx,ry,rz], q?, hp, mat, tint?:{r,g,b},
   *         frag?, fragPool?, fragSize?, kind? }
   */
  S.part = (obj, s) => {
    const key = S.poolKey(s.pool, obj);
    const pool = pools[key];
    const idx = pool.alloc();
    const local = new THREE.Vector3(s.at[0], s.at[1], s.at[2]);
    const size = new THREE.Vector3(s.size[0], s.size[1], s.size[2]);
    const lq = s.q ? s.q.clone() : new THREE.Quaternion().setFromEuler(_e.set(s.rot?.[0] || 0, s.rot?.[1] || 0, s.rot?.[2] || 0));
    _m4.makeRotationFromQuaternion(lq);
    const e = _m4.elements, hx = size.x / 2, hy = size.y / 2, hz = size.z / 2;
    const ext = new THREE.Vector3(
      Math.abs(e[0]) * hx + Math.abs(e[4]) * hy + Math.abs(e[8]) * hz,
      Math.abs(e[1]) * hx + Math.abs(e[5]) * hy + Math.abs(e[9]) * hz,
      Math.abs(e[2]) * hx + Math.abs(e[6]) * hy + Math.abs(e[10]) * hz,
    );
    const quat = obj.q.clone().multiply(lq);
    const pos = obj.toWorld(local.x, local.y, local.z);
    const mat = s.mat || 'wood';
    const p = {
      obj, poolName: key, idx, local, size, ext, quat, pos, mat,
      hp: s.hp ?? 60, maxHp: s.hp ?? 60, tint: s.tint || WHITE, cell: null, kind: s.kind || '',
      supports: [], supporting: [], minSupports: 0, alive: true, queued: false,
      hide: !!s.hide, frag: s.frag ?? MATS[mat].frag, fragPool: s.fragPool || null, fragSize: s.fragSize || null,
    };
    pool.set(idx, pos, quat, s.hide ? new THREE.Vector3(0.001, 0.001, 0.001) : size);
    pool.setColor(idx, p.tint);
    obj.parts.push(p);
    return p;
  };

  S.link = (upper, lowers, min = 1) => {
    upper.supports = lowers.filter(Boolean);
    upper.minSupports = Math.min(min, upper.supports.length);
    for (const l of upper.supports) l.supporting.push(upper);
  };

  // ------------------------------------------------------------ cells / colliders
  function calcBox(c) {
    const o = c.obj;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    if (c.fixed) {
      const [a, b, d] = c.fixed.at, [hx, hy, hz] = c.fixed.half;
      x0 = a - hx; x1 = a + hx; y0 = b - hy; y1 = b + hy; z0 = d - hz; z1 = d + hz;
    } else {
      for (const p of c.parts) {
        if (!p.alive) continue;
        x0 = Math.min(x0, p.local.x - p.ext.x); x1 = Math.max(x1, p.local.x + p.ext.x);
        y0 = Math.min(y0, p.local.y - p.ext.y); y1 = Math.max(y1, p.local.y + p.ext.y);
        z0 = Math.min(z0, p.local.z - p.ext.z); z1 = Math.max(z1, p.local.z + p.ext.z);
      }
    }
    const w = o.toWorld((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return {
      cx: w.x, cy: w.y, cz: w.z,
      hx: Math.max(MIN_HALF, (x1 - x0) / 2), hy: Math.max(MIN_HALF, (y1 - y0) / 2), hz: Math.max(MIN_HALF, (z1 - z0) / 2),
    };
  }

  function refit(c) {
    const b = calcBox(c), k = c.collider;
    k.cx = b.cx; k.cy = b.cy; k.cz = b.cz; k.hx = b.hx; k.hy = b.hy; k.hz = b.hz;
    physics.update(k);
  }

  /** opts: { material, fixed:{at,half}, cyl:{x,z,y0,y1,r}, handler } */
  S.cell = (obj, parts, o = {}) => {
    const c = {
      obj, parts, material: o.material || parts[0]?.mat || 'wood', handler: o.handler || null,
      fixed: o.fixed || null, dead: false, alive: parts.length, collider: null,
    };
    c.data = { destructible: c, cell: c, obj, material: c.material === 'thatch' ? 'wood' : c.material === 'concrete' ? 'stone' : c.material };
    if (o.cyl) {
      const k = o.cyl;
      c.collider = physics.addCylinder(k.x, k.z, k.y0, k.y1, k.r, c.data);
    } else {
      const b = calcBox(c);
      c.collider = physics.addBox(b.cx, b.cy, b.cz, b.hx, b.hy, b.hz, obj.yaw, c.data);
    }
    for (const p of parts) p.cell = c;
    obj.cells.push(c);
    return c;
  };

  S.removeCell = (c) => {
    if (c.dead) return;
    c.dead = true;
    const b = physics.bounds(c.collider);
    physics.remove(c.collider);
    ctx.events.emit('destroyed', { object: c, bounds: { minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ } });
    S.dirty.push(b);
  };

  // ------------------------------------------------------------ destruction
  function kickVel(dir, power) {
    const v = new THREE.Vector3();
    if (dir && power > 0) {
      v.set(dir.x, 0, dir.z);
      const l = v.length();
      if (l < 1e-3) v.set(rnd() - 0.5, 0, rnd() - 0.5); else v.divideScalar(l);
      v.multiplyScalar(power * (0.4 + rnd() * 0.7));
      v.y = Math.max(0, dir.y || 0) * power * 0.4 + 1.2 + rnd() * power * 0.3;
      v.x += (rnd() - 0.5) * power * 0.3; v.z += (rnd() - 0.5) * power * 0.3;
    } else {
      v.set((rnd() - 0.5) * 1.4, -rnd() * 0.5, (rnd() - 0.5) * 1.4);
    }
    return v;
  }
  const randAng = (k) => new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(k);

  function spawnFragments(part, n, dir, power, attacker) {
    const q = new THREE.Quaternion(), sz = new THREE.Vector3(), pp = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      if (part.fragSize) sz.set(part.fragSize[0] * (0.55 + rnd() * 0.7), part.fragSize[1] * (0.8 + rnd() * 0.4), part.fragSize[2] * (0.8 + rnd() * 0.4));
      else sz.set(part.size.x * (0.25 + rnd() * 0.4), part.size.y * (0.3 + rnd() * 0.4), part.size.z * (0.3 + rnd() * 0.4));
      sz.max(_v.set(0.05, 0.05, 0.05));
      pp.copy(part.pos).add(_v.set((rnd() - 0.5) * part.size.x * 0.5, (rnd() - 0.5) * part.size.y * 0.5, (rnd() - 0.5) * part.size.z * 0.5));
      q.copy(part.quat).multiply(new THREE.Quaternion().setFromEuler(_e.set(rnd() * 6, rnd() * 6, rnd() * 6)));
      debris.spawn(part.fragPool ? S.poolKey(part.fragPool, part.obj) : part.poolName, pp, q, sz, kickVel(dir, power), randAng(14), part.tint, { attacker });
    }
  }

  /** Bookkeeping after a part left the structure: cell collider, hooks, support cascade. */
  S.afterRelease = (part) => {
    const obj = part.obj, cell = part.cell;
    if (cell && !cell.dead) {
      cell.alive--;
      if (cell.alive <= 0) S.removeCell(cell);
      else if (!cell.handler && !cell.fixed && cell.collider.kind === 'box') {
        const old = physics.bounds(cell.collider);
        refit(cell);
        S.dirty.push(old);
      }
    }
    obj.hooks.onPart?.(part);
    // everything that lost its support: share one delay per chunk key so sections fall together
    for (const q of part.supporting) {
      if (!q.alive || q.queued) continue;
      let n = 0;
      for (const s of q.supports) if (s.alive && !s.queued) n++;
      if (n < q.minSupports) S.collapse(q, 0.06 + rnd() * 0.24);
    }
  };

  /** opts: { dir, power, vel, ang, quiet, attacker } */
  S.destroyPart = (part, opts = {}) => {
    if (!part.alive) return;
    part.alive = false;
    const m = MATS[part.mat] || MATS.wood;
    const power = opts.power ?? 3;
    const vel = opts.vel || kickVel(opts.dir, power);
    const ang = opts.ang || randAng(power > 0.5 ? 10 : 3);
    if (!opts.quiet) {
      const vol = part.size.x * part.size.y * part.size.z;
      const nd = Math.min(S.budget.dust, Math.max(1, Math.min(6, Math.round(1 + vol * 26))));
      if (nd > 0) { S.budget.dust -= nd; fx.dust(part.pos.x, part.pos.y, part.pos.z, nd, m.dust, 0.35 + Math.min(0.7, vol * 3)); }
      const nf = Math.min(S.budget.frag, part.frag);
      if (nf > 0) { S.budget.frag -= nf; spawnFragments(part, nf, opts.dir, power, opts.attacker); }
      S.sound(m.snd, part.pos);
    }
    debris.launch(part, vel, ang, { attacker: opts.attacker });
    S.afterRelease(part);
  };

  /**
   * Release several parts as ONE welded rigid chunk (wall section, roof half, tower platform).
   * opts: { dir, power, attacker, kick(centroid) -> {vel, ang} }
   */
  S.releaseChunk = (parts, opts = {}) => {
    parts = parts.filter((p) => p.alive);
    if (!parts.length) return;
    if (parts.length === 1) { S.destroyPart(parts[0], { ...opts, power: opts.power ?? 0.6 }); return; }
    const cen = new THREE.Vector3();
    for (const p of parts) { p.alive = false; p.queued = false; cen.add(p.pos); }
    cen.divideScalar(parts.length);
    const m = MATS[parts[0].mat] || MATS.wood;
    const nd = Math.min(S.budget.dust, Math.min(8, 2 + (parts.length >> 2)));
    if (nd > 0) { S.budget.dust -= nd; fx.dust(cen.x, cen.y, cen.z, nd, m.dust, 0.9, 2.0); }
    S.sound(m.snd, cen);
    const kick = opts.kick ? opts.kick(cen) : null;
    const o = parts[0].obj;
    let vel = kick?.vel, ang = kick?.ang;
    if (!vel) {
      // tip sideways (away from the shot / blast, else along the object's local z)
      const side = new THREE.Vector3(-o.s, 0, o.c);
      if (opts.dir && side.dot(opts.dir) < 0) side.negate();
      else if (!opts.dir && rnd() < 0.5) side.negate();
      vel = side.clone().multiplyScalar(0.7 + (opts.power || 0) * 0.15);
      ang = new THREE.Vector3(side.z, 0, -side.x).multiplyScalar(0.9 + rnd() * 0.6);
    }
    debris.chunk(parts, { vel, ang, attacker: opts.attacker, onBody: parts[0].group?.onBody });
    for (const p of parts) S.afterRelease(p);
  };

  const chunkKey = (p) => p.group || ((p.obj.type === 'wall' || p.obj.chunkByCell) && p.cell ? p.cell : null);
  const keyDelay = new Map();
  S.collapse = (part, delay = 0.1) => {
    if (!part.alive || part.queued) return;
    part.queued = true;
    const key = chunkKey(part);
    if (key) {
      if (!keyDelay.has(key)) keyDelay.set(key, S.time + delay);
      S.collapseQ.push({ part, t: keyDelay.get(key), key });
    } else S.collapseQ.push({ part, t: S.time + delay });
  };

  /** Instance tint: darker with damage and charring. */
  S.shade = (p) => {
    if (p.idx < 0) return;
    const r = p.maxHp > 1e8 ? 1 : Math.max(0, p.hp / p.maxHp);
    pools[p.poolName].setColor(p.idx, p.tint, (0.55 + 0.45 * r) * (1 - 0.75 * (p.char || 0)));
  };

  S.hurtPart = (part, amount, dir, attacker, point) => {
    if (!part.alive) return false;
    part.hp -= amount;
    if (part.hp <= 0) {
      part.obj.hooks.onHurt?.(part, point, dir);
      S.destroyPart(part, { dir, power: 3 + Math.min(7, amount * 0.05), attacker });
      return true;
    }
    S.shade(part);
    part.obj.hooks.onHurt?.(part, point, dir);
    const m = MATS[part.mat] || MATS.wood, p = point || part.pos;
    if (part.mat === 'metal') fx.sparks(p.x, p.y, p.z, 4);
    else { fx.chips(p.x, p.y, p.z, dir, 3, m.dust, 3.5); fx.dust(p.x, p.y, p.z, 1, m.dust, 0.25, 0.4); }
    if (part.mat === 'sandbag' || part.mat === 'metal') S.sound(m.snd, p);
    return true;
  };

  function nearest(cell, point) {
    if (!point) return cell.parts.find((p) => p.alive) || null;
    const l = cell.obj.toLocal(point);
    let best = null, bd = Infinity;
    for (const p of cell.parts) {
      if (!p.alive) continue;
      const dx = Math.max(0, Math.abs(l.x - p.local.x) - p.ext.x);
      const dy = Math.max(0, Math.abs(l.y - p.local.y) - p.ext.y);
      const dz = Math.max(0, Math.abs(l.z - p.local.z) - p.ext.z);
      const d = dx * dx + dy * dy + dz * dz + 1e-4 * (Math.abs(l.x - p.local.x) + Math.abs(l.y - p.local.y) + Math.abs(l.z - p.local.z));
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // ------------------------------------------------------------ public damage API
  S.damage = (collider, amount, point, dir, attacker) => {
    if (collider?.data?.breakable) return S.breakables ? S.breakables.damage(collider, amount, point, dir, attacker) : false;
    const cell = collider?.data?.cell;
    if (!cell || cell.dead || !collider.active) return false;
    if (cell.handler) { cell.handler.damage(amount, point, dir, attacker, false); return true; }
    const part = nearest(cell, point);
    if (!part) return false;
    return S.hurtPart(part, amount, dir, attacker, point);
  };

  S.explode = (position, radius, damage, attacker) => {
    S.exploding++;
    S.explodeCalls++;
    ctx.rb?.explosion(position, radius * 1.2, Math.min(16, 3 + damage * 0.035));
    S.breakables?.explode(position, radius, damage, attacker);
    for (const f of S.flyers.slice()) { const fp = f.pos(); if (Math.hypot(fp.x - position.x, fp.y - position.y, fp.z - position.z) < radius) S.after(0.05 + rnd() * 0.2, () => f.explode(attacker)); }
    S.fire?.igniteArea(position, radius * 0.6, attacker, damage > 60 ? 0.9 : 0.4);
    try {
    const list = physics.overlapSphere(position.x, position.y, position.z, radius);
    const seen = new Set();
    for (const k of list) {
      const cell = k.data?.cell;
      if (!cell || cell.dead || seen.has(cell)) continue;
      seen.add(cell);
      if (cell.handler) {
        const cp = k.kind === 'box' ? _v.set(k.cx, k.cy, k.cz) : _v.set(k.cx, (k.y0 + k.y1) / 2, k.cz);
        const d = Math.max(0, cp.distanceTo(position) - 0.6);
        if (d > radius) continue;
        const dir = new THREE.Vector3().subVectors(cp, position).normalize();
        cell.handler.damage(damage * (1 - d / radius), cp.clone(), dir, attacker, true);
        continue;
      }
      for (const part of cell.parts.slice()) {
        if (!part.alive) continue;
        const d = Math.max(0, part.pos.distanceTo(position) - part.ext.length() * 0.4);
        if (d >= radius) continue;
        const f = 1 - d / radius;
        const dir = new THREE.Vector3().subVectors(part.pos, position);
        dir.y += 0.4; dir.normalize();
        const dmg = damage * f;
        if (part.hp - dmg <= 0) S.destroyPart(part, { dir, power: 4 + 14 * f, attacker });
        else S.hurtPart(part, dmg, dir, attacker, part.pos);
      }
    }
    } finally {
      S.exploding--;
    }
  };

  // ------------------------------------------------------------ frame update
  function flushNav() {
    if (!S.dirty.length) return;
    const rects = S.dirty.splice(0).map((b) => ({ minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ }));
    const out = [];
    for (const r of rects) {
      let merged = false;
      for (const o of out) {
        if (r.minX <= o.maxX + 4 && r.maxX >= o.minX - 4 && r.minZ <= o.maxZ + 4 && r.maxZ >= o.minZ - 4) {
          o.minX = Math.min(o.minX, r.minX); o.minZ = Math.min(o.minZ, r.minZ);
          o.maxX = Math.max(o.maxX, r.maxX); o.maxZ = Math.max(o.maxZ, r.maxZ);
          merged = true; break;
        }
      }
      if (!merged) out.push(r);
    }
    for (const r of out) ctx.events.emit('navChanged', r);
  }

  S.update = (dt) => {
    S.time += dt;
    S.budget.dust = 24; S.budget.frag = 48;
    if (S.timers.length) {
      for (let i = S.timers.length - 1; i >= 0; i--) {
        if (S.timers[i].t <= S.time) { const f = S.timers[i].fn; S.timers.splice(i, 1); f(); }
      }
    }
    if (S.collapseQ.length) {
      let n = 0;
      const rest = [];
      for (const c of S.collapseQ) {
        if (!c.part.alive) { c.part.queued = false; continue; }
        if (c.t <= S.time && n < 10) {
          n++;
          const p = c.part;
          if (c.key) {
            keyDelay.delete(c.key);
            const members = p.group ? p.group.members.filter((q) => q.alive) : p.cell.parts.filter((q) => q.alive && q.queued);
            S.releaseChunk(members, { power: 0.6, kick: p.group?.kick });
          } else { p.queued = false; S.destroyPart(p, { power: 0.6 }); }
        } else rest.push(c);
      }
      S.collapseQ = rest;
    }
    for (let i = S.anims.length - 1; i >= 0; i--) if (S.anims[i](dt)) S.anims.splice(i, 1);
    S.fire?.update(dt);
    debris.update(dt);
    fx.update(dt);
    for (const k in pools) pools[k].flush();
    flushNav();
  };

  return S;
}
