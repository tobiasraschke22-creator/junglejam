// Height-aware navigation: 2 m cells with up to K walkable surfaces each (terrain + tops of colliders the body can
// stand on: temple tiers / stairs, boardwalks, hut floors...). Edges are verified by simulating a walk (step <= 0.45 m,
// headroom 1.8 m). A* over (cell, layer) nodes with a binary heap, string pulling on ground runs, queued path service.
import { MAP, PLAYER } from '../config.js';
import { pathDist } from '../world/layout.js';

const CELL = 2;
const K = 4;                       // surfaces per cell
const STEP = 0.47;                 // max step up while walking (physics stepHeight 0.45)
const LOW = 0.45;                  // colliders lower than this above a surface are walked over
const HEAD = PLAYER.height;        // needed headroom
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [-1, 1], [1, -1]];   // d ^ 1 is the opposite
const SQRT2 = Math.SQRT2;

const cTop = (c) => (c.kind === 'box' ? c.cy + c.hy : c.y1);
const cBot = (c) => (c.kind === 'box' ? c.cy - c.hy : c.y0);
function footDist(c, x, z) {
  if (c.kind === 'cyl') return Math.max(0, Math.hypot(x - c.cx, z - c.cz) - c.r);
  const dx = x - c.cx, dz = z - c.cz;
  const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
  return Math.hypot(Math.max(0, Math.abs(lx) - c.hx), Math.max(0, Math.abs(lz) - c.hz));
}

export class NavGrid {
  constructor(physics) {
    this.ph = physics;
    this.half = physics.limit;
    this.n = Math.ceil((this.half * 2) / CELL);
    this.origin = -this.half;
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
    // A* scratch
    this.g = new Float32Array(NK);
    this.parent = new Int32Array(NK);
    this.stamp = new Uint32Array(NK);
    this.closed = new Uint32Array(NK);
    this.curStamp = 0;
    this.heapN = new Int32Array(200000);
    this.heapK = new Float32Array(200000);
    this.heapSize = 0;
    this.version = 0;
    this.built = false;
    this._list = []; this._cand = [];
    this._tmp = { x: 0, z: 0, y: 0 };
    this.floodDirty = false;
  }

  cellX(x) { return Math.min(this.n - 1, Math.max(0, Math.floor((x - this.origin) / CELL))); }
  cellZ(z) { return Math.min(this.n - 1, Math.max(0, Math.floor((z - this.origin) / CELL))); }
  centerX(ix) { return this.origin + (ix + 0.5) * CELL; }

  build() {
    const n = this.n;
    for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) this._surfaces(ix, iz);
    for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) this._pairs(ix, iz);
    this._flood();
    this.built = true;
    this.version++;
  }

  /** Re-evaluate cells touching a world rectangle (after destruction). */
  refresh(minX, minZ, maxX, maxZ) {
    const x0 = this.cellX(minX - 3), x1 = this.cellX(maxX + 3), z0 = this.cellZ(minZ - 3), z1 = this.cellZ(maxZ + 3);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) this._surfaces(ix, iz);
    for (let iz = Math.max(0, z0 - 1); iz <= Math.min(this.n - 1, z1 + 1); iz++) {
      for (let ix = Math.max(0, x0 - 1); ix <= Math.min(this.n - 1, x1 + 1); ix++) this._pairs(ix, iz);
    }
    this.floodDirty = true;
    this.version++;
  }

  /** Call once per frame after refresh() batches. */
  settle() { if (this.floodDirty) { this.floodDirty = false; this._flood(); } }

  // ------------------------------------------------------------ surfaces
  _surfaces(ix, iz) {
    const ph = this.ph, n = this.n, i = iz * n + ix;
    const cx = this.centerX(ix), cz = this.centerX(iz);
    const g = ph.heightAt(cx, cz);
    this.gh[i] = g;
    const list = ph.query(cx - 5, cz - 5, cx + 5, cz + 5, this._list);
    const cand = this._cand; cand.length = 0;
    cand.push({ h: g, x: cx, z: cz, t: 1 });
    for (let k = 0; k < list.length; k++) {
      const c = list[k];
      if (!c.active) continue;
      const tp = cTop(c);
      if (tp <= g + LOW) continue;
      const d = footDist(c, cx, cz);
      if (d <= 0.3) cand.push({ h: tp, x: cx, z: cz, t: 0 });
      else if (d <= 1.3 && c.kind === 'box' && Math.min(c.hx, c.hz) <= 1.3) {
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
        if (s.h < MAP.waterLevel) cost += 2.2;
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

  // ----------------------------------------------------------- edges
  /** Simulated walk from (x0,z0,h0) to (x1,z1,h1): step limits + clearance. */
  _walk(x0, z0, h0, x1, z1, h1, all) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, reachR = len / 2 + 0.9;
    const list = this._rel || (this._rel = []);
    list.length = 0;
    for (let q = 0; q < all.length; q++) {
      const c = all[q];
      if (!c.active) continue;
      const R = c.kind === 'box' ? Math.hypot(c.hx, c.hz) : c.r;
      if (Math.abs(c.cx - mx) <= reachR + R && Math.abs(c.cz - mz) <= reachR + R) list.push(c);
    }
    const steps = Math.max(2, Math.ceil(len / 0.5));
    let cur = h0;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      let sup = this.ph.heightAt(x, z);
      if (sup > cur + STEP) return false;
      for (let q = 0; q < list.length; q++) {
        const c = list[q];
        if (!c.active) continue;
        const tp = cTop(c);
        if (tp > sup && tp <= cur + STEP && footDist(c, x, z) <= 0.3) sup = tp;
      }
      if (cur - sup > 0.7) return false;                     // would drop off a ledge
      for (let q = 0; q < list.length; q++) {
        const c = list[q];
        if (!c.active || cTop(c) <= sup + LOW || cBot(c) >= sup + HEAD) continue;
        if (footDist(c, x, z) < 0.42) return false;
      }
      cur = sup;
    }
    return Math.abs(cur - h1) < 0.3;
  }

  /** Edges between cell A and its neighbours E, S, SE, NE (the opposite directions are mirrored). */
  _pairs(ix, iz) {
    const n = this.n, a = iz * n + ix, na = this.sn[a];
    const ph = this.ph;
    let list = null;
    for (let dI = 0; dI < 8; dI += 2) {
      const jx = ix + NB[dI][0], jz = iz + NB[dI][1];
      if (jx < 0 || jz < 0 || jx >= n || jz >= n) continue;
      const b = jz * n + jx, nb = this.sn[b];
      const e = this.edge;
      for (let k = 0; k < K; k++) e[(a * K + k) * 8 + dI] = 255;
      for (let m = 0; m < K; m++) e[(b * K + m) * 8 + (dI ^ 1)] = 255;
      if (!nb) continue;
      if (!list) list = ph.query(this.centerX(ix) - 5, this.centerX(iz) - 5, this.centerX(ix) + 5, this.centerX(iz) + 5, this._list);
      let bestAB = null, bestBA = null;
      for (let k = 0; k < na; k++) {
        const A = a * K + k;
        for (let m = 0; m < nb; m++) {
          const B = b * K + m;
          const dh = this.sh[B] - this.sh[A];
          if (Math.abs(dh) > 2.2) continue;
          const lo = dh >= 0 ? A : B, hi = dh >= 0 ? B : A;       // walk from the lower to the higher node (symmetric rule)
          if (!this._walk(this.sx[lo], this.sz[lo], this.sh[lo], this.sx[hi], this.sz[hi], this.sh[hi], list)) continue;
          const ad = Math.abs(dh);
          if (!bestAB) bestAB = [];
          if (!bestAB[k] || ad < bestAB[k].d) bestAB[k] = { m, d: ad };
          if (!bestBA) bestBA = [];
          if (!bestBA[m] || ad < bestBA[m].d) bestBA[m] = { k, d: ad };
        }
      }
      if (bestAB) for (let k = 0; k < K; k++) if (bestAB[k]) e[(a * K + k) * 8 + dI] = bestAB[k].m;
      if (bestBA) for (let m = 0; m < K; m++) if (bestBA[m]) e[(b * K + m) * 8 + (dI ^ 1)] = bestBA[m].k;
    }
  }

  /** Mark every node connected to a terrain node. */
  _flood() {
    const n = this.n, reach = this.reach, q = this.cells, e = this.edge;
    reach.fill(0);
    let head = 0, tail = 0;
    for (let c = 0; c < n * n; c++) for (let k = 0; k < this.sn[c]; k++) { const nd = c * K + k; if (this.sg[nd]) { reach[nd] = 1; q[tail++] = nd; } }
    while (head < tail) {
      const nd = q[head++], c = (nd / K) | 0, cz = (c / n) | 0, cx = c - cz * n;
      for (let d = 0; d < 8; d++) {
        const m = e[nd * 8 + d];
        if (m === 255) continue;
        const nn = ((cz + NB[d][1]) * n + cx + NB[d][0]) * K + m;
        if (!reach[nn]) { reach[nn] = 1; q[tail++] = nn; }
      }
    }
  }

  // ---------------------------------------------------------- queries
  /** Is there no terrain-level surface in this cell? */
  isBlockedAt(x, z) {
    if (x < -this.half || x > this.half || z < -this.half || z > this.half) return true;
    const c = this.cellZ(z) * this.n + this.cellX(x);
    for (let k = 0; k < this.sn[c]; k++) if (this.sg[c * K + k]) return false;
    return true;
  }

  /**
   * Nearest node to (x,z). y undefined: terrain nodes only; else the layer closest to y (within 1.6 m).
   * Writes {x,z,y,node} into out. Returns false if none within maxR cells.
   */
  nearestFree(x, z, out, maxR = 6, y, needReach = false) {
    const n = this.n, cx = this.cellX(x), cz = this.cellZ(z);
    let best = Infinity, found = false;
    for (let r = 0; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const ix = cx + dx, iz = cz + dz;
          if (ix < 0 || iz < 0 || ix >= n || iz >= n) continue;
          const c = iz * n + ix;
          for (let k = 0; k < this.sn[c]; k++) {
            const nd = c * K + k;
            if (needReach && !this.reach[nd]) continue;
            let pen = 0;
            if (y === undefined) { if (!this.sg[nd]) continue; }
            else { const dy = Math.abs(this.sh[nd] - y); if (dy > 1.6) continue; pen = dy * dy * 4; }
            const d = (this.sx[nd] - x) ** 2 + (this.sz[nd] - z) ** 2 + pen;
            if (d < best) { best = d; out.x = this.sx[nd]; out.z = this.sz[nd]; out.y = this.sh[nd]; out.node = nd; found = true; }
          }
        }
      }
      if (found) return true;
    }
    return false;
  }

  /** Highest ground-reachable surface within r metres of (x,z) -> out {x,z,y}. */
  highestNear(x, z, r, out) {
    const n = this.n;
    let best = -1e9;
    const x0 = this.cellX(x - r), x1 = this.cellX(x + r), z0 = this.cellZ(z - r), z1 = this.cellZ(z + r);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const c = iz * n + ix;
      for (let k = 0; k < this.sn[c]; k++) {
        const nd = c * K + k;
        if (!this.reach[nd] || this.sh[nd] <= best) continue;
        if (Math.hypot(this.sx[nd] - x, this.sz[nd] - z) > r) continue;
        best = this.sh[nd]; out.x = this.sx[nd]; out.z = this.sz[nd]; out.y = best;
      }
    }
    return best > -1e8;
  }

  /** Straight walk on terrain-level cells only (used for string pulling). */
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
      if (s > 0) {
        const hPrev = this.gh[this.cellZ(z - uz * 0.8) * this.n + this.cellX(x - ux * 0.8)];
        const hNow = this.gh[this.cellZ(z) * this.n + this.cellX(x)];
        if (Math.abs(hNow - hPrev) > 1.1) return false;
      }
    }
    return true;
  }

  // ----------------------------------------------------------------- A*
  _push(node, key) {
    if (this.heapSize >= this.heapN.length - 1) return;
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
   * Smoothed path from (sx,sz,sy) to (gx,gz,gy) (y optional). Returns flat [x,z,...] with .h (heights) and .partial,
   * or null. If the goal cannot be reached the path leads to the closest reachable node (partial = true).
   */
  /** Up to `max` nodes near (x,z), nearest first (layer closest to y when given). */
  _startNodes(x, z, y, max = 6) {
    const n = this.n, cx = this.cellX(x), cz = this.cellZ(z), res = [];
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const ix = cx + dx, iz = cz + dz;
      if (ix < 0 || iz < 0 || ix >= n || iz >= n) continue;
      const c = iz * n + ix;
      for (let k = 0; k < this.sn[c]; k++) {
        const nd = c * K + k;
        let pen = 0;
        if (y !== undefined) { const dy = Math.abs(this.sh[nd] - y); if (dy > 1.6) continue; pen = dy * dy * 4; }
        else if (!this.sg[nd]) continue;
        res.push({ nd, d: (this.sx[nd] - x) ** 2 + (this.sz[nd] - z) ** 2 + pen });
      }
    }
    res.sort((a, b) => a.d - b.d);
    return res.slice(0, max).map((r) => r.nd);
  }

  findPath(sx, sz, sy, gx, gz, gy) {
    if (!this.built) return null;
    const tmp = this._tmp;
    let starts = this._startNodes(sx, sz, sy);
    if (!starts.length) starts = this._startNodes(sx, sz, undefined);
    if (!starts.length) return null;
    if (!this.nearestFree(gx, gz, tmp, 8, gy, gy !== undefined) && !this.nearestFree(gx, gz, tmp, 10)) return null;
    const goal = tmp.node, goalX = tmp.x, goalZ = tmp.z, goalY = tmp.y;
    let best = null;
    for (let si = 0; si < starts.length; si++) {
      const r = this._search(starts[si], goal, goalX, goalZ, goalY);
      if (!r) continue;
      if (r.found || !best || r.cnt > best.cnt) best = r;
      if (r.found || r.expanded > 80) break;                 // a real component: do not try other start nodes
    }
    if (!best || best.cnt === 0) return null;
    return this._finish(best, sx, sz, gx, gz, goalY);
  }

  _search(s, goal, goalX, goalZ, goalY) {
    const n = this.n;
    const stamp = ++this.curStamp;
    this.heapSize = 0;
    const { g, parent, sc, sh, sx: nx_, sz: nz_, edge } = this;
    g[s] = 0; parent[s] = -1; this.stamp[s] = stamp;
    this._push(s, 0);
    let found = false, expanded = 0, bestNode = s, bestH = Infinity;
    while (this.heapSize > 0) {
      const cur = this._pop();
      if (this.closed[cur] === stamp) continue;
      this.closed[cur] = stamp;
      if (cur === goal) { found = true; break; }
      if (++expanded > 12000) break;
      const hh = Math.hypot(nx_[cur] - goalX, nz_[cur] - goalZ) + Math.abs(sh[cur] - goalY) * 1.5;
      if (hh < bestH) { bestH = hh; bestNode = cur; }
      const c = (cur / K) | 0, cz = (c / n) | 0, cx = c - cz * n;
      for (let d = 0; d < 8; d++) {
        const m = edge[cur * 8 + d];
        if (m === 255) continue;
        const ni = ((cz + NB[d][1]) * n + cx + NB[d][0]) * K + m;
        if (this.closed[ni] === stamp) continue;
        const dh = sh[ni] - sh[cur];
        const ng = g[cur] + (d >= 4 ? SQRT2 : 1) * CELL * 0.5 * (sc[ni] + sc[cur]) + (dh > 0 ? dh * 1.0 : 0);
        if (this.stamp[ni] !== stamp || ng < g[ni]) {
          this.stamp[ni] = stamp;
          g[ni] = ng; parent[ni] = cur;
          const h = (Math.hypot(nx_[ni] - goalX, nz_[ni] - goalZ) / CELL) * 1.1 * CELL * 0.5;
          this._push(ni, ng + h);
        }
      }
    }
    const end = found ? goal : bestNode;
    const nodes = [];
    for (let c = end; c !== -1 && c !== s; c = parent[c]) nodes.push(c);
    nodes.reverse();
    return { found, expanded, nodes, cnt: nodes.length, s, goal };
  }

  _finish(r, sx, sz, gx, gz, goalY) {
    const n = this.n, { nodes, s, goal } = r, partial = !r.found;
    const { sh, sx: nx_, sz: nz_ } = this;
    const cnt = nodes.length;
    const rx = [], rz = [], rh = [], rg = [];
    for (let i = 0; i < cnt; i++) { const nd = nodes[i]; rx.push(nx_[nd]); rz.push(nz_[nd]); rh.push(sh[nd]); rg.push(this.sg[nd]); }
    if (cnt === 0) { const o = partial ? null : [gx, gz]; if (o) { o.h = [goalY]; o.partial = false; } return o; }
    if (!partial && cnt > 0) {
      const gc = (goal / K) | 0;
      if (rg[cnt - 1] && !this.isBlockedAt(gx, gz) && this.cellX(gx) === gc % n && this.cellZ(gz) === ((gc / n) | 0)) { rx[cnt - 1] = gx; rz[cnt - 1] = gz; }
    } else if (!partial) { rx.push(gx); rz.push(gz); rh.push(goalY); rg.push(1); }
    // string pulling on pure terrain runs
    const out = [], oh = [];
    let ax = sx, az = sz, aGround = !!this.sg[s], i = 0;
    while (i < cnt) {
      let far = i;
      if (aGround) {
        let lim = i;
        while (lim + 1 < cnt && lim - i < 24 && rg[lim + 1]) lim++;
        if (rg[i]) for (let j = lim; j > i; j--) if (this.walkable(ax, az, rx[j], rz[j])) { far = j; break; }
      }
      out.push(rx[far], rz[far]); oh.push(rh[far]);
      ax = rx[far]; az = rz[far]; aGround = !!rg[far];
      i = far + 1;
    }
    out.h = oh; out.partial = partial;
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

  request(bot, gx, gz, gy) {
    bot.pathReq = { gx, gz, gy };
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
      const p = this.nav.findPath(bot.position.x, bot.position.z, bot.position.y, req.gx, req.gz, req.gy);
      bot.pathReq = null;
      bot.setPath(p, req.gx, req.gz);
      done++;
    }
  }
}
