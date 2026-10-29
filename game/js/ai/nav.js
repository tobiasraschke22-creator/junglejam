// Navigation grid (2 m cells) + A* with binary heap, string-pulling smoothing and a queued path service.
import { MAP, PLAYER } from '../config.js';
import { pathDist } from '../world/layout.js';

const CELL = 2;
const LOW_COLLIDER = 0.45;      // colliders lower than this above ground are walkable
const CLEAR_DIST = 0.75;        // a cell centre must be this far from a solid collider footprint
const SQRT2 = Math.SQRT2;
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, SQRT2], [-1, 1, SQRT2], [1, -1, SQRT2], [-1, -1, SQRT2]];

export class NavGrid {
  constructor(physics) {
    this.ph = physics;
    this.half = physics.limit;
    this.n = Math.ceil((this.half * 2) / CELL);
    this.origin = -this.half;
    const N = this.n * this.n;
    this.blocked = new Uint8Array(N);
    this.cost = new Float32Array(N);
    this.height = new Float32Array(N);
    // A* scratch
    this.g = new Float32Array(N);
    this.parent = new Int32Array(N);
    this.stamp = new Uint32Array(N);       // visited-in-this-search marker
    this.closed = new Uint32Array(N);
    this.curStamp = 0;
    this.heapN = new Int32Array(N * 8);
    this.heapK = new Float32Array(N * 8);
    this.heapSize = 0;
    this.version = 0;
    this._list = [];
    this.built = false;
  }

  cellX(x) { return Math.min(this.n - 1, Math.max(0, Math.floor((x - this.origin) / CELL))); }
  cellZ(z) { return Math.min(this.n - 1, Math.max(0, Math.floor((z - this.origin) / CELL))); }
  centerX(ix) { return this.origin + (ix + 0.5) * CELL; }

  build() {
    for (let iz = 0; iz < this.n; iz++) for (let ix = 0; ix < this.n; ix++) this._evalCell(ix, iz);
    this.built = true;
    this.version++;
  }

  /** Re-evaluate cells touching a world rectangle (after destruction). */
  refresh(minX, minZ, maxX, maxZ) {
    const x0 = this.cellX(minX - 3), x1 = this.cellX(maxX + 3), z0 = this.cellZ(minZ - 3), z1 = this.cellZ(maxZ + 3);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) this._evalCell(ix, iz);
    this.version++;
  }

  _evalCell(ix, iz) {
    const ph = this.ph, i = iz * this.n + ix;
    const cx = this.centerX(ix), cz = this.centerX(iz);
    const g = ph.heightAt(cx, cz);
    this.height[i] = g;
    let blocked = 0, cost = 1;
    if (ph.normalAt(cx, cz).y < PLAYER.maxSlope) blocked = 1;
    if (g < MAP.waterLevel) cost += 2.2;
    const pd = pathDist(cx, cz);
    cost += Math.min(0.9, Math.max(0, pd - 7) / 22);
    if (!blocked) {
      const list = ph.query(cx - 3, cz - 3, cx + 3, cz + 3, this._list);
      for (let k = 0; k < list.length; k++) {
        const c = list[k];
        if (!c.active) continue;
        const b = ph.bounds(c);
        if (b.maxY - g <= LOW_COLLIDER || b.minY > g + PLAYER.height + 0.1) continue;
        let d;
        if (c.kind === 'cyl') d = Math.max(0, Math.hypot(cx - c.cx, cz - c.cz) - c.r);
        else {
          const dx = cx - c.cx, dz = cz - c.cz;
          const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
          d = Math.hypot(Math.max(0, Math.abs(lx) - c.hx), Math.max(0, Math.abs(lz) - c.hz));
        }
        if (d < CLEAR_DIST) { blocked = 1; break; }
        if (d < 1.6) cost += 0.4;
      }
    }
    this.blocked[i] = blocked;
    this.cost[i] = cost;
  }

  isBlockedAt(x, z) {
    if (x < -this.half || x > this.half || z < -this.half || z > this.half) return true;
    return this.blocked[this.cellZ(z) * this.n + this.cellX(x)] === 1;
  }

  /** Nearest free cell centre to (x,z) within maxR cells, written into out {x,z}. Returns false if none. */
  nearestFree(x, z, out, maxR = 6) {
    const cx = this.cellX(x), cz = this.cellZ(z);
    if (!this.blocked[cz * this.n + cx]) { out.x = this.centerX(cx); out.z = this.centerX(cz); return true; }
    let best = Infinity, found = false;
    for (let r = 1; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const ix = cx + dx, iz = cz + dz;
          if (ix < 0 || iz < 0 || ix >= this.n || iz >= this.n) continue;
          if (this.blocked[iz * this.n + ix]) continue;
          const px = this.centerX(ix), pz = this.centerX(iz);
          const d = (px - x) * (px - x) + (pz - z) * (pz - z);
          if (d < best) { best = d; out.x = px; out.z = pz; found = true; }
        }
      }
      if (found) return true;
    }
    return false;
  }

  /** True if a straight walk from a to b stays on free cells (with lateral clearance). */
  walkable(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) return !this.isBlockedAt(x0, z0);
    const ux = dx / len, uz = dz / len, px = -uz * 0.5, pz = ux * 0.5;
    const steps = Math.ceil(len / 0.8);
    for (let s = 0; s <= steps; s++) {
      const t = Math.min(len, s * 0.8);
      const x = x0 + ux * t, z = z0 + uz * t;
      if (this.isBlockedAt(x, z) || this.isBlockedAt(x + px, z + pz) || this.isBlockedAt(x - px, z - pz)) return false;
      // refuse sudden drops / climbs between samples
      if (s > 0) {
        const hPrev = this.height[this.cellZ(z - uz * 0.8) * this.n + this.cellX(x - ux * 0.8)];
        const hNow = this.height[this.cellZ(z) * this.n + this.cellX(x)];
        if (Math.abs(hNow - hPrev) > 1.1) return false;
      }
    }
    return true;
  }

  // ----------------------------------------------------------------- A*
  _push(node, key) {
    let i = this.heapSize++;
    const hn = this.heapN, hk = this.heapK;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hk[p] <= key) break;
      hn[i] = hn[p]; hk[i] = hk[p];
      i = p;
    }
    hn[i] = node; hk[i] = key;
  }

  _pop() {
    const hn = this.heapN, hk = this.heapK;
    const top = hn[0];
    const size = --this.heapSize;
    if (size > 0) {
      const node = hn[size], key = hk[size];
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= size) break;
        if (c + 1 < size && hk[c + 1] < hk[c]) c++;
        if (hk[c] >= key) break;
        hn[i] = hn[c]; hk[i] = hk[c];
        i = c;
      }
      hn[i] = node; hk[i] = key;
    }
    return top;
  }

  /**
   * Find a smoothed path. Returns a flat array [x0,z0,x1,z1,...] (excluding the start) or null.
   */
  findPath(sx, sz, gx, gz) {
    if (!this.built) return null;
    const n = this.n, tmp = this._tmp || (this._tmp = { x: 0, z: 0 });
    let startX = sx, startZ = sz;
    if (!this.nearestFree(sx, sz, tmp, 4)) return null;
    const s = this.cellZ(tmp.z) * n + this.cellX(tmp.x);
    if (!this.nearestFree(gx, gz, tmp, 8)) return null;
    const goalCellX = this.cellX(tmp.x), goalCellZ = this.cellZ(tmp.z);
    const goal = goalCellZ * n + goalCellX;
    const exactGoal = !this.isBlockedAt(gx, gz);
    const stamp = ++this.curStamp;
    this.heapSize = 0;
    const g = this.g, parent = this.parent, cost = this.cost, blocked = this.blocked, height = this.height;
    g[s] = 0; parent[s] = -1; this.stamp[s] = stamp;
    this._push(s, 0);
    let found = false, expanded = 0;
    while (this.heapSize > 0) {
      const cur = this._pop();
      if (this.closed[cur] === stamp) continue;
      this.closed[cur] = stamp;
      if (cur === goal) { found = true; break; }
      if (++expanded > 9000) break;
      const cz = (cur / n) | 0, cx = cur - cz * n;
      for (let k = 0; k < 8; k++) {
        const nx = cx + NB[k][0], nz = cz + NB[k][1];
        if (nx < 0 || nz < 0 || nx >= n || nz >= n) continue;
        const ni = nz * n + nx;
        if (blocked[ni] || this.closed[ni] === stamp) continue;
        if (k >= 4 && (blocked[cz * n + nx] || blocked[nz * n + cx])) continue;   // no corner cutting
        const dh = height[ni] - height[cur];
        if (dh > 1.3 || dh < -2.2) continue;
        const ng = g[cur] + NB[k][2] * (cost[ni] + cost[cur]) * 0.5 + (dh > 0 ? dh * 1.2 : 0);
        if (this.stamp[ni] !== stamp || ng < g[ni]) {
          this.stamp[ni] = stamp;
          g[ni] = ng; parent[ni] = cur;
          const ddx = Math.abs(nx - goalCellX), ddz = Math.abs(nz - goalCellZ);
          const h = (Math.max(ddx, ddz) + (SQRT2 - 1) * Math.min(ddx, ddz)) * 1.1;
          this._push(ni, ng + h);
        }
      }
    }
    if (!found) return null;
    // reconstruct (goal -> start)
    const cells = this._cells || (this._cells = []);
    cells.length = 0;
    for (let c = goal; c !== -1 && c !== s; c = parent[c]) cells.push(c);
    cells.reverse();
    const raw = [];
    for (let i = 0; i < cells.length; i++) {
      const cz = (cells[i] / n) | 0, cx = cells[i] - cz * n;
      raw.push(this.centerX(cx), this.centerX(cz));
    }
    if (exactGoal && raw.length >= 2) { raw[raw.length - 2] = gx; raw[raw.length - 1] = gz; }
    else if (exactGoal && raw.length === 0) raw.push(gx, gz);
    // string pulling
    const out = [];
    let ax = startX, az = startZ, i = 0;
    const cnt = raw.length / 2;
    while (i < cnt) {
      let far = i;
      // furthest visible node (check up to 24 nodes ahead to bound the cost)
      for (let j = Math.min(cnt - 1, i + 24); j > i; j--) {
        if (this.walkable(ax, az, raw[j * 2], raw[j * 2 + 1])) { far = j; break; }
      }
      out.push(raw[far * 2], raw[far * 2 + 1]);
      ax = raw[far * 2]; az = raw[far * 2 + 1];
      i = far + 1;
    }
    return out;
  }
}

/** Queued path searches: at most `perFrame` per update, one pending request per bot. */
export class PathService {
  constructor(nav, perFrame = 2) {
    this.nav = nav;
    this.perFrame = perFrame;
    this.queue = [];
  }

  request(bot, gx, gz) {
    bot.pathReq = { gx, gz };
    if (!bot.pathQueued) { bot.pathQueued = true; this.queue.push(bot); }
  }

  update() {
    let done = 0;
    const t0 = performance.now();
    while (this.queue.length && done < this.perFrame && performance.now() - t0 < 5) {
      const bot = this.queue.shift();
      bot.pathQueued = false;
      const req = bot.pathReq;
      if (!req || !bot.alive) continue;
      const p = this.nav.findPath(bot.position.x, bot.position.z, req.gx, req.gz);
      bot.pathReq = null;
      bot.setPath(p, req.gx, req.gz);
      done++;
    }
  }
}
