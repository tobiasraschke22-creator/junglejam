// Lightweight collision world: terrain height grid + yaw-rotated boxes + vertical cylinders,
// capsule movement for actors, and ray casts against terrain / colliders / actor hitboxes.
//
// Collider shapes (created via addBox / addCylinder):
//   box: { kind:'box', cx,cy,cz, hx,hy,hz, yaw, data, active }
//   cyl: { kind:'cyl', cx,cz, y0,y1, r, data, active }
// `data` is free-form owner info, e.g. { destructible } so weapons can route damage.
import * as THREE from 'three';
import { MAP, PLAYER } from '../config.js';

const CELL = 8;
const EPS = 1e-6;

export class Physics {
  constructor(grid) {
    this.grid = grid;            // from buildHeightGrid()
    this.cells = new Map();      // "ix,iz" -> Set(collider)
    this.colliders = new Set();
    this.actors = [];            // set by match: all combatants (have position, height, radius, alive)
    this._stamp = 0;
    this._nextId = 1;
    this.maxTerrain = -Infinity;
    for (const h of grid.data) if (h > this.maxTerrain) this.maxTerrain = h;
    this.limit = MAP.size / 2 - MAP.border;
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

  // ------------------------------------------------------------ capsule move
  /**
   * Move a body {position (feet), velocity, radius, height, onGround} by velocity*dt with
   * collision. Gravity must already be applied to velocity.y by the caller.
   * Returns the body (onGround / inWater updated).
   */
  moveBody(body, dt, stepHeight = PLAYER.stepHeight) {
    const p = body.position, v = body.velocity, r = body.radius;
    const dist = Math.hypot(v.x, v.y, v.z) * dt;
    const steps = Math.min(10, Math.max(1, Math.ceil(dist / (r * 0.5))));
    const sdt = dt / steps;
    const wasGround = body.onGround;
    body.onGround = false;
    const cand = this.query(p.x - r - dist - 1, p.z - r - dist - 1, p.x + r + dist + 1, p.z + r + dist + 1, this._tmpList || (this._tmpList = []));

    for (let s = 0; s < steps; s++) {
      // --- horizontal
      const ox = p.x, oz = p.z;
      p.x += v.x * sdt;
      p.z += v.z * sdt;
      this._pushOut(body, cand, stepHeight);

      // steep terrain: refuse to climb walls of rock
      const gNew = this.heightAt(p.x, p.z);
      if (gNew - p.y > stepHeight) {
        const n = this.normalAt(p.x, p.z, _n);
        if (n.y < PLAYER.maxSlope) {
          // try sliding along each axis
          const gx = this.heightAt(p.x, oz), gz = this.heightAt(ox, p.z);
          if (gx - p.y <= stepHeight) { p.z = oz; }
          else if (gz - p.y <= stepHeight) { p.x = ox; }
          else { p.x = ox; p.z = oz; }
        }
      }

      // map border
      const L = this.limit;
      if (p.x < -L) { p.x = -L; v.x = Math.max(0, v.x); }
      if (p.x > L) { p.x = L; v.x = Math.min(0, v.x); }
      if (p.z < -L) { p.z = -L; v.z = Math.max(0, v.z); }
      if (p.z > L) { p.z = L; v.z = Math.min(0, v.z); }

      // --- vertical
      const feetBefore = p.y;
      p.y += v.y * sdt;
      const ground = this._groundAt(p.x, p.z, r, Math.max(feetBefore, p.y) + stepHeight, cand);

      if (v.y > 0) {
        const ceil = this._ceilingAt(p.x, p.z, r, feetBefore, body.height, cand);
        if (ceil !== null && p.y + body.height > ceil) { p.y = ceil - body.height; v.y = 0; }
      }

      if (p.y <= ground) {
        p.y = ground;
        if (v.y < 0) v.y = 0;
        body.onGround = true;
      } else if ((wasGround || body.onGround) && v.y <= 0 && p.y - ground < stepHeight + 0.05) {
        // stick to the ground when walking down slopes / off small steps
        p.y = ground;
        v.y = 0;
        body.onGround = true;
      }
    }
    body.inWater = p.y < MAP.waterLevel - 0.25;
    return body;
  }

  _pushOut(body, cand, stepHeight) {
    const p = body.position, v = body.velocity, r = body.radius;
    const feet = p.y, head = p.y + body.height;
    for (let iter = 0; iter < 2; iter++) {
      for (const c of cand) {
        if (!c.active) continue;
        let top, bottom;
        if (c.kind === 'box') { top = c.cy + c.hy; bottom = c.cy - c.hy; } else { top = c.y1; bottom = c.y0; }
        if (top <= feet + stepHeight || bottom >= head) continue;
        let nx, nz, pen;
        if (c.kind === 'box') {
          const dx = p.x - c.cx, dz = p.z - c.cz;
          const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
          const qx = clamp(lx, -c.hx, c.hx), qz = clamp(lz, -c.hz, c.hz);
          let ex = lx - qx, ez = lz - qz;
          const d2 = ex * ex + ez * ez;
          if (d2 >= r * r) continue;
          let lnx, lnz;
          if (d2 > EPS) {
            const d = Math.sqrt(d2);
            lnx = ex / d; lnz = ez / d; pen = r - d;
          } else {
            // centre inside the box: push out along the smallest axis
            const px = c.hx - Math.abs(lx), pz = c.hz - Math.abs(lz);
            if (px < pz) { lnx = Math.sign(lx) || 1; lnz = 0; pen = px + r; }
            else { lnx = 0; lnz = Math.sign(lz) || 1; pen = pz + r; }
          }
          // local -> world
          nx = lnx * c.cos + lnz * c.sin;
          nz = -lnx * c.sin + lnz * c.cos;
        } else {
          const dx = p.x - c.cx, dz = p.z - c.cz;
          const d = Math.hypot(dx, dz), min = r + c.r;
          if (d >= min) continue;
          if (d > EPS) { nx = dx / d; nz = dz / d; } else { nx = 1; nz = 0; }
          pen = min - d;
        }
        p.x += nx * pen;
        p.z += nz * pen;
        const vn = v.x * nx + v.z * nz;
        if (vn < 0) { v.x -= vn * nx; v.z -= vn * nz; }
        body.hitWall = true;
      }
    }
  }

  _groundAt(x, z, r, maxTop, cand) {
    let g = this.heightAt(x, z);
    const rr = r * 0.85;
    for (const c of cand) {
      if (!c.active) continue;
      let top;
      if (c.kind === 'box') {
        top = c.cy + c.hy;
        if (top > maxTop || top <= g) continue;
        const dx = x - c.cx, dz = z - c.cz;
        const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        const ex = lx - clamp(lx, -c.hx, c.hx), ez = lz - clamp(lz, -c.hz, c.hz);
        if (ex * ex + ez * ez > rr * rr) continue;
      } else {
        top = c.y1;
        if (top > maxTop || top <= g) continue;
        if (Math.hypot(x - c.cx, z - c.cz) > c.r + rr) continue;
      }
      g = top;
    }
    return g;
  }

  _ceilingAt(x, z, r, feet, height, cand) {
    let best = null;
    const rr = r * 0.85;
    for (const c of cand) {
      if (!c.active || c.kind !== 'box') continue;
      const bottom = c.cy - c.hy;
      if (bottom <= feet + 0.2 || bottom > feet + height + 0.6) continue;
      const dx = x - c.cx, dz = z - c.cz;
      const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
      const ex = lx - clamp(lx, -c.hx, c.hx), ez = lz - clamp(lz, -c.hz, c.hz);
      if (ex * ex + ez * ez > rr * rr) continue;
      if (best === null || bottom < best) best = bottom;
    }
    return best;
  }

  // ----------------------------------------------------------------- raycast
  /**
   * Ray cast. origin/dir are THREE.Vector3 (dir normalised).
   * opts: { terrain=true, colliders=true, actors=true, ignore: actor|null, filter: (collider)=>bool }
   * Returns null or { distance, point, normal, type:'terrain'|'collider'|'actor', collider, actor, part:'head'|'body' }
   */
  raycast(origin, dir, maxDist, opts = {}) {
    const useT = opts.terrain !== false, useC = opts.colliders !== false, useA = opts.actors !== false;
    let best = maxDist, hit = null;
    const ox = origin.x, oy = origin.y, oz = origin.z, dx = dir.x, dy = dir.y, dz = dir.z;

    if (useC) {
      const r = this._rayColliders(ox, oy, oz, dx, dy, dz, best, opts.filter);
      if (r) { best = r.t; hit = r; }
    }
    if (useA) {
      for (const a of this.actors) {
        if (!a.alive || a === opts.ignore) continue;
        const r = rayActor(ox, oy, oz, dx, dy, dz, a, best);
        if (r) { best = r.t; hit = r; }
      }
    }
    if (useT) {
      const t = this._rayTerrain(ox, oy, oz, dx, dy, dz, best);
      if (t !== null) { best = t; hit = { t, type: 'terrain' }; }
    }
    if (!hit) return null;

    const point = new THREE.Vector3(ox + dx * hit.t, oy + dy * hit.t, oz + dz * hit.t);
    let normal;
    if (hit.type === 'terrain') normal = this.normalAt(point.x, point.z);
    else if (hit.normal) normal = hit.normal;
    else normal = new THREE.Vector3(-dx, -dy, -dz);
    return { distance: hit.t, point, normal, type: hit.type, collider: hit.collider || null, actor: hit.actor || null, part: hit.part || null };
  }

  /** True if nothing (terrain/colliders) blocks the segment a->b. Actors are ignored. */
  lineOfSight(a, b, filter) {
    _d.subVectors(b, a);
    const len = _d.length();
    if (len < EPS) return true;
    _d.divideScalar(len);
    const ox = a.x, oy = a.y, oz = a.z;
    if (this._rayTerrain(ox, oy, oz, _d.x, _d.y, _d.z, len) !== null) return false;
    return !this._rayColliders(ox, oy, oz, _d.x, _d.y, _d.z, len, filter);
  }

  _rayTerrain(ox, oy, oz, dx, dy, dz, maxDist) {
    // early out: ray above highest terrain and going up
    if (oy > this.maxTerrain && dy >= 0) return null;
    const step = 0.5;
    let tPrev = 0, prevDiff = oy - this.heightAt(ox, oz);
    if (prevDiff < 0) return 0;
    for (let t = step; t <= maxDist + step; t += step) {
      const tt = Math.min(t, maxDist);
      const y = oy + dy * tt;
      if (y > this.maxTerrain && dy >= 0) return null;
      const diff = y - this.heightAt(ox + dx * tt, oz + dz * tt);
      if (diff < 0) {
        // refine
        let lo = tPrev, hi = tt;
        for (let i = 0; i < 6; i++) {
          const m = (lo + hi) * 0.5;
          const dm = oy + dy * m - this.heightAt(ox + dx * m, oz + dz * m);
          if (dm < 0) hi = m; else lo = m;
        }
        return hi;
      }
      tPrev = tt;
      prevDiff = diff;
      if (tt >= maxDist) break;
    }
    return null;
  }

  _rayColliders(ox, oy, oz, dx, dy, dz, maxDist, filter) {
    // DDA over the XZ cell grid
    let best = maxDist, hit = null;
    const s = ++this._stamp;
    let ix = Math.floor(ox / CELL), iz = Math.floor(oz / CELL);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tdx = Math.abs(dx) > EPS ? CELL / Math.abs(dx) : Infinity;
    const tdz = Math.abs(dz) > EPS ? CELL / Math.abs(dz) : Infinity;
    let tmx = Math.abs(dx) > EPS ? ((dx > 0 ? (ix + 1) * CELL - ox : ox - ix * CELL) / Math.abs(dx)) : Infinity;
    let tmz = Math.abs(dz) > EPS ? ((dz > 0 ? (iz + 1) * CELL - oz : oz - iz * CELL) / Math.abs(dz)) : Infinity;
    let tCell = 0;
    for (let guard = 0; guard < 200; guard++) {
      const set = this.cells.get(ix + ',' + iz);
      if (set) {
        for (const c of set) {
          if (c._s === s) continue;
          c._s = s;
          if (!c.active || (filter && !filter(c))) continue;
          const r = c.kind === 'box' ? rayBox(ox, oy, oz, dx, dy, dz, c, best) : rayCyl(ox, oy, oz, dx, dy, dz, c, best);
          if (r) { best = r.t; hit = r; }
        }
      }
      if (hit && best <= Math.min(tmx, tmz)) break;
      if (tmx < tmz) { tCell = tmx; tmx += tdx; ix += stepX; }
      else { tCell = tmz; tmz += tdz; iz += stepZ; }
      if (tCell > best) break;
    }
    return hit;
  }
}

// ------------------------------------------------------------------ helpers
const _n = new THREE.Vector3();
const _d = new THREE.Vector3();
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function rayBox(ox, oy, oz, dx, dy, dz, c, maxT) {
  // into box local space (yaw only)
  const px = ox - c.cx, pz = oz - c.cz, py = oy - c.cy;
  const lox = px * c.cos - pz * c.sin, loz = px * c.sin + pz * c.cos;
  const ldx = dx * c.cos - dz * c.sin, ldz = dx * c.sin + dz * c.cos;
  let tmin = -Infinity, tmax = Infinity, axis = -1, sign = 0;
  const o = [lox, py, loz], d = [ldx, dy, ldz], h = [c.hx, c.hy, c.hz];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < EPS) {
      if (o[i] < -h[i] || o[i] > h[i]) return null;
    } else {
      let t1 = (-h[i] - o[i]) / d[i], t2 = (h[i] - o[i]) / d[i];
      let s = -1;
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = i; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  if (tmax < 0) return null;
  const t = tmin >= 0 ? tmin : 0;
  if (t > maxT) return null;
  let ln = [0, 0, 0];
  if (axis >= 0) ln[axis] = sign;
  // local -> world normal
  const normal = new THREE.Vector3(ln[0] * c.cos + ln[2] * c.sin, ln[1], -ln[0] * c.sin + ln[2] * c.cos);
  return { t, type: 'collider', collider: c, normal };
}

function rayCyl(ox, oy, oz, dx, dy, dz, c, maxT) {
  const px = ox - c.cx, pz = oz - c.cz;
  const a = dx * dx + dz * dz;
  if (a < EPS) return null;
  const b = 2 * (px * dx + pz * dz), cc = px * px + pz * pz - c.r * c.r;
  const disc = b * b - 4 * a * cc;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  let t = (-b - sq) / (2 * a);
  if (t < 0) t = (-b + sq) / (2 * a) >= 0 && cc < 0 ? 0 : -1;
  if (t < 0 || t > maxT) return null;
  const y = oy + dy * t;
  if (y < c.y0 || y > c.y1) return null;
  const hx = px + dx * t, hz = pz + dz * t, l = Math.hypot(hx, hz) || 1;
  return { t, type: 'collider', collider: c, normal: new THREE.Vector3(hx / l, 0, hz / l) };
}

const HEAD_R = 0.2;
const BODY_R = 0.34;

/** Actor hitbox: head sphere + body cylinder. */
export function actorHeadCenter(a, out = new THREE.Vector3()) {
  const l = a.leanOffset;
  return out.set(a.position.x + (l ? l.x : 0), a.position.y + a.height - HEAD_R - 0.02, a.position.z + (l ? l.z : 0));
}

function rayActor(ox, oy, oz, dx, dy, dz, a, maxT) {
  const p = a.position;
  // quick reject: distance from ray to actor centre
  const cx = p.x - ox, cy = p.y + a.height * 0.5 - oy, cz = p.z - oz;
  const proj = cx * dx + cy * dy + cz * dz;
  if (proj < -1 || proj > maxT + 1) return null;
  const perp2 = cx * cx + cy * cy + cz * cz - proj * proj;
  if (perp2 > (a.height * 0.6 + 0.5) ** 2) return null;

  let best = null;
  // head
  const hy = p.y + a.height - HEAD_R - 0.02;
  const ln = a.leanOffset;
  const hx0 = ox - p.x - (ln ? ln.x : 0), hy0 = oy - hy, hz0 = oz - p.z - (ln ? ln.z : 0);
  const b = hx0 * dx + hy0 * dy + hz0 * dz;
  const c = hx0 * hx0 + hy0 * hy0 + hz0 * hz0 - HEAD_R * HEAD_R;
  const disc = b * b - c;
  if (disc >= 0) {
    const t = -b - Math.sqrt(disc);
    if (t >= 0 && t < maxT) best = { t, part: 'head' };
  }
  // body
  const bodyTop = p.y + a.height - HEAD_R * 2 - 0.02;
  const r = rayCyl(ox, oy, oz, dx, dy, dz, { cx: p.x, cz: p.z, y0: p.y, y1: bodyTop, r: BODY_R }, best ? best.t : maxT);
  if (r) best = { t: r.t, part: 'body', normal: r.normal };
  if (!best) return null;
  return { t: best.t, type: 'actor', actor: a, part: best.part, normal: best.normal };
}
