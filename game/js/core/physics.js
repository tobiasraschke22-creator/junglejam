// Lightweight collision world: terrain height grid + yaw-rotated boxes + vertical cylinders,
// capsule movement for actors, and ray casts against terrain / colliders / actor hitboxes.
//
// Collider shapes (created via addBox / addCylinder):
//   box: { kind:'box', cx,cy,cz, hx,hy,hz, yaw, data, active }
//   cyl: { kind:'cyl', cx,cz, y0,y1, r, data, active }
// `data` is free-form owner info, e.g. { destructible } so weapons can route damage.
import * as THREE from 'three';
import { MAP } from '../config.js';
import { CELL, clamp } from './physics-util.js';
import { mixin } from './mixin.js';
import { PhysicsMove } from './physics-move.js';
import { PhysicsRay, actorHeadCenter } from './physics-ray.js';
import { heightAtStep, deformTerrainStep } from './physics-step.js';

export class Physics {
  constructor(grid) {
    this.grid = grid;            // from buildHeightGrid()
    this.cells = new Map();      // "ix,iz" -> Set(collider)
    this.colliders = new Set();
    this.actors = [];            // set by match: all combatants (have position, height, radius, alive)
    this._stamp = 0;
    this._nextId = 1;
    this.flood = null;           // dam flood (levolution/dam/flood.js api: active, blockAt, deepAt) or null
    this.maxTerrain = -Infinity;
    for (const h of grid.data) if (h > this.maxTerrain) this.maxTerrain = h;
    this.limit = MAP.size / 2 - MAP.border;
    if ((grid.step || 1) !== 1) { this.heightAt = heightAtStep; this.deformTerrain = deformTerrainStep; }   // coarse grid (3-km maps); 1-m maps keep the methods below
  }

  // ------------------------------------------------------------------ terrain
  heightAt(x, z) {
    const g = this.grid;
    let fx = x + g.half, fz = z + g.half;
    if (fx < 0) fx = 0; else if (fx > g.size) fx = g.size;
    if (fz < 0) fz = 0; else if (fz > g.size) fz = g.size;
    let ix = Math.floor(fx), iz = Math.floor(fz);
    if (ix >= g.size) ix = g.size - 1;
    if (iz >= g.size) iz = g.size - 1;
    const tx = fx - ix, tz = fz - iz, n = g.n, d = g.data;
    const a = d[iz * n + ix], b = d[iz * n + ix + 1], c = d[(iz + 1) * n + ix], e = d[(iz + 1) * n + ix + 1];
    // match the triangle split used by PlaneGeometry-style meshes is not critical; bilinear is close enough
    return a + (b - a) * tx + (c - a) * tz + (a - b - c + e) * tx * tz;
  }

  /**
   * Blast a crater into the height grid (bowl with a small rim). Depth is limited so repeated
   * blasts can't dig deeper than ~3 m below the original ground. Returns the changed bounds
   * { minX, minZ, maxX, maxZ } or null. Callers emit 'terrainChanged' + 'navChanged' with it.
   */
  deformTerrain(x, z, radius, depth) {
    const g = this.grid;
    if (!this._base) this._base = g.data.slice();
    const r = radius * 1.25;
    const ix0 = Math.max(0, Math.floor(x - r + g.half)), ix1 = Math.min(g.size, Math.ceil(x + r + g.half));
    const iz0 = Math.max(0, Math.floor(z - r + g.half)), iz1 = Math.min(g.size, Math.ceil(z + r + g.half));
    if (ix0 > ix1 || iz0 > iz1) return null;
    for (let iz = iz0; iz <= iz1; iz++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        const d = Math.hypot(ix - g.half - x, iz - g.half - z) / radius;
        if (d > 1.25) continue;
        let dh;
        if (d < 1) { const k = 1 - d * d; dh = -depth * k * k; }
        else { const k = (d - 1) / 0.25; dh = depth * 0.18 * Math.sin(k * Math.PI); }
        const i = iz * g.n + ix;
        g.data[i] = Math.max(this._base[i] - 3, g.data[i] + dh);
      }
    }
    return { minX: x - r, minZ: z - r, maxX: x + r, maxZ: z + r };
  }

  normalAt(x, z, out = new THREE.Vector3()) {
    if (this.flood?.active && this.flood.deepAt(x, z)) return out.set(0.97, 0.24, 0);   // deep flood water counts as a wall for walking and navigation
    const s = 0.75;
    const hl = this.heightAt(x - s, z), hr = this.heightAt(x + s, z);
    const hd = this.heightAt(x, z - s), hu = this.heightAt(x, z + s);
    return out.set(hl - hr, 2 * s, hd - hu).normalize();
  }

  // ---------------------------------------------------------------- colliders
  addBox(cx, cy, cz, hx, hy, hz, yaw = 0, data = null) {
    const c = { id: this._nextId++, kind: 'box', cx, cy, cz, hx, hy, hz, yaw, cos: Math.cos(yaw), sin: Math.sin(yaw), data, active: true, _s: 0 };
    this._insert(c);
    return c;
  }

  addCylinder(cx, cz, y0, y1, r, data = null) {
    const c = { id: this._nextId++, kind: 'cyl', cx, cz, y0, y1, r, data, active: true, _s: 0 };
    this._insert(c);
    return c;
  }

  remove(c) {
    if (!c || !this.colliders.has(c)) return;
    c.active = false;
    this.colliders.delete(c);
    for (const key of c._cells) this.cells.get(key)?.delete(c);
  }

  /** Re-index a collider after moving it (change cx/cz/yaw, then call this). */
  update(c) {
    for (const key of c._cells) this.cells.get(key)?.delete(c);
    if (c.kind === 'box') { c.cos = Math.cos(c.yaw); c.sin = Math.sin(c.yaw); }
    this._insert(c);
  }

  bounds(c) {
    if (c.kind === 'cyl') {
      return { minX: c.cx - c.r, maxX: c.cx + c.r, minZ: c.cz - c.r, maxZ: c.cz + c.r, minY: c.y0, maxY: c.y1 };
    }
    const ex = Math.abs(c.cos) * c.hx + Math.abs(c.sin) * c.hz;
    const ez = Math.abs(c.sin) * c.hx + Math.abs(c.cos) * c.hz;
    return { minX: c.cx - ex, maxX: c.cx + ex, minZ: c.cz - ez, maxZ: c.cz + ez, minY: c.cy - c.hy, maxY: c.cy + c.hy };
  }

  _insert(c) {
    this.colliders.add(c);
    const b = this.bounds(c);
    c._cells = [];
    const x0 = Math.floor(b.minX / CELL), x1 = Math.floor(b.maxX / CELL);
    const z0 = Math.floor(b.minZ / CELL), z1 = Math.floor(b.maxZ / CELL);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const key = ix + ',' + iz;
        let set = this.cells.get(key);
        if (!set) { set = new Set(); this.cells.set(key, set); }
        set.add(c);
        c._cells.push(key);
      }
    }
  }

  /** Colliders whose XZ bounds may touch the rectangle. */
  query(minX, minZ, maxX, maxZ, out = []) {
    out.length = 0;
    const s = ++this._stamp;
    const x0 = Math.floor(minX / CELL), x1 = Math.floor(maxX / CELL);
    const z0 = Math.floor(minZ / CELL), z1 = Math.floor(maxZ / CELL);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const set = this.cells.get(ix + ',' + iz);
        if (!set) continue;
        for (const c of set) if (c._s !== s) { c._s = s; out.push(c); }
      }
    }
    return out;
  }

  /** Colliders intersecting a sphere (used for explosions). */
  overlapSphere(x, y, z, r, out = []) {
    const cand = this.query(x - r, z - r, x + r, z + r, []);
    out.length = 0;
    for (const c of cand) {
      if (c.kind === 'box') {
        const dx = x - c.cx, dz = z - c.cz;
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        const qx = clamp(lx, -c.hx, c.hx) - lx, qy = clamp(y - c.cy, -c.hy, c.hy) - (y - c.cy), qz = clamp(lz, -c.hz, c.hz) - lz;
        if (qx * qx + qy * qy + qz * qz <= r * r) out.push(c);
      } else {
        const d = Math.hypot(x - c.cx, z - c.cz) - c.r;
        const dy = y < c.y0 ? c.y0 - y : y > c.y1 ? y - c.y1 : 0;
        if (Math.max(d, 0) ** 2 + dy * dy <= r * r) out.push(c);
      }
    }
    return out;
  }
}

// Capsule movement and ray casts live in their own files; their methods are copied onto Physics.
mixin(Physics, PhysicsMove);
mixin(Physics, PhysicsRay);

export { actorHeadCenter };
