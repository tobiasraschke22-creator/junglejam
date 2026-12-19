// Makro-Wegenetz (Bauplan 19 E3) für Karten mit FEATURES.navTiles: grobes Gitter (32 m) über die ganze Karte, 8 Nachbarn.
// Knoten = begehbarer Punkt nahe dem Gitterpunkt (Hang, tiefes Wasser, feste Kollider ausgeschlossen), Kante = gerader Weg,
// alle 4 m geprüft (Steigung, tiefes Wasser, Kollider). Straßen (Kartenrouten) sind billiger, Furten ergeben sich aus der Wassertiefe.
// A* mit Knotenzähler (geräteunabhängig, wie nav-search.js), als Generator: pausiert, wenn `budget` leer ist.
// Zerstörung: refresh(Rechteck) prüft die Knoten/Kanten dort neu.
import { MAP, PLAYER } from '../config.js';
import { pathDist } from '../world/layout.js';
import { HEAD, LOW, NB, cTop, cBot, footDist } from './nav-base.js';

export const MACRO = {
  cell: 32,          // m zwischen Gitterpunkten
  sample: 4,         // m: Prüfabstand entlang einer Kante
  deep: 1.2,         // m Wassertiefe: tiefer = gesperrt (Furten sind flacher)
  road: 0.7,         // Kostenfaktor auf Straßen (bis 8 m neben einer Route)
  maxExpand: 6000,   // Knoten je Suche (ganze Karte 94 x 94 = 8800)
  fields: 32,        // Zielfelder im Speicher (Dijkstra vom Zielknoten, ab der 2. Anfrage an dasselbe Ziel; je 70 kB)
};
const GRADE = Math.tan(Math.acos(PLAYER.maxSlope)) * 0.9;   // höchste Steigung zwischen zwei Prüfpunkten
export class MacroNet {
  constructor(physics) {
    this.ph = physics;
    this.half = physics.limit;
    this.cell = MACRO.cell;
    this.n = Math.floor((this.half * 2) / this.cell) + 1;
    const N = this.n * this.n;
    this.nx = new Float32Array(N); this.nz = new Float32Array(N); this.ny = new Float32Array(N);
    this.ok = new Uint8Array(N);
    this.cost = new Float32Array(N * 8);        // 0 = keine Kante
    this.g = new Float32Array(N); this.parent = new Int32Array(N); this.stamp = new Uint32Array(N); this.closed = new Uint32Array(N);
    this.heapN = new Int32Array(N * 8); this.heapK = new Float32Array(N * 8); this.heapSize = 0;
    this.curStamp = 0; this.budget = Infinity; this.built = false;
    this.fieldCache = new Map(); this.asked = new Map();   // Zielknoten -> { dist, next } / Anfragen je Zielknoten
    this.stats = { searches: 0, expanded: 0, maxExpanded: 0, unreachable: 0 };
    this._list = [];
  }
  get bytes() { return this.nx.byteLength * 3 + this.ok.byteLength + this.cost.byteLength + this.g.byteLength * 4 + this.heapN.byteLength * 2; }
  /** Begehbarer Boden an (x,z): nicht tiefes Wasser, nicht steil, kein fester Kollider im Weg. */
  freeAt(x, z) {
    const ph = this.ph, h = ph.heightAt(x, z);
    if (h < MAP.waterLevel - MACRO.deep) return false;
    if (ph.normalAt(x, z).y < PLAYER.maxSlope) return false;
    const list = ph.query(x - 1, z - 1, x + 1, z + 1, this._list);
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!c.active || cTop(c) <= h + LOW || cBot(c) >= h + HEAD + 0.1) continue;
      if (footDist(c, x, z) < 0.6) return false;
    }
    return true;
  }
  _node(i) {
    const n = this.n, ix = i % n, iz = (i / n) | 0, s = this.cell;
    const x0 = -this.half + ix * s, z0 = -this.half + iz * s;
    this.ok[i] = 0;
    for (const [ox, oz] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [10, 10], [-10, -10], [10, -10], [-10, 10]]) {
      const x = Math.max(-this.half + 2, Math.min(this.half - 2, x0 + ox)), z = Math.max(-this.half + 2, Math.min(this.half - 2, z0 + oz));
      if (!this.freeAt(x, z)) continue;
      this.nx[i] = x; this.nz[i] = z; this.ny[i] = this.ph.heightAt(x, z); this.ok[i] = 1;
      return;
    }
  }
  /** Gerader Weg (x0,z0) -> (x1,z1) begehbar? Liefert Kosten (Meter × Faktoren) oder 0. */
  lineCost(x0, z0, x1, z1) {
    const ph = this.ph, len = Math.hypot(x1 - x0, z1 - z0), k = Math.max(1, Math.ceil(len / MACRO.sample)), step = len / k;
    let hPrev = ph.heightAt(x0, z0), cost = 0;
    for (let j = 1; j <= k; j++) {
      const t = j / k, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, h = ph.heightAt(x, z);
      if (Math.abs(h - hPrev) > GRADE * step || !this.freeAt(x, z)) return 0;
      const wet = h < MAP.waterLevel ? 2.2 : 1;
      cost += step * wet * (pathDist(x, z) < 8 ? MACRO.road : 1) + Math.max(0, h - hPrev) * 1.0;
      hPrev = h;
    }
    return cost;
  }
  _edges(i) {
    const n = this.n, ix = i % n, iz = (i / n) | 0;
    for (let d = 0; d < 8; d += 2) {          // jede Kante einmal (Richtungen 0, 2, 4, 6 + Gegenrichtung d ^ 1)
      const jx = ix + NB[d][0], jz = iz + NB[d][1];
      if (jx < 0 || jz < 0 || jx >= n || jz >= n) continue;
      const j = jz * n + jx;
      const c = this.ok[i] && this.ok[j] ? this.lineCost(this.nx[i], this.nz[i], this.nx[j], this.nz[j]) : 0;
      this.cost[i * 8 + d] = c; this.cost[j * 8 + (d ^ 1)] = c;
    }
  }
  build() {
    const N = this.n * this.n;
    for (let i = 0; i < N; i++) this._node(i);
    for (let i = 0; i < N; i++) this._edges(i);
    this.built = true;
  }
  /** Knoten und Kanten im Rechteck neu prüfen (Zerstörung, Krater). */
  refresh(minX, minZ, maxX, maxZ) {
    this.fieldCache.clear(); this.asked.clear();   // Kanten ändern sich: Zielfelder neu rechnen
    const n = this.n, s = this.cell, c = (v) => Math.max(0, Math.min(n - 1, Math.round((v + this.half) / s)));
    const x0 = c(minX - s), x1 = c(maxX + s), z0 = c(minZ - s), z1 = c(maxZ + s);
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) this._node(iz * n + ix);
    for (let iz = Math.max(0, z0 - 1); iz <= Math.min(n - 1, z1 + 1); iz++) for (let ix = Math.max(0, x0 - 1); ix <= Math.min(n - 1, x1 + 1); ix++) this._edges(iz * n + ix);
  }
  /** Nächster nutzbarer Knoten zu (x,z) mit freiem geraden Zugang (Ring bis 2 Zellen), sonst der nächste nutzbare; -1 wenn keiner. */
  nearest(x, z) {
    const n = this.n, s = this.cell, cx = Math.round((x + this.half) / s), cz = Math.round((z + this.half) / s);
    let best = -1, bd = Infinity, any = -1, ad = Infinity;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const ix = cx + dx, iz = cz + dz;
      if (ix < 0 || iz < 0 || ix >= n || iz >= n) continue;
      const i = iz * n + ix;
      if (!this.ok[i]) continue;
      const d = (this.nx[i] - x) ** 2 + (this.nz[i] - z) ** 2;
      if (d < ad) { ad = d; any = i; }
      if (d < bd && d < 60 * 60 && this.lineCost(x, z, this.nx[i], this.nz[i]) > 0) { bd = d; best = i; }
    }
    return best >= 0 ? best : any;
  }
  _push(node, key) {
    if (this.heapSize >= this.heapN.length - 1) return;
    let i = this.heapSize++;
    const hn = this.heapN, hk = this.heapK;
    while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= key) break; hn[i] = hn[p]; hk[i] = hk[p]; i = p; }
    hn[i] = node; hk[i] = key;
  }
  _pop() {
    const hn = this.heapN, hk = this.heapK, top = hn[0], size = --this.heapSize;
    if (size > 0) {
      const node = hn[size], key = hk[size];
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= size) break;
        if (c + 1 < size && hk[c + 1] < hk[c]) c++;
        if (hk[c] >= key) break;
        hn[i] = hn[c]; hk[i] = hk[c]; i = c;
      }
      hn[i] = node; hk[i] = key;
    }
    return top;
  }
  /**
   * A* von Knoten s zu Knoten t (Generator). Ergebnis { nodes: [s, ..., t], found } oder { aborted: true }, wenn eine andere Suche
   * die Felder in einer Pause benutzt hat. Unerreichbar: Weg zum Knoten, der dem Ziel am nächsten kam (found = false).
   */
  *search(s, t) {
    const stamp = ++this.curStamp, n = this.n, { g, parent, nx, nz, cost } = this;
    const tx = nx[t], tz = nz[t];
    this.heapSize = 0;
    g[s] = 0; parent[s] = -1; this.stamp[s] = stamp;
    this._push(s, 0);
    let found = false, expanded = 0, best = s, bestH = Infinity;
    while (this.heapSize > 0) {
      const cur = this._pop();
      if (this.closed[cur] === stamp) continue;
      this.closed[cur] = stamp;
      if (cur === t) { found = true; break; }
      if (++expanded > MACRO.maxExpand) break;
      if (--this.budget < 0) { yield; if (this.curStamp !== stamp) return { aborted: true }; }
      const hh = Math.hypot(nx[cur] - tx, nz[cur] - tz);
      if (hh < bestH) { bestH = hh; best = cur; }
      const cx = cur % n, cz = (cur / n) | 0;
      for (let d = 0; d < 8; d++) {
        const c = cost[cur * 8 + d];
        if (!c) continue;
        const ni = (cz + NB[d][1]) * n + cx + NB[d][0];
        if (this.closed[ni] === stamp) continue;
        const ng = g[cur] + c;
        if (this.stamp[ni] !== stamp || ng < g[ni]) {
          this.stamp[ni] = stamp; g[ni] = ng; parent[ni] = cur;
          this._push(ni, ng + Math.hypot(nx[ni] - tx, nz[ni] - tz));   // leicht gierig (Straßen sind billiger): viel weniger Knoten, Wege fast gleich lang
        }
      }
    }
    const st = this.stats;
    st.searches++; st.expanded += expanded; if (expanded > st.maxExpanded) st.maxExpanded = expanded; if (!found) st.unreachable++;
    const nodes = [];
    for (let c = found ? t : best; c !== -1; c = parent[c]) nodes.push(c);
    nodes.reverse();
    return { nodes, found };
  }
  /** Dijkstra vom Zielknoten t über das ganze Netz (Generator, Budget je Knoten): dist + next (Schritt Richtung t) je Knoten. */
  *_field(t) {
    const N = this.n * this.n, n = this.n, dist = new Float32Array(N).fill(Infinity), next = new Int32Array(N).fill(-1), cost = this.cost;
    const stamp = ++this.curStamp;
    this.heapSize = 0; dist[t] = 0; this._push(t, 0);
    while (this.heapSize > 0) {
      const cur = this._pop(), dc = dist[cur];
      if (this.closed[cur] === stamp) continue;
      this.closed[cur] = stamp;
      if (--this.budget < 0) { yield; if (this.curStamp !== stamp) return null; }
      const cx = cur % n, cz = (cur / n) | 0;
      for (let d = 0; d < 8; d++) {
        const c = cost[cur * 8 + d];
        if (!c) continue;
        const ni = (cz + NB[d][1]) * n + cx + NB[d][0], nd = dc + c;
        if (nd < dist[ni]) { dist[ni] = nd; next[ni] = cur; this._push(ni, nd); }
      }
    }
    return { dist, next };
  }
  /**
   * Knotenfolge s -> t (Generator). Ziele, die öfter gefragt werden (Flaggen, Wegpunkte), bekommen ein Zielfeld: danach kostet
   * jeder Weg dorthin nur das Ablaufen. Sonst A* (search). Ergebnis { nodes, found }.
   */
  *route(s, t) {
    let f = this.fieldCache.get(t);
    if (!f) {
      const k = (this.asked.get(t) || 0) + 1;
      this.asked.set(t, k);
      if (this.asked.size > 4000) this.asked.clear();
      if (k >= 2) {
        do f = yield* this._field(t); while (!f);
        if (this.fieldCache.size >= MACRO.fields) this.fieldCache.delete(this.fieldCache.keys().next().value);
        this.fieldCache.set(t, f);
      }
    } else { this.fieldCache.delete(t); this.fieldCache.set(t, f); }        // zuletzt benutzt nach hinten
    if (f && f.dist[s] < Infinity) {
      const nodes = [];
      for (let c = s; c !== -1 && nodes.length <= this.n * this.n; c = f.next[c]) nodes.push(c);
      this.stats.searches++; this.stats.fieldHits = (this.stats.fieldHits || 0) + 1;
      return { nodes, found: true };
    }
    let res;
    do res = yield* this.search(s, t); while (res.aborted);
    return res;
  }
  /**
   * Knotenliste -> gekürzte Punktliste [x, z, ...] mit .h (Generator, kostet Budget je Prüfpunkt): Zwischenpunkte fallen weg,
   * solange der gerade Weg begehbar bleibt (höchstens 4 Knoten = 128 m voraus), gerade Folgen ohnehin.
   */
  *smooth(nodes) {
    const { nx, nz, ny } = this, out = [], h = [];
    let a = 0;
    out.push(nx[nodes[0]], nz[nodes[0]]); h.push(ny[nodes[0]]);
    while (a < nodes.length - 1) {
      let far = a + 1;
      while (far + 1 < nodes.length && nodes[far + 1] - nodes[far] === nodes[far] - nodes[far - 1] && far - a < 8) far++;   // gleiche Richtung
      for (let j = Math.min(nodes.length - 1, a + 4); j > far; j--) {
        this.budget -= Math.ceil(Math.hypot(nx[nodes[j]] - nx[nodes[a]], nz[nodes[j]] - nz[nodes[a]]) / MACRO.sample / 4);
        if (this.budget < 0) yield;
        if (this.lineCost(nx[nodes[a]], nz[nodes[a]], nx[nodes[j]], nz[nodes[j]]) > 0) { far = j; break; }
      }
      out.push(nx[nodes[far]], nz[nodes[far]]); h.push(ny[nodes[far]]);
      a = far;
    }
    out.h = h;
    return out;
  }
}
