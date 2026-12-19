// RTS-Draufsicht: Auswahl der eigenen Bots (Klick, Auswahlrahmen, Trupp-Tasten, gespeicherte Gruppen).
// Auswählbar sind nur lebende Bots des eigenen Teams (nicht der Spieler selbst, keine Fahrzeug-Besatzungen).
const _p = { x: 0, y: 0, on: false };

export function createSelect(ctx, cam) {
  const sel = new Set();
  const groups = {};                 // Ziffer -> Bot-Liste (Strg/Alt+Ziffer), sonst Trupp n der Frontlinie
  let cache = [], cacheT = -1;
  const team = () => (ctx.player ? ctx.player.team : 'A');
  const fl = () => ctx.match.frontline;

  /** Alle auswählbaren eigenen Bots (je Zeitschritt einmal gefiltert). */
  function own() {
    if (cacheT === ctx.time && cache.length) return cache;
    cacheT = ctx.time; cache = [];
    const t = team();
    for (const b of ctx.ai.bots) if (b.team === t && b.alive && !b.vehicle) cache.push(b);
    return cache;
  }
  const valid = (b) => b.alive && !b.vehicle && b.team === team();

  const api = {
    own,
    get list() { return [...sel]; },
    get size() { return sel.size; },
    has: (b) => sel.has(b),
    clear() { sel.clear(); },
    set(list) { sel.clear(); for (const b of list) if (valid(b)) sel.add(b); },
    add(list) { for (const b of list) if (valid(b)) sel.add(b); },
    toggle(b) { if (sel.has(b)) sel.delete(b); else if (valid(b)) sel.add(b); },
    /** Tote und ausgestiegene/eingestiegene Bots entfernen (jedes Bild). */
    prune() { for (const b of sel) if (!valid(b)) sel.delete(b); },

    /** Nächster eigener Bot am Bildschirmpunkt (Client-Pixel) innerhalb `r` Pixeln, sonst null. */
    pick(px, py, r = 18) {
      let best = null, bd = r * r;
      for (const b of own()) {
        cam.project(b.position.x, b.position.y + 1, b.position.z, _p);
        if (!_p.on) continue;
        const d = (_p.x - px) ** 2 + (_p.y - py) ** 2;
        if (d < bd) { bd = d; best = b; }
      }
      return best;
    },
    /** Alle eigenen Bots im Rechteck (Client-Pixel). */
    inRect(x0, y0, x1, y1) {
      const ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.min(y0, y1), by = Math.max(y0, y1), out = [];
      for (const b of own()) {
        cam.project(b.position.x, b.position.y + 1, b.position.z, _p, 0);
        if (_p.on && _p.x >= ax && _p.x <= bx && _p.y >= ay && _p.y <= by) out.push(b);
      }
      return out;
    },
    /** Bots eines Trupps (Index 0..) ohne den Spieler. */
    squadBots(i) {
      const f = fl(), s = f && f.squads.list[team()][i];
      return s ? s.members.filter((m) => !m.isPlayer && valid(m)) : [];
    },
    squadCount() { const f = fl(); return f ? f.squads.list[team()].length : 0; },
    selectSquad(i, add) { const l = api.squadBots(i); if (add) api.add(l); else api.set(l); return l.length; },

    assignGroup(n) { groups[n] = api.list; return sel.size; },
    /** Gruppe n abrufen: gespeicherte Auswahl, sonst Trupp n. */
    recallGroup(n, add) {
      const l = groups[n] ? groups[n].filter(valid) : api.squadBots(n - 1);
      if (add) api.add(l); else api.set(l);
      return l.length;
    },
    groupSize(n) { return groups[n] ? groups[n].filter(valid).length : api.squadBots(n - 1).length; },
    centroid() {
      let x = 0, z = 0, n = 0;
      for (const b of sel) { x += b.position.x; z += b.position.z; n++; }
      return n ? { x: x / n, z: z / n } : null;
    },
    reset() { sel.clear(); for (const k in groups) delete groups[k]; cache = []; cacheT = -1; },
  };
  return api;
}
