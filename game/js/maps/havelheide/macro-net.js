// Havelheide macro network (Bauplan 19 E5): the road graph of the whole map as DATA (nodes = bases, flags, villages, crossings, junctions;
// edges = road / rail / trail pieces with length and cost). The runtime pathfinding (ai/nav-macro.js) grids the terrain itself; this graph is for
// planners that think in places: E7 Feldherr sectors, E10 jet targets, E11 vehicle routes, the nav test. Dijkstra `route(fromId, toId)`.
import { BASES, FLAGS, CROSSINGS } from './plan.js';
import { ROADS, RAILS, TRAILS } from './roads.js';
import { VILLAGES } from './sites.js';

const MERGE = 18;
const nodes = [], edges = [], byKey = new Map();
const keyOf = (x, z) => Math.round(x / MERGE) + ',' + Math.round(z / MERGE);
function node(x, z, id, kind) {
  const k = keyOf(x, z);
  let i = byKey.get(k);
  if (i === undefined) { i = nodes.length; byKey.set(k, i); nodes.push({ id: id || 'n' + i, kind: kind || 'junction', x: Math.round(x), z: Math.round(z) }); }
  else if (id && nodes[i].kind === 'junction') Object.assign(nodes[i], { id, kind });
  return i;
}
const named = [];
for (const k of ['A', 'B']) named.push([BASES[k].x, BASES[k].z, 'base' + k, 'base']);
for (const f of FLAGS) named.push([f.x, f.z, 'post' + f.id, 'flag']);
for (const v of VILLAGES) named.push([v.x, v.z, v.id, 'village']);
for (const c of CROSSINGS) named.push([c.x, c.z, 'x-' + c.id, c.kind]);
for (const [x, z, id, kind] of named) node(x, z, id, kind);

function addLine(line, kind) {
  let prev = -1;
  for (let i = 0; i < line.length; i++) {
    const n = node(line[i][0], line[i][1]);
    if (prev >= 0 && prev !== n) {
      const len = Math.hypot(nodes[n].x - nodes[prev].x, nodes[n].z - nodes[prev].z);
      if (!edges.some((e) => (e.a === prev && e.b === n) || (e.a === n && e.b === prev))) edges.push({ a: prev, b: n, len, kind, cost: len * (kind === 'trail' ? 1.2 : kind === 'rail' ? 0.9 : 0.7) });
    }
    prev = n;
  }
}
for (const r of ROADS) addLine(r, 'road');
for (const r of RAILS) addLine(r, 'rail');
for (const r of TRAILS) addLine(r, 'trail');

export const MACRO_GRAPH = { nodes, edges };
const adj = nodes.map(() => []);
for (const e of edges) { adj[e.a].push([e.b, e.cost, e]); adj[e.b].push([e.a, e.cost, e]); }
export const nodeId = (id) => nodes.findIndex((n) => n.id === id);

/** Cheapest route between two node ids (rail excluded unless `rail`): { ids, length, cost } or null. */
export function route(fromId, toId, rail = false) {
  const s = nodeId(fromId), t = nodeId(toId);
  if (s < 0 || t < 0) return null;
  const dist = new Float64Array(nodes.length).fill(Infinity), prev = new Int32Array(nodes.length).fill(-1), done = new Uint8Array(nodes.length);
  dist[s] = 0;
  for (;;) {
    let u = -1, best = Infinity;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
    if (u < 0 || u === t) break;
    done[u] = 1;
    for (const [v, c, e] of adj[u]) if ((rail || e.kind !== 'rail') && dist[u] + c < dist[v]) { dist[v] = dist[u] + c; prev[v] = u; }
  }
  if (!Number.isFinite(dist[t])) return null;
  const ids = []; let length = 0;
  for (let v = t; v >= 0; v = prev[v]) { ids.push(nodes[v].id); if (prev[v] >= 0) length += Math.hypot(nodes[v].x - nodes[prev[v]].x, nodes[v].z - nodes[prev[v]].z); }
  return { ids: ids.reverse(), length: Math.round(length), cost: Math.round(dist[t]) };
}
