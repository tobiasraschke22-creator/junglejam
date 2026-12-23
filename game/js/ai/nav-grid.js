// Height-aware navigation grid (surfaces, edges, flood, queries; A* lives in nav.js): 2 m cells with up to K walkable surfaces each (terrain + tops of colliders the body can
// stand on: temple tiers / stairs, boardwalks, hut floors...). Edges are verified by simulating a walk (step <= 0.45 m,
// headroom 1.8 m). A* over (cell, layer) nodes with a binary heap, string pulling on ground runs, queued path service.
import { MAP, PLAYER } from '../config.js';
import { pathDist } from '../world/layout.js';
import { CELL, CITY, K, LOW, HEAD, NB, SQRT2, cTop, cBot, footDist } from './nav-base.js';
import { pairs } from './nav-edges.js';
import { queries } from './nav-queries.js';

const DEEP = 1.2;   // m: tieferes Wasser meiden Bots fast immer (Kanal, Fluss), bleibt aber begehbar, damit Hineingefallene herausfinden

export class NavGrid {
  /** region (tiles of ai/nav-tiles.js only): { x0, z0, n, shared } = a square window of n x n cells instead of the whole map. */
  constructor(physics, region = null) {
    this.ph = physics;
    this.half = physics.limit;
    this.region = region;
    this.n = region ? region.n : Math.ceil((this.half * 2) / CELL);
    this.origin = region ? region.x0 : -this.half;
    this.originZ = region ? region.z0 : this.origin;
    const N = this.n * this.n, NK = N * K;
    this.gh = new Float32Array(N);              // terrain height at the cell centre
    this.sn = new Uint8Array(N);                // surfaces per cell
    this.sh = new Float32Array(NK);             // surface height
    this.sx = new Float32Array(NK);             // node position
    this.sz = new Float32Array(NK);
    this.sc = new Float32Array(NK);             // node cost
    this.sg = new Uint8Array(NK);               // 1 = terrain surface
    this.edge = new Uint8Array(NK * 8).fill(255);
    this.reach = new Uint8Array(NK);            // reachable from the ground layer
    this.cells = new Int32Array(NK);            // flood queue
    this.version = 0;
    this.built = false;
    this._list = []; this._cand = [];
    this._tmp = { x: 0, z: 0, y: 0 };
    this.floodDirty = false;
    this.dirtyFlag = new Uint8Array(N); this.dq = []; this.dqHead = 0;       // cells waiting for a surface rebuild
    this.pairFlag = new Uint8Array(N); this.pq = []; this.pqHead = 0;        // edge rebuilds waiting: unit = cell * 4 + direction (flag bits per cell)
    this._near = [];
    this.lastFlood = -9;
  }

  /** Colliders whose bounding box is within r of (x,z) (the physics hash returns whole 8 m buckets). */
  _nearList(x, z, r) {
    const all = this.ph.query(x - r, z - r, x + r, z + r, this._list), out = this._near;
    out.length = 0;
    for (let i = 0; i < all.length; i++) {
      const c = all[i];
      if (!c.active) continue;
      let ex, ez;
      if (c.kind === 'cyl') { ex = ez = c.r; }
      else { const ac = Math.abs(c.cos), as = Math.abs(c.sin); ex = ac * c.hx + as * c.hz; ez = as * c.hx + ac * c.hz; }
      if (Math.abs(c.cx - x) <= ex + r && Math.abs(c.cz - z) <= ez + r) out.push(c);
    }
    return out;
  }

  cellX(x) { return Math.min(this.n - 1, Math.max(0, Math.floor((x - this.origin) / CELL))); }
  cellZ(z) { return Math.min(this.n - 1, Math.max(0, Math.floor((z - this.originZ) / CELL))); }
  centerX(ix) { return this.origin + (ix + 0.5) * CELL; }
  centerZ(iz) { return this.originZ + (iz + 0.5) * CELL; }

  build() {
    const n = this.n;
    for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) this._surfaces(ix, iz);
    for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) this._pairs(ix, iz);
    this._flood();
    this.built = true;
    this.version++;
  }

  /** Queue the cells touching a world rectangle for re-evaluation (after destruction); see process(). */
  refresh(minX, minZ, maxX, maxZ) {
    const x0 = this.cellX(minX - 3), x1 = this.cellX(maxX + 3), z0 = this.cellZ(minZ - 3), z1 = this.cellZ(maxZ + 3);
    const n = this.n;
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const c = iz * n + ix;
      if (!this.dirtyFlag[c]) { this.dirtyFlag[c] = 1; this.dq.push(c); }
    }
    this.version++;
  }

  get pending() { return this.dq.length - this.dqHead + this.pq.length - this.pqHead; }

  /** Rebuild queued cells within a time budget (ms). Surfaces first, then edges, then the reachability flood. */
  process(budgetMs) {
    if (!this.pending && !this.floodDirty) return;
    const t0 = performance.now(), n = this.n;
    this._plc = -1;                             // collider list cache of nav-edges.js is stale after the last frame
    while (this.dqHead < this.dq.length) {
      const c = this.dq[this.dqHead++];
      this.dirtyFlag[c] = 0;
      const cz = (c / n) | 0, cx = c - cz * n;
      this._surfaces(cx, cz);
      this._clearEdges(cx, cz);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const jx = cx + dx, jz = cz + dz;
        if (jx < 0 || jz < 0 || jx >= n || jz >= n) continue;
        const j = jz * n + jx;
        for (let d = 0; d < 4; d++) if (!(this.pairFlag[j] & (1 << d))) { this.pairFlag[j] |= 1 << d; this.pq.push(j * 4 + d); }
      }
      this.floodDirty = true; this.floodRestart = true;
      if (performance.now() - t0 > budgetMs) return;
    }
    this.dq.length = 0; this.dqHead = 0;
    while (this.pqHead < this.pq.length) {
      const u = this.pq[this.pqHead++], c = u >> 2;
      this.pairFlag[c] &= ~(1 << (u & 3));
      const cz = (c / n) | 0, cx = c - cz * n;
      this._pairs(cx, cz, (u & 3) * 2);
      if (performance.now() - t0 > budgetMs) return;
    }
    this.pq.length = 0; this.pqHead = 0;
    if (this.floodDirty) {
      if (this.floodRun && this.floodRestart) { this.floodRun = false; this.floodRestart = false; }
      if (this._flood(Math.max(0.5, budgetMs - (performance.now() - t0)))) this.floodDirty = false;
    }
  }

  /** Drop every edge into / out of a cell whose surfaces were just rebuilt (stale layer indices). */
  _clearEdges(ix, iz) {
    const n = this.n, c = iz * n + ix, e = this.edge;
    e.fill(255, c * K * 8, (c * K + K) * 8);
    for (let d = 0; d < 8; d++) {
      const jx = ix + NB[d][0], jz = iz + NB[d][1];
      if (jx < 0 || jz < 0 || jx >= n || jz >= n) continue;
      const j = jz * n + jx;
      for (let m = 0; m < K; m++) e[(j * K + m) * 8 + (d ^ 1)] = 255;
    }
  }

  // ------------------------------------------------------------ surfaces
  _surfaces(ix, iz) {
    const ph = this.ph, n = this.n, i = iz * n + ix;
    const cx = this.centerX(ix), cz = this.centerZ(iz);
    const g = ph.heightAt(cx, cz);
    this.gh[i] = g;
    if (this.region && (cx < -this.half || cx > this.half || cz < -this.half || cz > this.half)) { this.sn[i] = 0; return; }   // tile cell beyond the map edge
    const list = this._nearList(cx, cz, 2.6);
    const cand = this._cand; cand.length = 0;
    cand.push({ h: g, x: cx, z: cz, t: 1 });
    for (let k = 0; k < list.length; k++) {
      const c = list[k];
      if (!c.active) continue;
      const tp = cTop(c);
      if (tp <= g + LOW) continue;
      const d = footDist(c, cx, cz);
      if (d <= 0.3) cand.push({ h: tp, x: cx, z: cz, t: 0 });
      else if (d <= 1.3 && c.kind === 'box' && Math.min(c.hx, c.hz) <= 1.3 && (!CITY || Math.max(c.hx, c.hz) > 1.05)) {   // city: stair treads / furniture are no "narrow decks"
        // narrow deck near the cell centre: put the node on its axis
        const dx = cx - c.cx, dz = cz - c.cz;
        let lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
        const mx = Math.max(0, c.hx - 0.3), mz = Math.max(0, c.hz - 0.3);
        lx = Math.max(-mx, Math.min(mx, lx)); lz = Math.max(-mz, Math.min(mz, lz));
        cand.push({ h: tp, x: c.cx + lx * c.cos + lz * c.sin, z: c.cz - lx * c.sin + lz * c.cos, t: 0 });
      }
    }
    cand.sort((a, b) => a.h - b.h);
    let cnt = 0;
    const base = i * K;
    let lastH = -1e9, lastX = 0, lastZ = 0;
    for (let k = 0; k < cand.length && cnt < K; k++) {
      const s = cand[k];
      if (Math.abs(s.h - lastH) < 0.15 && Math.hypot(s.x - lastX, s.z - lastZ) < 0.8) continue;
      let cost = 1, ok = true;
      if (s.t) {
        if (ph.normalAt(s.x, s.z).y < PLAYER.maxSlope) ok = false;
        if (s.h < MAP.waterLevel) cost += s.h < MAP.waterLevel - DEEP ? 16 : 2.2;
        cost += Math.min(0.9, Math.max(0, pathDist(s.x, s.z) - 7) / 22);
      }
      const clear = s.t ? 0.75 : 0.45;
      for (let q = 0; ok && q < list.length; q++) {
        const c = list[q];
        if (!c.active || cTop(c) <= s.h + LOW || cBot(c) >= s.h + HEAD + 0.1) continue;
        const d = footDist(c, s.x, s.z);
        if (d < clear) ok = false;
        else if (d < 1.6 && s.t) cost += 0.4;
      }
      if (!ok) continue;
      const nd = base + cnt++;
      this.sh[nd] = s.h; this.sx[nd] = s.x; this.sz[nd] = s.z; this.sc[nd] = cost; this.sg[nd] = s.t;
      lastH = s.h; lastX = s.x; lastZ = s.z;
    }
    this.sn[i] = cnt;
  }

  // ----------------------------------------------------------- edges (nav-edges.js)
  /** Edges between cell A and its neighbours E, S, SE, NE; only = direction index (0, 2, 4, 6) for a single neighbour. */
  _pairs(ix, iz, only = -1) { pairs(this, ix, iz, only); }

  /**
   * Mark every node connected to a terrain node (budgetMs <= 0: run to completion). Resumable in both steps (collecting the start
   * nodes, spreading). Written into a second array and swapped when complete, so queries never see a half finished result.
   */
  _flood(budgetMs = 0) {
    const n = this.n, q = this.cells, e = this.edge, t0 = performance.now();
    const reach = this.reachNext || (this.reachNext = new this.reach.constructor(this.reach.length));
    const late = () => budgetMs > 0 && performance.now() - t0 > budgetMs;
    if (!this.floodRun) { reach.fill(0); this.fScan = 0; this.fHead = 0; this.fTail = 0; this.floodRun = true; }
    let head = this.fHead, tail = this.fTail, cnt = 0;
    while (this.fScan < n * n) {
      const c = this.fScan++;
      for (let k = 0; k < this.sn[c]; k++) { const nd = c * K + k; if (this.sg[nd]) { reach[nd] = 1; q[tail++] = nd; } }
      if ((++cnt & 255) === 0 && late()) { this.fTail = tail; return false; }
    }
    while (head < tail) {
      const nd = q[head++], c = (nd / K) | 0, cz = (c / n) | 0, cx = c - cz * n;
      for (let d = 0; d < 8; d++) {
        const m = e[nd * 8 + d];
        if (m === 255) continue;
        const nn = ((cz + NB[d][1]) * n + cx + NB[d][0]) * K + m;
        if (!reach[nn]) { reach[nn] = 1; q[tail++] = nn; }
      }
      if ((++cnt & 127) === 0 && late()) break;
    }
    this.fHead = head; this.fTail = tail;
    if (head < tail) return false;
    this.reachNext = this.reach; this.reach = reach;
    this.floodRun = false;
    return true;
  }
}

Object.assign(NavGrid.prototype, queries);

export { CELL, K, NB, SQRT2 };
