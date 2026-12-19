// Bauplan 19 E8: KI-Trupp-Kommandanten. Jeder Befehlsplatz (Zug/Trupp, `squad.platoon` aus frontline-squads.js) hat einen Namen, einen
// Führungsstil (commander-styles.js) und als Kommandanten den ersten lebenden Bot-Truppführer seines Platzes (fällt er, führt der Nächste
// nach demselben Plan weiter). Er befiehlt „seine“ Teams (Trupps aus frontline-squads.js) eigenständig über `ai/orders.js` (`O.issue`,
// Markierung `o.by = 'sq'`), im Sektor, den ihm der Feldherr (battle-commander.js) zuteilt. Gibt es weniger als 3 Befehlsplätze, entscheidet
// jedes Team für sich (damit sich die Kräfte trotzdem über die Sektoren verteilen). Spielerbefehle gehen immer vor (Team-Befehl aktiv oder
// fremder Trupp-Befehl = nichts ändern). Das Sprengziel-Team und Netzspiele bleiben bei der alten Befehlsschicht (frontline-command.js).
import { PERSONALITY_ON } from '../ai/personality.js';
import { BASES } from '../world/layout.js';
import { STYLES, styleFor } from './commander-styles.js';
import { createBattle } from './battle-commander.js';
import { planFor } from './squad-plans.js';

const TEAMS = ['A', 'B'], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const VERB = { attack: 'Angriff auf', cover: 'Halten:' };

export function createCommanders(fl) {
  const ctx = fl.match.ctx, battle = createBattle(fl);
  const plats = { A: [], B: [] }, groups = { A: [], B: [] }, byKey = new Map(), gmap = new Map();
  let known = -1, acc = 0, started = false;
  const orders = () => (ctx.ai && ctx.ai.S.orders) || null;
  const on = () => PERSONALITY_ON && !(ctx.net && ctx.net.active);

  /** Befehlsplätze und Entscheidungsgruppen aus der aktuellen Trupp-Einteilung ableiten (Zustand bleibt je Schlüssel erhalten). */
  function rebuild() {
    known = fl.match.actors.length;
    byKey.clear();
    for (const team of TEAMS) {
      const sq = fl.squads.list[team], ids = [...new Set(sq.map((s) => s.platoon))].sort((a, b) => a - b);
      plats[team] = ids.map((idx) => plats[team].find((p) => p.index === idx) || { team, index: idx, ...styleFor(team, idx), cmdr: null, orders: 0, kinds: { attack: 0, cover: 0 }, smokes: 0, sectors: new Set() });
      const split = plats[team].length < 3, out = [];
      for (const p of plats[team]) {
        const mine = sq.filter((s) => s.platoon === p.index);
        for (const part of split ? mine.map((s) => [s]) : [mine]) {
          const key = split ? part[0].key : team + 'P' + p.index;
          let g = gmap.get(key);
          if (!g) { g = { key, team, plat: p, index: p.index, sector: -1, next: 3 + out.length * 1.1, cycle: undefined, target: undefined, cycleEnd: 0, fresh: false, orders: 0, keys: new Set(), center() { return centerOf(g); } }; gmap.set(key, g); }
          g.plat = p; g.keys = new Set(part.map((s) => s.key));
          for (const s of part) byKey.set(s.key, g);
          out.push(g);
        }
      }
      groups[team] = out;
    }
  }

  function centerOf(g) {
    let x = 0, z = 0, n = 0;
    for (const s of fl.squads.list[g.team]) if (g.keys.has(s.key) && s.leader) { x += s.leader.position.x; z += s.leader.position.z; n++; }
    return n ? { x: x / n, z: z / n } : BASES[g.team];
  }

  /** Kommandant je Platz = erster lebender Bot-Truppführer (Spieler und Netz-Menschen führen selbst). */
  function refreshCommanders() {
    for (const team of TEAMS) {
      for (const p of plats[team]) {
        let c = null;
        for (const s of fl.squads.list[team]) if (s.platoon === p.index && s.leader && !s.leader.isPlayer && !s.leader.isRemote) { c = s.leader; break; }
        if (c !== p.cmdr) { if (p.cmdr) p.cmdr.cmdTitle = ''; p.cmdr = c; }
        if (c) c.cmdTitle = p.name + ' · ' + p.style.label;
      }
    }
  }

  function context(g, now) {
    const team = g.team, enemy = team === 'A' ? 'B' : 'A', sec = battle.sectors[g.sector], posts = fl.posts;
    const sp = sec ? sec.posts : posts;
    const squads = fl.squads.list[team].filter((s) => g.keys.has(s.key) && s.leader).map((s) => ({ key: s.key, index: s.index, leader: s.leader, ref: s, strength: s.members.filter((a) => a.alive).length / Math.max(1, s.members.length) }));
    const allOwn = posts.filter((p) => p.owner === team);
    return {
      team, enemy, now, plat: g, style: g.plat.style, squads, center: g.center(), allOwn, allOpen: posts.filter((p) => p.owner !== team),
      own: sp.filter((p) => p.owner === team), open: sp.filter((p) => p.owner !== team),
      fallbackFor(s) { let b = null, bd = Infinity; for (const p of allOwn) { const d = dist(p, s.leader.position); if (d < bd) { bd = d; b = p; } } return b || BASES[team]; },
      smoke(pt, k) {                                 // Rauch zwischen Gruppe und Ziel, wenn die Unterstützung bereit ist (Abklingzeit je Seite)
        if (!fl.support.ready(team)) return;
        const c = g.center(), at = { x: c.x + (pt.x - c.x) * (1 - k), z: c.z + (pt.z - c.z) * (1 - k) };
        if (fl.support.call(team, 'smoke', at, g.plat.cmdr)) g.plat.smokes++;
      },
    };
  }

  function decide(g, now) {
    const O = orders(), team = g.team, plat = g.plat, S = ctx.ai.S;
    g.next = now + plat.style.cd[0] + Math.random() * plat.style.cd[1];
    const tm = O.current[team];
    if (!plat.cmdr || !plat.cmdr.alive || (tm && S.time < tm.until)) return;     // kein Kommandant / Spieler-Team-Befehl gilt
    const c = context(g, now);
    if (!c.squads.length) return;
    const specs = planFor(c);
    g.fresh = false;
    const sab = S.objective && S.objective.sab ? S.objective.sab.squadOrder(team) : null;
    let said = false;
    c.squads.forEach((q, i) => {
      const spec = specs[i];
      if (!spec || (sab && sab.key === q.key)) return;
      const cur = O.squadOrder(q.key);
      if (cur && cur.by !== 'sq') return;                                         // Spieler- oder fremder Befehl bleibt
      if (cur && cur.kind === spec.kind && cur.post === spec.post && dist(cur.target, spec.target) < 5 && cur.until - S.time > 10) return;
      const o = O.issue(team, spec.kind, plat.cmdr.position.clone(), { time: spec.time || plat.style.time, target: spec.target, post: spec.post, squad: q.key });
      if (!o) return;
      o.by = 'sq'; plat.orders++; g.orders++; plat.kinds[spec.kind]++; plat.sectors.add(g.sector);
      if (!said) {
        said = true;
        const where = spec.post ? spec.post.name || 'den Punkt' : spec.kind === 'attack' ? 'der Flanke' : 'dieser Stellung';
        ctx.events.emit('squadOrder', { team, commander: plat.cmdr, name: plat.name, style: plat.style.label, squad: q.index + 1, kind: spec.kind, text: `Trupp ${q.index + 1}, ${VERB[spec.kind]} ${where}${spec.kind === 'attack' ? '!' : '.'}` });
      }
    });
  }

  const api = {
    /** Gehört dieses Team (frontline-squads Eintrag) einem KI-Kommandanten? frontline-command.js lässt es dann in Ruhe (außer Sprengziel). */
    owns(s) {
      if (!started || !on() || !byKey.has(s.key) || !byKey.get(s.key).plat.cmdr) return false;
      const sab = ctx.ai && ctx.ai.S.objective && ctx.ai.S.objective.sab ? ctx.ai.S.objective.sab.squadOrder(s.team) : null;
      return !(sab && sab.key === s.key);
    },
    update(dt) {
      if (!on() || !orders()) return;
      acc += dt;
      if (acc < 0.5) return;
      acc = 0;
      const now = fl.match.time;
      if (!started) { battle.init(); started = true; }
      if (known !== fl.match.actors.length) rebuild();
      refreshCommanders();
      battle.update(now, { A: { units: groups.A, style: (plats.A[0] || { style: STYLES[0] }).style }, B: { units: groups.B, style: (plats.B[0] || { style: STYLES[0] }).style } });
      for (const team of TEAMS) for (const g of groups[team]) if (now >= g.next && g.sector >= 0) decide(g, now);
    },
    /** Zustand für Tests und Anzeige: je Befehlsplatz Name, Stil, Kommandant, Befehle, Sektoren. */
    report() {
      return TEAMS.flatMap((team) => plats[team].map((p) => ({ team, platoon: p.index, name: p.name, style: p.style.kind, cmdr: p.cmdr ? p.cmdr.name : null, orders: p.orders, kinds: { ...p.kinds }, smokes: p.smokes, sectors: [...p.sectors], now: groups[team].filter((g) => g.plat === p).map((g) => g.sector) })));
    },
    sectors() { return battle.sectors; },
    groups,
  };
  return api;
}
