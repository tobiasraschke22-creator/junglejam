// Temple / ruin / boardwalk groups from the world helper (ctx.world.breakables) made destructible:
// HP per group; at 0 the world hides the group (hideGroup) and the pieces tumble as rigid bodies.
import * as THREE from 'three';
import { tint } from './util.js';
import { regionIndex } from './core.js';

const rnd = Math.random;
const CAP = 26;
const UPQ = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();

export function createBreakables(S) {
  const ctx = S.ctx;
  const groups = new Map();
  const col = () => tint(rnd, [1.05, 1.05, 1.0], 0.15);

  const regionOf = regionIndex;

  function volume(shapes) {
    let v = 0;
    for (const s of shapes) v += s.r !== undefined ? Math.PI * s.r * s.r * (s.y1 - s.y0) : 8 * s.hx * s.hy * s.hz;
    return v;
  }
  function boundsOf(shapes) {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const s of shapes) {
      const e = s.r !== undefined ? s.r : Math.hypot(s.hx, s.hz);
      minX = Math.min(minX, s.cx - e); maxX = Math.max(maxX, s.cx + e); minZ = Math.min(minZ, s.cz - e); maxZ = Math.max(maxZ, s.cz + e);
    }
    return { minX, minZ, maxX, maxZ };
  }

  /** Split the group's shapes into rigid pieces (at most CAP). */
  function makePieces(shapes, wood) {
    let bx = wood ? 1.0 : 0.8, by = wood ? 0.3 : 0.5, bz = wood ? 0.6 : 0.6, dh = 0.85;
    for (let tries = 0; tries < 12; tries++) {
      const out = [];
      for (const s of shapes) {
        if (s.r !== undefined) {
          const n = Math.max(1, Math.round((s.y1 - s.y0) / dh)), h = (s.y1 - s.y0) / n;
          for (let i = 0; i < n; i++) out.push({ pool: wood ? 'bamboo' : 'drum', mat: wood ? 'wood' : 'drum', x: s.cx, y: s.y0 + h * (i + 0.5), z: s.cz, size: [2 * s.r, h * 0.98, 2 * s.r], yaw: rnd() * 6 });
        } else {
          const nx = Math.max(1, Math.round(2 * s.hx / bx)), ny = Math.max(1, Math.round(2 * s.hy / by)), nz = Math.max(1, Math.round(2 * s.hz / bz));
          const sx = 2 * s.hx / nx, sy = 2 * s.hy / ny, sz = 2 * s.hz / nz;
          const c = Math.cos(s.yaw || 0), sn = Math.sin(s.yaw || 0);
          for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
            const ox = -s.hx + sx * (i + 0.5), oz = -s.hz + sz * (k + 0.5);
            out.push({ pool: wood ? 'wood' : 'stone', mat: wood ? 'wood' : 'stone', x: s.cx + ox * c + oz * sn, y: s.cy - s.hy + sy * (j + 0.5), z: s.cz - ox * sn + oz * c, size: [sx * 0.98, sy * 0.98, sz * 0.98], yaw: s.yaw || 0 });
          }
        }
      }
      if (out.length <= CAP) return out;
      bx *= 1.2; by *= 1.2; bz *= 1.2; dh *= 1.2;
    }
    return [];
  }

  function breakGroup(g, origin, dir, attacker) {
    const desc = ctx.world?.hideGroup?.(g.id);
    groups.delete(g.id);
    if (!desc) return;
    const shapes = desc.shapes || g.shapes;
    const wood = g.type === 'wood';
    const b = boundsOf(shapes);
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const o = origin || { x: cx, y: 1, z: cz };
    const pieces = makePieces(shapes, wood);
    const pos = new THREE.Vector3(), vel = new THREE.Vector3(), ang = new THREE.Vector3(), size = new THREE.Vector3();
    for (const p of pieces) {
      pos.set(p.x, p.y, p.z);
      size.set(p.size[0], p.size[1], p.size[2]);
      _q.setFromAxisAngle(UPQ, p.yaw);
      vel.set(p.x - o.x, 0, p.z - o.z);
      const l = vel.length() || 1;
      vel.multiplyScalar((1.5 + rnd() * 3) / l);
      if (dir) { vel.x += dir.x * 2; vel.z += dir.z * 2; }
      vel.y = 1 + rnd() * 3;
      ang.set((rnd() - 0.5) * 5, (rnd() - 0.5) * 3, (rnd() - 0.5) * 5);
      const pool = p.pool === 'stone' || p.pool === 'wood' ? `${p.pool}@${regionOf(p.x, p.z)}` : p.pool === 'bamboo' ? `bamboo@${regionOf(p.x, p.z)}` : p.pool;
      S.debris.spawn(pool, pos, _q, size, vel.clone(), ang.clone(), col(), { force: true, chunk: true, life: 32, attacker, mat: p.mat });
    }
    const cy = (g.shapes[0]?.cy ?? g.shapes[0]?.y0 ?? 0) + 1;
    S.fx.dust(cx, cy, cz, 8, wood ? [0.58, 0.46, 0.32] : [0.62, 0.6, 0.54], 1.4, 3.5);
    S.sound(wood ? 'wood_break' : 'stone_break', { x: cx, y: cy, z: cz });
    ctx.events.emit('destroyed', { object: g, bounds: b });
    S.dirty.push({ minX: b.minX, minZ: b.minZ, maxX: b.maxX, maxZ: b.maxZ });
  }

  function hurt(g, amount, point, dir, attacker, origin) {
    g.hp -= amount;
    if (g.hp <= 0) { breakGroup(g, origin || point, dir, attacker); return true; }
    if (point) {
      const dust = g.type === 'wood' ? [0.58, 0.46, 0.32] : [0.62, 0.6, 0.54];
      S.fx.chips(point.x, point.y, point.z, dir, 3, dust, 3.5);
      S.fx.dust(point.x, point.y, point.z, 1, dust, 0.3, 0.4);
    }
    return true;
  }

  return {
    get count() { return groups.size; },
    init() {
      for (const b of ctx.world?.breakables || []) {
        const wood = b.type === 'wood';
        const v = volume(b.shapes);
        const hp = wood ? 60 + v * 160 : 150 + v * 95;
        groups.set(b.id, { id: b.id, type: b.type, x: b.x, z: b.z, shapes: b.shapes, hp, maxHp: hp });
      }
    },
    damage(collider, amount, point, dir, attacker) {
      const g = groups.get(collider?.data?.group);
      if (!g) return false;
      return hurt(g, amount, point, dir, attacker);
    },
    explode(position, radius, damage, attacker) {
      for (const g of [...groups.values()]) {
        const b = boundsOf(g.shapes);
        const dx = Math.max(b.minX - position.x, 0, position.x - b.maxX), dz = Math.max(b.minZ - position.z, 0, position.z - b.maxZ);
        const d = Math.hypot(dx, dz);
        if (d >= radius) continue;
        hurt(g, damage * (1 - d / radius), null, null, attacker, position);
      }
    },
  };
}
