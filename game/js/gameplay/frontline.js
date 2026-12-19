// Spielstand des Modus „Frontlinie" (settings.mode === 'frontlinie'): Stützpunkte, Haltepunkte, Teamgröße.
// Von core/match.js angelegt (ctx.match.frontline, sonst null). Zahlen: gameplay/frontline-rules.js.
// Teile: frontline-capture.js (Eroberungsleiste), frontline-spawn.js (Vorposten + vorderer Spawn),
// frontline-sabotage.js (Sprengziel), frontline-squads/-command/-support/-bot-support.js (Befehlskette, E5). `flags` = `posts` (gleiche Form wie conquest.flags: Welt-Fahnen, Minikarte, Bot-Ziele).
// Abschüsse zählen über match.score (killPoints); Zeit und Punktelimit setzt match.js aus den Regeln.
import { FRONTLINE, squadLayout } from './frontline-rules.js';
import { FLAGS, FRONTLINE_DATA } from '../world/layout.js';
import { updatePost } from './frontline-capture.js';
import { createForward } from './frontline-spawn.js';
import { createSabotage } from './frontline-sabotage.js';
import { createSquads } from './frontline-squads.js';
import { createSupport } from './frontline-support.js';
import { createCommand } from './frontline-command.js';
import { createCommanders } from './squad-commander.js';
import { BATTLE } from './battle-rules.js';
import { attachBattle } from './battle.js';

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
    const bData = FRONTLINE_DATA && FRONTLINE_DATA.battle;   // Großschlacht: Kartendaten FRONTLINE.battle (maps/havelheide/battle-data.js)
    this.rules = bData ? { ...FRONTLINE, match: { ...FRONTLINE.match, ...BATTLE.match } } : FRONTLINE;
    const ph = match.ctx.physics;
    // Stützpunkte: Kartendaten (maps/<id>/frontline.js, mit Vorposten-Standort) oder die gleichmäßig verteilten Flaggen der Karte
    this.posts = (FRONTLINE_DATA ? FRONTLINE_DATA.posts : pickEven(FLAGS, FRONTLINE.posts.count)).map((f) => ({
      ...f, y: ph.heightAt(f.x, f.z), owner: null, progress: 0, contested: false, count: { A: 0, B: 0 }, held: 0,
    }));
    this.flags = this.posts;
    this.layout = squadLayout(match.ctx.settings.teamSize, !!bData);   // { squads, platoons, squadSize, perPlatoon } je Team
    this.holdTimer = 0;
    this.forward = createForward(this);
    this.sabotage = createSabotage(this);
    this.squads = createSquads(this);     // E5: Trupps zu 4, Truppführer, Kommandant
    this.support = createSupport(this);   // E5: Artillerie / Rauch / Versorgung alle 180 s
    this.command = createCommand(this);   // E5: Befehlskette (Bot-Kommandant, Spieler-Tasten)
    this.commanders = createCommanders(this);   // Bauplan 19 E8: KI-Trupp-Kommandanten mit Führungsstil + Feldherr-Sektoren
    this.battle = bData ? attachBattle(this, bData) : null;   // Bauplan 19 E7: Großschlacht (Rollen, Fahrzeug-Pool, Sprung-Wiederkehr), sonst null
  }

  /** Vorposten-Props für destruct.build (main.js hängt sie vor dem Bauen an PROPS an). */
  outpostProps() { return this.forward.outpostProps(); }
  outpostBuilt(id, obj) { this.forward.outpostBuilt(id, obj); }
  outpostDestroyed(id) { this.forward.outpostDestroyed(id); }
  /** {x, z} am vordersten eigenen Vorposten oder null (Basis-Spawn). Von Match.respawn gefragt. */
  pickSpawn(team) { return this.forward.pickSpawn(team); }

  owned(team) { return this.posts.filter((p) => p.owner === team); }
  ownedCount(team) { return this.owned(team).length; }

  /** Pro Frame (aus Match.update): Haltepunkte für gehaltene Stützpunkte, Punktelimit prüfen. */
  update(dt) {
    const m = this.match, R = this.rules.match;
    for (const p of this.posts) if (updatePost(p, dt, m.actors, m.ctx.events)) this.forward.onOwnerChange(p);
    this.forward.update();
    this.sabotage.update(dt);
    this.squads.update(dt);
    this.command.update();
    this.commanders.update(dt);
    this.support.update(dt);
    if (this.battle) this.battle.update(dt);
    this.holdTimer += dt;
    while (this.holdTimer >= R.holdInterval) {
      this.holdTimer -= R.holdInterval;
      for (const team of ['A', 'B']) m.score[team] += this.ownedCount(team) * R.holdPoints;
    }
    if (m.score.A >= m.scoreLimit || m.score.B >= m.scoreLimit) m.end();
  }
}
