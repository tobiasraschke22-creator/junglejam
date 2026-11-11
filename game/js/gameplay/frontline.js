// Spielstand des Modus „Frontlinie" (settings.mode === 'frontlinie'): Stützpunkte, Haltepunkte, Teamgröße.
// Von core/match.js angelegt (ctx.match.frontline, sonst null). Zahlen: gameplay/frontline-rules.js.
// Abschüsse zählen über match.score (killPoints); Zeit und Punktelimit setzt match.js aus den Regeln.
import { FRONTLINE, squadLayout } from './frontline-rules.js';
import { FLAGS } from '../world/layout.js';

/** n gleichmäßig verteilte Einträge (erster, mittlerer, letzter …), bei weniger Daten alle. */
function pickEven(list, n) {
  if (list.length <= n) return list.slice();
  const out = [];
  for (let i = 0; i < n; i++) out.push(list[Math.round(i * (list.length - 1) / (n - 1))]);
  return out;
}

export class Frontline {
  constructor(match) {
    this.match = match;
    this.rules = FRONTLINE;
    const ph = match.ctx.physics;
    // Stützpunkte = die Flaggen-Orte der aktiven Karte (Karte „Frontlinie Nord" liefert später eigene)
    this.posts = pickEven(FLAGS, FRONTLINE.posts.count).map((f) => ({
      ...f, y: ph.heightAt(f.x, f.z), owner: null, progress: 0, contested: false, count: { A: 0, B: 0 },
    }));
    this.layout = squadLayout(match.ctx.settings.teamSize);   // { squads, platoons, squadSize } je Team
    this.holdTimer = 0;
  }

  owned(team) { return this.posts.filter((p) => p.owner === team); }
  ownedCount(team) { return this.owned(team).length; }

  /** Pro Frame (aus Match.update): Haltepunkte für gehaltene Stützpunkte, Punktelimit prüfen. */
  update(dt) {
    const m = this.match, R = FRONTLINE.match;
    this.holdTimer += dt;
    while (this.holdTimer >= R.holdInterval) {
      this.holdTimer -= R.holdInterval;
      for (const team of ['A', 'B']) m.score[team] += this.ownedCount(team) * R.holdPoints;
    }
    if (m.score.A >= m.scoreLimit || m.score.B >= m.scoreLimit) m.end();
  }
}
