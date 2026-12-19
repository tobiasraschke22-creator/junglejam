// Großschlacht E7: Befehlsrollen je Seite. Feldherr = Spieler (RTS-Draufsicht, Kommandokarte), sonst die KI (battle-commander.js verteilt
// die Sektoren, Name aus BATTLE.feldherr). Je Trupp (Befehlsplatz = `squad.platoon`, 4 je Seite) gibt es immer einen Trupp-Kommandanten:
// erster lebender Bot-Truppführer des Trupps (gleiche Regel wie squad-commander.js, der ihm die Befehle in den Mund legt); sind alle
// Führer gefallen, der erste lebende Bot des Trupps; ist der ganze Trupp gefallen, der Gefallene mit der kürzesten Wiederkehrzeit.
// Hier steht nur der Zustand für Anzeige und Tests (`report()`), keine zweite KI.
import { BATTLE } from './battle-rules.js';
import { styleFor } from './commander-styles.js';

const TEAMS = ['A', 'B'], EVERY = 0.5;

export function createRoles(fl) {
  const ctx = fl.match.ctx;
  const trupps = { A: [], B: [] }, ai = {};
  let acc = EVERY, known = -1;

  /** Kommandant eines Trupps nach der Rückfall-Reihenfolge (siehe Kopf). */
  function pick(squads) {
    for (const s of squads) if (s.leader && !s.leader.isPlayer && !s.leader.isRemote) return s.leader;
    const all = squads.flatMap((s) => s.members).filter((a) => !a.isPlayer && !a.isRemote);
    return all.find((a) => a.alive) || all.sort((a, b) => a.respawnTimer - b.respawnTimer)[0] || null;
  }

  function rebuild() {
    known = fl.match.actors.length;
    for (const team of TEAMS) {
      const list = fl.squads.list[team], ids = [...new Set(list.map((s) => s.platoon))].sort((a, b) => a - b);
      trupps[team] = ids.map((idx) => {
        const old = trupps[team].find((t) => t.index === idx), st = styleFor(team, idx);
        return old || { team, index: idx, name: st.name, style: st.style.label, squads: [], commander: null, gap: 0, changes: 0, members: 0, alive: 0 };
      });
    }
  }

  function refresh(dt) {
    if (known !== fl.match.actors.length) rebuild();
    for (const team of TEAMS) {
      for (const t of trupps[team]) {
        t.squads = fl.squads.list[team].filter((s) => s.platoon === t.index);
        const c = pick(t.squads);
        if (c !== t.commander) { t.commander = c; t.changes++; }
        const m = t.squads.flatMap((s) => s.members);
        t.members = m.length; t.alive = m.filter((a) => a.alive).length;
        if (!c || !c.alive) t.gap += dt; // Sekunden ohne lebenden Kommandanten (Anzeige/Test)
      }
    }
  }

  const api = {
    update(dt) {
      acc += dt;
      if (acc < EVERY) return;
      refresh(acc); acc = 0;
    },
    /** Feldherr: der Spieler führt seine Seite, die andere führt die KI. */
    feldherr(team) {
      const p = ctx.player;
      if (p && p.team === team && !(ctx.net && ctx.net.active)) return { team, isPlayer: true, name: p.name || 'Du', actor: p, alive: !!p.alive };
      if (!ai[team]) ai[team] = { team, isPlayer: false, name: BATTLE.feldherr[team], actor: null, alive: true, style: styleFor(team, 0).style.label };
      return ai[team];
    },
    trupps(team) { return trupps[team]; },
    /** Trupp (Rollen-Eintrag) eines Akteurs oder null. */
    truppOf(actor) { return actor && actor.platoon !== undefined ? trupps[actor.team].find((t) => t.index === actor.platoon) || null : null; },
    /** Für Tests/Anzeige: je Trupp Name, Stil, Kommandant, Größe, lebend, Sekunden ohne lebenden Kommandanten. */
    report() {
      return TEAMS.flatMap((team) => trupps[team].map((t) => ({
        team, trupp: t.index + 1, name: t.name, style: t.style, commander: t.commander ? t.commander.name : null, commanderAlive: !!(t.commander && t.commander.alive),
        feuerteams: t.squads.length, members: t.members, alive: t.alive, gap: Math.round(t.gap * 10) / 10, changes: t.changes,
      })));
    },
  };
  return api;
}
