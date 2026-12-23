// Destruction model: props are made of Parts (one instance in a shared pool each) grouped into
// Cells (one collider each). Parts have HP, break into debris, cascade through support links.
import * as THREE from 'three';
import { MATS, REGION_POOLS, regionIndex } from './core-mats.js';
import { installBreak } from './core-break.js';
import { installDamage } from './core-damage.js';

export { MATS, REGION_POOLS, REGION_N, regionIndex } from './core-mats.js';

const MIN_HALF = 0.07;
const rnd = Math.random;
const _e = new THREE.Euler();
const _m4 = new THREE.Matrix4();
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
    if (part.trim) S.releaseChunk(part.trim, { power: 0.6, kick: part.group?.kick });   // visual trim fixed to this piece
    // everything that lost its support: share one delay per chunk key so sections fall together
    for (const q of part.supporting) {
      if (!q.alive || q.queued) continue;
      let n = 0;
      for (const s of q.supports) if (s.alive && !s.queued) n++;
      if (n < q.minSupports) S.collapse(q, 0.06 + rnd() * 0.24);
    }
  };

  installBreak(S);    // destroyPart, releaseChunk, collapse (core-break.js)
  installDamage(S);   // damage, explode, hurtPart, shade, update (core-damage.js)
  return S;
}
