// Navigation inside the Fernsehturm (Berlin). The 2 m grid is far too coarse for a 0.8 m wide spiral stair and a 1 m
// gallery, so the tower interior is a small hand-made graph: entrance steps -> lobby ring -> spiral stairs (lobby ->
// first floor -> second floor) with a gallery ring on every floor. nav.js asks it first (path() returns undefined when
// a journey does not touch the tower, so the grid handles it) and splices grid segments to / from the entrance.
// Numbers come from js/levolution/tower/ (layout.js, levels.js): stairs start at A0, 12 steps of 15 degrees per flight.
import { TOWER as T } from '../levolution/consts.js';
import { LV } from '../levolution/tower/layout.js';
import { A0 } from '../levolution/tower/levels.js';

const D = Math.PI / 12;                        // one stair step (15 degrees)
const RING_R = 2.25, STAIR_R = 3.3;            // gallery ring (r 1.75..2.8); stair (r 2.8..3.6): head room is tight beside the ring slab edge above
const IN_R = 4.5, TOP = 15.5;                  // interior: r < 4.5 m, below the roof deck of the foundation
const FLOORS = [LV.lobby, LV.l1, LV.l2];

export function createTowerNav(ctx, tower, g0) {
  const ph = ctx.physics, ox = T.x, oz = T.z;
  const nodes = [], adj = [];
  const add = (lx, lz, y) => { nodes.push({ x: ox + lx, z: oz + lz, y }); adj.push([]); return nodes.length - 1; };
  const link = (a, b) => { adj[a].push(b); adj[b].push(a); };
  const ang = (k) => A0 + (k + 0.5) * D;       // ring nodes sit on the stair step angles
  const sin = Math.sin, cos = Math.cos;

  // entrance: terrain in front of the door, two steps, doorway, front of the lobby
  const e0 = add(0, 8.2, ph.heightAt(ox, oz + 8.2));
  const e1 = add(0, 6.05, g0 + 0.3), e2 = add(0, 4.95, g0 + LV.lobby), e3 = add(0, 3.8, g0 + LV.lobby);
  link(e0, e1); link(e1, e2); link(e2, e3);
  // gallery rings: lobby, first floor, second floor
  const ring = FLOORS.map((fy) => {
    const r = [];
    for (let k = 0; k < 24; k++) r.push(add(sin(ang(k)) * RING_R, cos(ang(k)) * RING_R, g0 + fy));
    for (let k = 0; k < 24; k++) link(r[k], r[(k + 1) % 24]);
    return r;
  });
  // doorway -> the two lobby ring nodes nearest to the door (angle 0)
  const wrap = (a) => Math.abs(Math.atan2(sin(a), cos(a)));
  const byDoor = [...ring[0].keys()].sort((i, j) => wrap(ang(i)) - wrap(ang(j)));
  link(e3, ring[0][byDoor[0]]); link(e3, ring[0][byDoor[1]]);
  // spiral stairs: flight 1 lobby -> l1 (12 steps), flight 2 l1 -> l2 starts half a turn later; each step node = top of the step
  const flight = (a0, yLow, yHigh) => {
    const out = [];
    for (let i = 0; i < 12; i++) {
      const a = a0 + (i + 0.5) * D, y = g0 + yLow + ((i + 1) * (yHigh - yLow)) / 12;
      out.push(add(sin(a) * STAIR_R, cos(a) * STAIR_R, y));
      if (i) link(out[i - 1], out[i]);
    }
    return out;
  };
  const s1 = flight(A0, LV.lobby, LV.l1), s2 = flight(A0 + Math.PI, LV.l1, LV.l2);
  link(s1[11], s2[0]);                         // the spiral continues over the first floor without a landing
  link(ring[0][0], s1[0]);                     // lobby -> bottom step (same angle)
  link(ring[1][11], s1[11]); link(ring[1][12], s2[0]);        // first floor <-> spiral (open stretch of the rail)
  link(ring[2][23], s2[11]); link(ring[2][0], s2[11]);        // second floor <-> top step

  // ---------------------------------------------------------------- queries
  /** Inside the foundation (lobby / floors) or on the entrance steps in front of the door? y undefined = ground goal. */
  function inZone(x, z, y) {
    const lx = x - ox, lz = z - oz, ly = y === undefined ? 0.5 : y - g0;
    if (ly < -0.4 || ly > TOP) return false;
    if (Math.hypot(lx, lz) < IN_R) return true;
    return Math.abs(lx) < 1.7 && lz > 4.5 && lz < 7.2 && ly < 1.2;
  }

  /** Nearest graph node (height weighted); -1 if none within 2.5 m vertically. */
  function nodeFor(x, z, y) {
    let best = -1, bd = Infinity;
    for (let i = 1; i < nodes.length; i++) {          // node 0 is on the open square
      const n = nodes[i], dy = y - n.y;
      if (Math.abs(dy) > 2.5) continue;
      const d = (n.x - x) ** 2 + (n.z - z) ** 2 + dy * dy * 6;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  const dist = new Float32Array(nodes.length), prev = new Int32Array(nodes.length), done = new Uint8Array(nodes.length);
  function route(a, b) {
    dist.fill(Infinity); prev.fill(-1); done.fill(0);
    dist[a] = 0;
    for (;;) {
      let u = -1, ud = Infinity;
      for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < ud) { ud = dist[i]; u = i; }
      if (u < 0) return null;
      if (u === b) break;
      done[u] = 1;
      for (const v of adj[u]) {
        const w = Math.hypot(nodes[u].x - nodes[v].x, nodes[u].z - nodes[v].z) + Math.abs(nodes[u].y - nodes[v].y) * 0.5;
        if (ud + w < dist[v]) { dist[v] = ud + w; prev[v] = u; }
      }
    }
    const list = [];
    for (let c = b; c !== -1; c = prev[c]) list.push(c);
    return list.reverse();
  }

  const api = {
    nodes, get active() { return tower.active; }, inZone,
    bounds: { minX: ox - 12, minZ: oz - 12, maxX: ox + 12, maxZ: oz + 12 },
    /** Nearest tower node to a body (used to un-stick bots inside the tower) -> out {x,z,y} or false. */
    snap(x, y, z, out) {
      if (!api.active || !inZone(x, z, y)) return false;
      const i = nodeFor(x, z, y);
      if (i < 0) return false;
      out.x = nodes[i].x; out.y = nodes[i].y; out.z = nodes[i].z;
      return true;
    },
    /** Path for a journey touching the tower, or undefined when the grid should plan it. Generator (use `yield*`), same format as NavGrid.gridPath. */
    *path(nav, sx, sz, sy, gx, gz, gy) {
      if (!api.active) return undefined;
      const sIn = inZone(sx, sz, sy), gIn = inZone(gx, gz, gy);
      if (!sIn && !gIn) return undefined;
      let from = 0, to = 0, pre = null, post = null;
      if (sIn) { from = nodeFor(sx, sz, sy); if (from < 0) return undefined; }
      else {
        pre = yield* nav.gridPathGen(sx, sz, sy, nodes[0].x, nodes[0].z, undefined);
        if (!pre) return null;
        if (pre.partial) return pre;
      }
      if (gIn) { to = nodeFor(gx, gz, gy === undefined ? g0 + LV.lobby : gy); if (to < 0) return undefined; }
      else {
        post = yield* nav.gridPathGen(nodes[0].x, nodes[0].z, nodes[0].y, gx, gz, gy);
        if (!post) return null;
      }
      const list = route(from, to);
      if (!list) return null;
      const out = [], oh = [];
      const take = (p) => { if (!p) return; for (let i = 0; i < p.length; i += 2) { out.push(p[i], p[i + 1]); oh.push(p.h[i >> 1]); } };
      take(pre);
      const reach = new Array(out.length / 2).fill(0), vtol = new Array(out.length / 2).fill(0);
      for (const i of list) { out.push(nodes[i].x, nodes[i].z); oh.push(nodes[i].y); reach.push(i === 0 ? 0 : 0.55); vtol.push(0.6); }
      take(post);
      for (let i = reach.length; i < out.length / 2; i++) { reach.push(0); vtol.push(0); }
      out.h = oh; out.reach = reach; out.vtol = vtol;
      const last = nodes[list[list.length - 1]];
      out.partial = gIn ? Math.hypot(last.x - gx, last.z - gz) > 3 || (gy !== undefined && Math.abs(last.y - gy) > 2) : !!(post && post.partial);
      return out;
    },
  };
  return api;
}
