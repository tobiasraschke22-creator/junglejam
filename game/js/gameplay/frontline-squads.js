// Frontlinie E5: Trupps zu 4 (erster lebender Spieler/Bot = Truppführer), Züge zu 4 Trupps, Kommandant je Team.
// Zuordnung stabil nach Akteur-Reihenfolge (Spieler zuerst, dann Bot-Id); Führer = erster Lebender des Trupps,
// fällt er, rückt der nächste nach. Schreibt `actor.squad` (Index im Team), `actor.platoon`, `actor.isLeader`.
// Kommandant = Spieler, solange er lebt (Regel `playerFirst`), sonst der Führer des ersten Trupps mit Führer.
import { FRONTLINE } from './frontline-rules.js';

const TEAMS = ['A', 'B'];

export function createSquads(fl) {
  const match = fl.match, R = FRONTLINE.squad, perPlatoon = (fl.layout && fl.layout.perPlatoon) || R.perPlatoon;   // Großschlacht: 5 Feuerteams je Trupp bei 80 (frontline-rules.js squadLayout)
  const list = { A: [], B: [] };
  let known = -1, acc = 0;
  const cmd = { A: null, B: null };

  /** Trupps neu aufbauen, wenn sich die Zahl der Akteure ändert (Bots entstehen nach dem Modus). */
  function rebuild() {
    known = match.actors.length;
    for (const team of TEAMS) {
      const crew = match.actors.filter((a) => a.team === team).sort((a, b) => (b.isPlayer - a.isPlayer) || (a.id - b.id));
      const squads = [];
      crew.forEach((a, i) => {
        const idx = Math.floor(i / R.size);
        let s = squads[idx];
        if (!s) s = squads[idx] = { team, index: idx, platoon: Math.floor(idx / perPlatoon), members: [], leader: null, key: team + idx };
        s.members.push(a);
        a.squad = idx; a.platoon = s.platoon; a.squadKey = s.key;
      });
      list[team] = squads;
    }
    refresh();
  }

  /** Führer und Kommandanten neu bestimmen (billig, ca. 2×/s). */
  function refresh() {
    for (const team of TEAMS) {
      for (const s of list[team]) {
        const lead = s.members.find((a) => a.alive) || null;
        for (const a of s.members) a.isLeader = a === lead;
        s.leader = lead;
      }
      const pl = match.ctx.player;
      cmd[team] = pl && pl.team === team && pl.alive ? pl : (list[team].find((s) => s.leader) || {}).leader || null;
    }
  }

  const api = {
    list,
    update(dt) {
      if (match.actors.length !== known) rebuild();
      acc += dt;
      if (acc >= 0.5) { acc = 0; refresh(); }
    },
    commanderOf(team) { return cmd[team]; },
    /** Trupp eines Akteurs oder null. */
    squadOf(actor) { return actor && actor.squadKey ? list[actor.team][actor.squad] || null : null; },
    /** Lebender Truppführer des Akteurs (kann der Akteur selbst sein) oder null. */
    leaderOf(actor) { const s = api.squadOf(actor); return s ? s.leader : null; },
    /** Lebende Trupps eines Teams (mit Führer). */
    active(team) { return list[team].filter((s) => s.leader); },
  };
  return api;
}
