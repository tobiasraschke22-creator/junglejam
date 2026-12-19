// Feine Navigations-Kacheln (Bauplan 19 E3, Teil von nav-tiles.js): 2-m-Gitter nur in Kacheln zu 128 m (+ 16 m Rand), gebaut wo
// Bots der Stufen nah/Mitte (ai/lod.js; ohne Stufen alle Bots) und der Spieler sind, höchstens TILES.max Kacheln, die am längsten
// nicht gebrauchten werden wiederverwendet. Jede Kachel ist ein NavGrid über ein Fenster (nav-grid.js region); alle Kacheln teilen
// einen Satz Suchfelder (nav-search.js) samt Stempelzähler, eine in einer Pause überholte Suche startet neu (wie bisher).
// Bau in Scheiben mit Zeitbudget je Bild: Flächen, Kanten, Erreichbarkeit.
import { NavGrid } from './nav.js';
import { CELL, K } from './nav-grid.js';

export const TILES = {
  core: 128,         // m Kernfläche je Kachel (welche Kachel ein Punkt nutzt)
  margin: 16,        // m Rand rundum (Wege über die Kernkante, Abfragen am Rand)
  max: 48,           // höchstens so viele Kacheln gleichzeitig (Speicher ~0,8 MB je Kachel)
  buildMs: 3,        // ms je Bild für den Bau (mindestens; der Aufrufer darf mehr geben)
  select: 0.5,       // s zwischen zwei Auswahlen der gebrauchten Kacheln
  hold: 8,           // s: so lange bleibt eine nicht mehr gebrauchte Kachel vor dem Wiederverwenden geschützt
  heap: 200000,      // Einträge im gemeinsamen Suchhaufen (wie nav-search.js)
};

/** NavGrid über ein Kachelfenster; teilt Suchfelder und Stempelzähler mit allen anderen Kacheln. */
class TileGrid extends NavGrid {
  get curStamp() { return this.region.shared.cur; }
  set curStamp(v) { const s = this.region.shared; if (v > s.cur) s.cur = v; }   // der Basis-Konstruktor setzt 0: ignorieren

  /** Kachel neu belegen (Fenster versetzen, alles leeren). */
  place(key, tx, tz, x0, z0) {
    this.key = key; this.tx = tx; this.tz = tz; this.epoch = (this.epoch || 0) + 1;   // epoch: eine pausierte Suche merkt das Versetzen
    this.origin = this.region.x0 = x0; this.originZ = this.region.z0 = z0;
    this.x1 = x0 + this.n * CELL; this.z1 = z0 + this.n * CELL;
    this.sn.fill(0); this.edge.fill(255); this.reach.fill(0); this.dirtyFlag.fill(0); this.pairFlag.fill(0);
    this.dq.length = 0; this.dqHead = 0; this.pq.length = 0; this.pqHead = 0;
    this.floodRun = false; this.floodDirty = false; this._plc = -1;
    this.built = false; this.phase = 0; this.cursor = 0; this.want = 0; this.version++;
  }

  /** Liegt (x,z) mindestens `inset` m innerhalb des Fensters? */
  inWin(x, z, inset = 0) { return x >= this.origin + inset && x <= this.x1 - inset && z >= this.originZ + inset && z <= this.z1 - inset; }

  /** Ein Stück Bau; true = fertig. */
  buildSlice(deadline) {
    const n = this.n, N = n * n;
    if (this.phase === 0) {
      while (this.cursor < N) { const c = this.cursor++; this._surfaces(c % n, (c / n) | 0); if ((c & 31) === 31 && performance.now() > deadline) return false; }
      this.phase = 1; this.cursor = 0;
    }
    if (this.phase === 1) {
      while (this.cursor < N) { const c = this.cursor++; this._pairs(c % n, (c / n) | 0); if ((c & 15) === 15 && performance.now() > deadline) return false; }
      this.phase = 2;
    }
    if (!this._flood(Math.max(0.3, deadline - performance.now()))) return false;
    this.phase = 3; this.built = true; this.version++;
    return true;
  }
}

export function createTilePool(ph, stats) {
  const half = ph.limit, span = TILES.core, cnt = Math.ceil((half * 2) / span), m = TILES.margin;
  const n = (span + 2 * m) / CELL, NK = n * n * K;
  const shared = { cur: 0, g: new Float32Array(NK), parent: new Int32Array(NK), stamp: new Uint32Array(NK), closed: new Uint32Array(NK), heapN: new Int32Array(TILES.heap), heapK: new Float32Array(TILES.heap) };
  const map = new Map(), all = [], queue = [];
  let building = null;

  const keyOf = (tx, tz) => tz * cnt + tx;
  const tIdx = (v) => Math.max(0, Math.min(cnt - 1, Math.floor((v + half) / span)));

  function make() {
    const t = new TileGrid(ph, { x0: 0, z0: 0, n, shared });
    t.stats = stats;
    all.push(t);
    return t;
  }

  const P = {
    cnt, n, map, all,
    /** Gebaute Kachel, deren Kern (x,z) enthält, sonst null. */
    at(x, z) { const t = map.get(keyOf(tIdx(x), tIdx(z))); return t && t.built ? t : null; },
    keyAt: (x, z) => keyOf(tIdx(x), tIdx(z)),

    /** Kachel für (x,z) als gebraucht markieren (now = Spielzeit); fehlt sie, kommt sie in die Bauliste. */
    want(x, z, now, prio) {
      const tx = tIdx(x), tz = tIdx(z), key = keyOf(tx, tz);
      let t = map.get(key);
      if (t) { t.want = now; return t; }
      const q = queue.find((e) => e.key === key);
      if (q) { q.prio = Math.min(q.prio, prio); q.want = now; return null; }
      queue.push({ key, tx, tz, prio, want: now });
      return null;
    },

    /** Freie oder älteste nicht gebrauchte Kachel; null, wenn alle gebraucht werden. */
    _slot(now) {
      if (all.length < TILES.max) return make();
      let best = null;
      for (const t of all) if (t !== building && now - t.want > TILES.hold && (!best || t.want < best.want)) best = t;
      if (best) map.delete(best.key);
      return best;
    },

    /** Bauen mit Zeitbudget (ms). Liefert die Zahl fertiger Kacheln in diesem Aufruf. */
    build(ms, now, sync = false) {
      const deadline = sync ? Infinity : performance.now() + ms;
      let done = 0;
      for (;;) {
        if (!building) {
          if (!queue.length) return done;
          queue.sort((a, b) => a.prio - b.prio);
          const q = queue[0], slot = P._slot(now);
          if (!slot) { queue.length = 0; return done; }   // alle Kacheln in Gebrauch: Rest wartet auf die nächste Auswahl
          queue.shift();
          slot.place(q.key, q.tx, q.tz, -half + q.tx * span - m, -half + q.tz * span - m);
          slot.want = q.want;
          map.set(q.key, slot);
          building = slot;
        }
        if (!building.buildSlice(deadline)) return done;
        building = null; done++;
        if (performance.now() > deadline) return done;
      }
    },

    get queued() { return queue.length + (building ? 1 : 0); },
    clearQueue() { queue.length = 0; },
    get bytes() {
      let b = 0;
      for (const t of all) for (const k of ['gh', 'sn', 'sh', 'sx', 'sz', 'sc', 'sg', 'edge', 'reach', 'cells', 'dirtyFlag', 'pairFlag']) b += t[k].byteLength;
      for (const k of ['g', 'parent', 'stamp', 'closed', 'heapN', 'heapK']) b += shared[k].byteLength;
      return b;
    },
  };
  return P;
}
