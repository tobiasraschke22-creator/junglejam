// A* over the height-aware grid (nav-grid.js) with string pulling, plus the queued path service.
import { NavGrid as GridBase, CELL, K, NB, SQRT2 } from './nav-grid.js';

export class NavGrid extends GridBase {
  constructor(physics) {
    super(physics);
    const NK = this.n * this.n * K;
    this.g = new Float32Array(NK);
    this.parent = new Int32Array(NK);
    this.stamp = new Uint32Array(NK);
    this.closed = new Uint32Array(NK);
    this.curStamp = 0;
    this.heapN = new Int32Array(200000);
    this.heapK = new Float32Array(200000);
    this.heapSize = 0;
  }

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

  /** Path planning entry: journeys into / out of the Fernsehturm interior go through nav-tower.js, the rest through the grid. */
  findPath(sx, sz, sy, gx, gz, gy) {
    if (this.tower) { const t = this.tower.path(this, sx, sz, sy, gx, gz, gy); if (t !== undefined) return t; }
    return this.gridPath(sx, sz, sy, gx, gz, gy);
  }

  gridPath(sx, sz, sy, gx, gz, gy) {
    if (!this.built) return null;
    const tmp = this._tmp;
    let starts = this._startNodes(sx, sz, sy);
    if (!starts.length) starts = this._startNodes(sx, sz, undefined);
    if (!starts.length) return null;
    if (!this.nearestFree(gx, gz, tmp, 8, gy, gy !== undefined) && !this.nearestFree(gx, gz, tmp, 10)) return null;
    const goal = tmp.node, goalX = tmp.x, goalZ = tmp.z, goalY = tmp.y;
    this._deadline = performance.now() + 4;
    let best = null;
    for (let si = 0; si < starts.length; si++) {
      const r = this._search(starts[si], goal, goalX, goalZ, goalY);
      if (!r) continue;
      if (r.found || !best || r.cnt > best.cnt) best = r;
      if (r.found || r.expanded > 80 || r.timedOut) break;   // a real component (or out of time): do not try other start nodes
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
    let found = false, expanded = 0, bestNode = s, bestH = Infinity, timedOut = false;
    while (this.heapSize > 0) {
      const cur = this._pop();
      if (this.closed[cur] === stamp) continue;
      this.closed[cur] = stamp;
      if (cur === goal) { found = true; break; }
      if (++expanded > 7000) break;
      if ((expanded & 31) === 0 && performance.now() > this._deadline) { timedOut = true; break; }   // never stall a frame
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
          const h = Math.hypot(nx_[ni] - goalX, nz_[ni] - goalZ) * 1.25;       // slightly greedy: far fewer expansions
          this._push(ni, ng + h);
        }
      }
    }
    const end = found ? goal : bestNode;
    const nodes = [];
    for (let c = end; c !== -1 && c !== s; c = parent[c]) nodes.push(c);
    nodes.reverse();
    return { found, expanded, nodes, cnt: nodes.length, s, goal, timedOut };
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
    out.h = oh; out.partial = partial && !r.timedOut;     // a time-out is not 'unreachable': the bot just plans again from further on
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
    while (this.queue.length && done < this.perFrame && performance.now() - t0 < 2.5) {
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
