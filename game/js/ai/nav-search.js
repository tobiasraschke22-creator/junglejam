// A* core over the height-aware grid (nav-grid.js): binary heap, start nodes and the budgeted search.
// DETERMINISTIC: a search is limited by node counts only (MAX_EXPAND per search), never by the wall clock, so every device
// finds the same path. To spare the frame it is a generator: it pauses when `this.budget` (expansions left in this tick,
// refilled by PathService) is used up and continues in the next tick. Synchronous callers set budget = Infinity (nav.js).
import { NavGrid as GridBase, CELL, K, NB, SQRT2 } from './nav-grid.js';

export const MAX_EXPAND = 16000;      // per search; longest real search seen: ~6500 (frontline-nord, 960 m), the rest < 3000

export class NavSearch extends GridBase {
  constructor(physics, region = null) {
    super(physics, region);
    const NK = this.n * this.n * K, sh = region && region.shared;   // tiles of nav-tiles.js share one set of search arrays (and the stamp counter)
    this.g = sh ? sh.g : new Float32Array(NK);
    this.parent = sh ? sh.parent : new Int32Array(NK);
    this.stamp = sh ? sh.stamp : new Uint32Array(NK);
    this.closed = sh ? sh.closed : new Uint32Array(NK);
    this.curStamp = 0;
    this.heapN = sh ? sh.heapN : new Int32Array(200000);
    this.heapK = sh ? sh.heapK : new Float32Array(200000);
    this.heapSize = 0;
    this.budget = Infinity;
    this.stats = { searches: 0, expanded: 0, capped: 0, unreachable: 0, pauses: 0, maxExpanded: 0 };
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

  /**
   * One A* search (generator, drive it with `yield*`). Ends when the goal is found, the reachable area is exhausted
   * or MAX_EXPAND nodes were expanded; in the last two cases the result leads to the closest node (found = false).
   * Returns { aborted: true } when another search used the shared arrays in a pause (the caller starts over).
   */
  *_search(s, goal, goalX, goalZ, goalY) {
    const n = this.n;
    const stamp = ++this.curStamp;
    this.heapSize = 0;
    const { g, parent, sc, sh, sx: nx_, sz: nz_, edge } = this;
    g[s] = 0; parent[s] = -1; this.stamp[s] = stamp;
    this._push(s, 0);
    let found = false, expanded = 0, bestNode = s, bestH = Infinity, capped = false;
    while (this.heapSize > 0) {
      const cur = this._pop();
      if (this.closed[cur] === stamp) continue;
      this.closed[cur] = stamp;
      if (cur === goal) { found = true; break; }
      if (++expanded > MAX_EXPAND) { capped = true; break; }
      if (--this.budget < 0) {                                  // this tick's share is used up: continue next tick
        this.stats.pauses++;
        yield;
        if (this.curStamp !== stamp) return { aborted: true };
      }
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
    const st = this.stats;
    st.searches++; st.expanded += expanded;
    if (expanded > st.maxExpanded) st.maxExpanded = expanded;
    if (capped) st.capped++; else if (!found) st.unreachable++;
    const end = found ? goal : bestNode;
    const nodes = [];
    for (let c = end; c !== -1 && c !== s; c = parent[c]) nodes.push(c);
    nodes.reverse();
    return { found, expanded, nodes, cnt: nodes.length, s, goal, capped };
  }
}
