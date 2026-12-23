// Zweistufige Navigation für große Karten (Bauplan 19 E3, Schalter je Karte FEATURES.navTiles): Makro-Netz über die ganze Karte
// (nav-macro.js) + feines 2-m-Gitter nur in Kacheln (nav-tile-pool.js). Gleiche Schnittstelle wie NavGrid (nav.js), damit die KI
// unverändert bleibt: pathGen/findPath, nearestFree, isBlockedAt, isSafeAt, highestNear, walkable, refresh/process/pending, version.
// Weg-Regeln: Ziel im Fenster der Startkachel -> nur fein. Sonst Makro-Weg; liegt die Startkachel vor, führt ein feiner Weg bis zum
// letzten Makro-Punkt im Kachelfenster, danach Makro-Punkte (p.macro, p.macroAt = erster Makro-Punkt nach dem feinen Teil:
// ai/move.js plant dort neu). Ohne gebaute Kachel (ferne Bots, Stufe fern) zieht der Bot nur über das Makro-Netz.
// Ohne gebaute Kachel antworten die Abfragen über den Boden (Hang, tiefes Wasser, Kollider) statt über das Gitter.
import { MAP } from '../config.js';
import { BASES } from '../world/layout.js';
import { MacroNet } from './nav-macro.js';
import { createTilePool, TILES } from './nav-tile-pool.js';

export class TiledNav {
  constructor(physics) {
    this.ph = physics;
    this.half = physics.limit;
    this.n = 0;                       // kein Gesamtgitter: ai/floors.js (Etagen-Posten) findet hier nichts
    this.tower = null;
    this.version = 0; this.built = false; this.budget = Infinity;
    this.stats = { searches: 0, expanded: 0, capped: 0, unreachable: 0, pauses: 0, maxExpanded: 0, macro: 0, fineOnly: 0, mixed: 0 };
    this.macro = new MacroNet(physics);
    this.pool = createTilePool(physics, this.stats);
    this.S = null; this._selT = -1; this._tmp = { x: 0, z: 0, y: 0, node: -1 };
  }

  attach(S) { this.S = S; }
  memoryMB() { return +((this.macro.bytes + this.pool.bytes) / 1048576).toFixed(1); }
  get pending() { let p = 0; for (const t of this.pool.all) if (t.built) p += t.pending; return p; }

  /** Laden: Makro-Netz und die Kacheln um Basen und Spieler sofort. */
  build() {
    this.macro.build();
    for (const B of Object.values(BASES)) for (const [dx, dz] of [[0, 0], [40, 40], [-40, 40], [40, -40], [-40, -40]]) this.pool.want(B.x + dx, B.z + dz, 0, 0);
    this._select(0);
    this.pool.build(0, 0, true);
    this.built = true; this.version++;
  }

  /** Gebrauchte Kacheln: Spieler (+ Nachbarn), Bots der Stufen nah/Mitte (alle, wenn keine Stufen aktiv). */
  _select(now) {
    const S = this.S, P = this.pool, pl = S && S.ctx.player;
    const px = pl ? pl.position.x : 0, pz = pl ? pl.position.z : 0;
    if (pl) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) P.want(px + dx * TILES.core, pz + dz * TILES.core, now, (dx || dz) ? 1 : 0);
    if (!S) return;
    const lod = S.lod && S.lod.active;
    for (const b of S.bots) {
      if (!b.alive || (lod && (b.lodTier | 0) > 1)) continue;
      const d = Math.hypot(b.position.x - px, b.position.z - pz);
      P.want(b.position.x, b.position.z, now, 2 + d / 100);
      const p = b.path;   // Kachel jetzt da, Bot läuft nur über das Makro-Netz: neu planen
      if (p && p.macro && p.tileKey !== P.keyAt(b.position.x, b.position.z) && P.at(b.position.x, b.position.z) && !b.pathQueued) b.replan = true;
    }
  }

  /** Rundenbeginn: die jetzt gebrauchten Kacheln am Stück bauen (höchstens ms). */
  prebuild(ms) {
    this._select(this.S ? this.S.time : 0);
    if (this.pool.build(ms, 0)) this.version++;
  }

  /** Je Bild (über nav-queue.js): Auswahl, Neubau nach Zerstörung, Kachelbau. */
  process(budgetMs) {
    if (!this.built) return;
    const now = this.S ? this.S.time : 0;
    if (now - this._selT >= TILES.select || now < this._selT) { this._selT = now; this._select(now); }
    const t0 = performance.now();
    for (const t of this.pool.all) if (t.built && (t.pending || t.floodDirty)) { t.process(budgetMs); if (performance.now() - t0 > budgetMs) break; }
    if (this.pool.build(Math.max(TILES.buildMs, budgetMs - (performance.now() - t0)), now)) this.version++;
  }

  refresh(minX, minZ, maxX, maxZ) {
    this.macro.refresh(minX, minZ, maxX, maxZ);
    for (const t of this.pool.all) if (t.built && maxX >= t.origin && minX <= t.x1 && maxZ >= t.originZ && minZ <= t.z1) t.refresh(minX, minZ, maxX, maxZ);
    this.version++;
  }

  // ------------------------------------------------------------------ Wege
  /** Generator eines Teilnehmers (Kachel / Makro) mit dem Budget dieser Fassade laufen lassen. */
  *_drive(obj, gen, tile) {
    const ep = tile && tile.epoch;
    for (;;) {
      obj.budget = this.budget;
      const r = gen.next();
      this.budget = obj.budget;
      if (r.done) return r.value;
      yield;
      if (tile && tile.epoch !== ep) return undefined;    // Kachel wurde in der Pause neu belegt
    }
  }

  findPath(sx, sz, sy, gx, gz, gy) { this.budget = Infinity; const g = this.pathGen(sx, sz, sy, gx, gz, gy); let r; do r = g.next(); while (!r.done); return r.value; }
  gridPath(sx, sz, sy, gx, gz, gy) { return this.findPath(sx, sz, sy, gx, gz, gy); }
  gridPathGen(sx, sz, sy, gx, gz, gy) { return this.pathGen(sx, sz, sy, gx, gz, gy); }

  *pathGen(sx, sz, sy, gx, gz, gy) {
    if (!this.built) return null;
    const T = this.pool.at(sx, sz), st = this.stats, far = Math.hypot(gx - sx, gz - sz);
    let fine = null;
    if (T && T.inWin(gx, gz, 2)) {
      fine = yield* this._drive(T, T.gridPathGen(sx, sz, sy, gx, gz, gy), T);
      if (fine && (!fine.partial || far < 60)) { st.fineOnly++; fine.tileKey = T.key; return fine; }
    }
    const M = this.macro, s = M.nearest(sx, sz), t = M.nearest(gx, gz);
    if (s < 0 || t < 0) return fine;
    const res = yield* this._drive(M, M.route(s, t));
    const pts = yield* this._drive(M, M.smooth(res.nodes));
    st.macro++;
    const out = [], h = [];
    let seg = -1;
    if (T) {                                   // feiner Anfang bis zum letzten Punkt der Makro-Linie im Kachelfenster (alle 8 m geprüft)
      let fx = 0, fz = 0;
      for (let i = 0; i + 1 < pts.length >> 1; i++) {
        const ax = pts[i * 2], az = pts[i * 2 + 1], bx = pts[i * 2 + 2], bz = pts[i * 2 + 3], k = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 8));
        for (let j = 0; j <= k; j++) { const x = ax + (bx - ax) * j / k, z = az + (bz - az) * j / k; if (T.inWin(x, z, 4)) { fx = x; fz = z; seg = i; } }
      }
      if (seg < 0 && pts.length === 2 && T.inWin(pts[0], pts[1], 4)) { fx = pts[0]; fz = pts[1]; seg = 0; }
      if (seg >= 0) {
        const f = yield* this._drive(T, T.gridPathGen(sx, sz, sy, fx, fz, undefined), T);
        if (f && !f.partial && f.length) { for (let i = 0; i < f.length; i++) out.push(f[i]); for (const v of f.h) h.push(v); st.mixed++; }
        else seg = -1;
      }
    }
    if (seg < 0 && pts.length >= 4 && Math.hypot(pts[2] - sx, pts[3] - sz) < 200 && M.lineCost(sx, sz, pts[2], pts[3]) > 0) seg = 0;   // nächster Knoten liegt hinter dem Bot: gleich zum zweiten
    const macroAt = out.length >> 1;
    for (let i = seg + 1; i < pts.length >> 1; i++) { out.push(pts[i * 2], pts[i * 2 + 1]); h.push(pts.h[i]); }
    const lx = out[out.length - 2], lz = out[out.length - 1];
    if (res.found && Math.hypot(gx - lx, gz - lz) > 1) { out.push(gx, gz); h.push(gy !== undefined ? gy : this.ph.heightAt(gx, gz)); }
    out.h = h; out.partial = !res.found; out.macro = true; out.macroAt = macroAt; out.tileKey = T ? T.key : -1;
    return out;
  }

  // ------------------------------------------------------------------ Abfragen
  /** Kachel für eine Abfrage an (x,z): Kern-Kachel, sonst eine gebaute, deren Fenster den Punkt (2 m innen) enthält. */
  _q(x, z) {
    const t = this.pool.at(x, z);
    if (t) return t;
    for (const u of this.pool.all) if (u.built && u.inWin(x, z, 2)) return u;
    return null;
  }

  isBlockedAt(x, z) {
    if (x < -this.half || x > this.half || z < -this.half || z > this.half) return true;
    const t = this._q(x, z);
    return t ? t.isBlockedAt(x, z) : !this.macro.freeAt(x, z);
  }

  isSafeAt(x, z, margin = 3) {
    if (x < -this.half + margin || x > this.half - margin || z < -this.half + margin || z > this.half - margin) return false;
    return !this.isBlockedAt(x, z) && this.ph.heightAt(x, z) >= MAP.waterLevel - 0.2;
  }

  nearestFree(x, z, out, maxR = 6, y, needReach = false) {
    const t = this._q(x, z);
    if (t) return t.nearestFree(x, z, out, maxR, y, needReach);
    for (let r = 0; r <= maxR; r++) {                 // Boden-Rückfall im 2-m-Raster, Ring für Ring
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const px = x + dx * 2, pz = z + dz * 2;
        if (Math.abs(px) > this.half || Math.abs(pz) > this.half || !this.macro.freeAt(px, pz)) continue;
        out.x = px; out.z = pz; out.y = this.ph.heightAt(px, pz); out.node = -1;
        return true;
      }
    }
    return false;
  }

  highestNear(x, z, r, out) { const t = this._q(x, z); return t ? t.highestNear(x, z, r, out) : false; }

  walkable(x0, z0, x1, z1) {
    const t = this._q(x0, z0);
    if (t && t.inWin(x1, z1, 1)) return t.walkable(x0, z0, x1, z1);
    return this.macro.lineCost(x0, z0, x1, z1) > 0;
  }
}
