// Nebenziele der Kampagne (Kapitel auf Havelheide): Anzeige während der Runde, ein Stern bleibt für immer gespeichert (localStorage js-campaign-goals).
//   goalText(goal) -> Text fürs Kapitelmenü; hasStar(i); attachGoal(ctx, i, goal) -> { update(dt) } zählt Ereignisse des Spielers.
export const GOALS_KEY = 'js-campaign-goals';
const TEXT = {
  capture: (n) => (n === 1 ? 'Sei beim Einnehmen eines Stützpunkts dabei' : `Sei beim Einnehmen von ${n} Stützpunkten dabei`),
  boat: (n) => `Fahre ${n} m mit dem Boot`,
  vehicles: (n) => `Zerstöre ${n} Fahrzeuge`,
  kills: (n) => `Schaffe ${n} Abschüsse`,
};
const NEAR = 45;                                            // so nah (m) muss der Spieler beim Einnehmen am Stützpunkt sein

export const goalText = (g) => TEXT[g.kind](g.n);

/** Kapitelnummern mit erfülltem Nebenziel; Unlesbares zählt als leer. */
export function stars() {
  try {
    const v = JSON.parse(localStorage.getItem(GOALS_KEY) || '[]');
    return Array.isArray(v) ? v.filter((i) => Number.isInteger(i) && i >= 0) : [];
  } catch { return []; }
}

export function attachGoal(ctx, chapter, goal) {
  const el = document.createElement('div'), me = () => ctx.player, seen = new WeakSet();
  el.id = 'chapter-goal';
  document.getElementById('hud').append(el);
  let have = 0, done = false, acc = 0, shown = '';
  const had = stars().includes(chapter);
  const draw = () => {
    const t = done ? `★ Nebenziel geschafft` : `${had ? '★' : '☆'} ${goalText(goal)} · ${Math.min(goal.n, Math.floor(have))}/${goal.n}`;
    if (t !== shown) { shown = el.textContent = t; el.classList.toggle('done', done); }
  };
  const add = (n) => {
    if (done) return;
    have += n;
    if (have >= goal.n) {
      done = true;
      try { localStorage.setItem(GOALS_KEY, JSON.stringify([...new Set([...stars(), chapter])])); } catch { /* Speicher gesperrt: zählt nur für diese Runde */ }
    }
    draw();
  };
  if (goal.kind === 'capture') ctx.events.on('flagCaptured', ({ flag, team }) => {
    const p = me();
    if (team === p.team && p.alive && Math.hypot(p.position.x - flag.x, p.position.z - flag.z) < NEAR) add(1);
  });
  if (goal.kind === 'kills') ctx.events.on('kill', ({ killer, victim }) => { if (killer === me() && victim.team !== killer.team) add(1); });
  draw();
  return {
    update(dt) {
      if (done || ctx.match.over) return;
      const v = me().vehicle;
      if (goal.kind === 'boat' && v && v.isBoat) add(v.speed * dt);
      if (goal.kind !== 'vehicles' || (acc += dt) < 0.5) return;
      acc = 0;
      for (const w of ctx.vehicles.list) {
        if (!w.wreck || seen.has(w)) continue;
        seen.add(w);
        if (w.team !== me().team && w.killer() === me()) add(1);
      }
    },
  };
}
