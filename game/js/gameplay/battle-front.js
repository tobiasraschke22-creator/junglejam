// Großschlacht E7: Aufträge des KI-Feldherrn. Auf 3 × 3 km mit 7 Stützpunkten wählen die Trupp-Kommandanten (squad-plans.js) meist die
// nächsten Ziele; entfernte Punkte blieben unbesucht. Der Feldherr (nur die KI-Seite, oder die Seite des Spielers, solange er gefallen ist)
// schickt deshalb jedes `idle` s ein Feuerteam zu jedem Stützpunkt, der nicht ihm gehört und seit langem von niemandem besucht wurde.
// Befehl über ai/orders.js (Trupp-Befehl, Markierung `by = 'fh'`): die Trupp-Kommandanten (squad-commander.js) lassen fremde Befehle in
// Ruhe, Spielerbefehle (Draufsicht, Kommandokarte) ersetzen ihn. Sprengziel-Teams und Spieler-Trupps bleiben unberührt.
import { BATTLE } from './battle-rules.js';

const TEAMS = ['A', 'B'];

export function createFront(fl, roles) {
  const ctx = fl.match.ctx, R = BATTLE.front;
  const seen = { A: {}, B: {} }, mission = { A: {}, B: {} };
  let acc = 0;

  const alive = (s) => s.leader && s.members.filter((a) => a.alive).length / Math.max(1, s.members.length) >= R.minStrength;

  /** Feuerteam, das zum Punkt geschickt wird: nicht der Spieler, nicht im Sprengauftrag, ohne eigenen (fremden) Befehl; nah und nicht im Gefecht. */
  function pickSquad(team, post, O, sab) {
    let best = null, bs = Infinity;
    for (const s of fl.squads.list[team]) {
      if (!alive(s) || s.members.some((a) => a.isPlayer || a.isRemote) || (sab && sab.key === s.key)) continue;
      const cur = O.squadOrder(s.key);
      if (cur && cur.by !== 'sq') continue;
      const sc = Math.hypot(s.leader.position.x - post.x, s.leader.position.z - post.z) + (s.leader.target ? 400 : 0);
      if (sc < bs) { bs = sc; best = s; }
    }
    return best;
  }

  return {
    update(dt) {
      acc += dt;
      const now = fl.match.time;
      if (acc < R.every || now < R.start) return;
      acc = 0;
      const O = ctx.ai && ctx.ai.S.orders;
      if (!O) return;
      for (const team of TEAMS) {
        const f = roles.feldherr(team), seenT = seen[team], mis = mission[team];
        for (const p of fl.posts) {                                       // Besuche festhalten (auch auf der Seite des Spielers)
          if (seenT[p.id] === undefined) seenT[p.id] = 0;
          for (const a of fl.match.actors) if (a.alive && a.team === team && Math.hypot(a.position.x - p.x, a.position.z - p.z) < R.near) { seenT[p.id] = now; break; }
        }
        if ((f.isPlayer && f.alive) || (O.current[team] && ctx.ai.S.time < O.current[team].until)) continue;   // Spieler führt / Team-Befehl gilt
        for (const id of Object.keys(mis)) { const m = mis[id]; if (now > m.until || fl.posts.find((p) => p.id === id).owner === team) delete mis[id]; }
        if (Object.keys(mis).length >= R.maxMissions) continue;
        const sab = ctx.ai.S.objective && ctx.ai.S.objective.sab ? ctx.ai.S.objective.sab.squadOrder(team) : null;
        for (const p of fl.posts) {
          if (p.owner === team || mis[p.id] || now - seenT[p.id] < R.idle) continue;
          const s = pickSquad(team, p, O, sab);
          if (!s) break;
          const d = Math.hypot(s.leader.position.x - p.x, s.leader.position.z - p.z), time = Math.min(540, 70 + d / R.speed);
          const o = O.issue(team, 'attack', s.leader.position.clone(), { time, target: { x: p.x, z: p.z }, post: p, squad: s.key });
          if (!o) continue;
          o.by = 'fh';
          mis[p.id] = { key: s.key, until: now + time };
          seenT[p.id] = now;                                              // erst nach `idle` s wieder prüfen, wenn der Auftrag scheitert
          ctx.events.emit('feldherrOrder', { team, post: p, squad: s.index + 1, key: s.key });
          break;                                                          // höchstens ein neuer Auftrag je Prüfung
        }
      }
    },
    /** Zustand für Tests: laufende Aufträge je Seite. */
    missions: () => ({ A: { ...mission.A }, B: { ...mission.B } }),
  };
}
