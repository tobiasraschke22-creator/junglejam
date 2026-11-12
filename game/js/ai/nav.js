// Path planning over the height-aware grid (nav-grid.js) with string pulling. The search itself is nav-search.js (node budget,
// no wall clock: same result on every device); the queued service that spreads searches over ticks is nav-paths.js.
import { NavSearch } from './nav-search.js';
import { K } from './nav-grid.js';

export { PathService } from './nav-paths.js';

export class NavGrid extends NavSearch {
  /** Synchronous run of a path generator to the end (tools, tests): unlimited budget, so it never pauses. */
  _run(gen) { this.budget = Infinity; return gen.next().value; }

  /**
   * Smoothed path from (sx,sz,sy) to (gx,gz,gy) (y optional). Returns flat [x,z,...] with .h (heights) and .partial,
   * or null. If the goal cannot be reached the path leads to the closest reachable node (partial = true).
   */
  findPath(sx, sz, sy, gx, gz, gy) { return this._run(this.pathGen(sx, sz, sy, gx, gz, gy)); }

  gridPath(sx, sz, sy, gx, gz, gy) { return this._run(this.gridPathGen(sx, sz, sy, gx, gz, gy)); }

  /** Path planning entry (generator, pauses when the tick budget is used up): journeys into / out of the Fernsehturm interior go through nav-tower.js, the rest through the grid. */
  *pathGen(sx, sz, sy, gx, gz, gy) {
    if (this.tower) { const t = yield* this.tower.path(this, sx, sz, sy, gx, gz, gy); if (t !== undefined) return t; }
    return yield* this.gridPathGen(sx, sz, sy, gx, gz, gy);
  }

  *gridPathGen(sx, sz, sy, gx, gz, gy) {
    if (!this.built) return null;
    const tmp = this._tmp;
    let starts = this._startNodes(sx, sz, sy);
    if (!starts.length) starts = this._startNodes(sx, sz, undefined);
    if (!starts.length) return null;
    if (!this.nearestFree(gx, gz, tmp, 8, gy, gy !== undefined) && !this.nearestFree(gx, gz, tmp, 10)) return null;
    const goal = tmp.node, goalX = tmp.x, goalZ = tmp.z, goalY = tmp.y;
    for (;;) {
      let best = null, aborted = false;
      for (let si = 0; si < starts.length; si++) {
        const r = yield* this._search(starts[si], goal, goalX, goalZ, goalY);
        if (r.aborted) { aborted = true; break; }              // a foreign search used the arrays while we paused: start over
        if (r.found || !best || r.cnt > best.cnt) best = r;
        if (r.found || r.expanded > 80) break;                 // a real component: do not try other start nodes
      }
      if (aborted) continue;
      if (!best || best.cnt === 0) return null;
      return this._finish(best, sx, sz, gx, gz, goalY);
    }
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
    out.h = oh; out.partial = partial;         // goal not reached (unreachable or MAX_EXPAND hit): leads to the closest node
    return out;
  }
}
