// Modus "Überleben" (m=survival): Wellen von Gegnern gegen dich und bis zu drei Kameraden. Wer fällt, kommt mit der nächsten Welle zurück;
// liegen alle am Boden, ist Schluss. Nach WAVES Wellen ist die Runde gewonnen. Punktestand: A = Welle, B = Gegner, die noch übrig sind.
export const SURVIVAL = { waves: 12, mates: 3, pool: 12, first: 5, more: 2, pause: 12, gap: 1.6, health: 0.06, healthMax: 1.6, rest: 3, showAfter: 20, endAfter: 150 };
const BEST_KEY = 'js-ueberleben';

export const waveSize = (n) => SURVIVAL.first + SURVIVAL.more * (n - 1);
/** Beste geschaffte Welle auf diesem Gerät (eigener Eintrag, die Spieleinstellungen bleiben unberührt). */
export function bestWave() { try { return Number(JSON.parse(localStorage.getItem(BEST_KEY) || '{}').welle) || 0; } catch { return 0; } }

export class Survival {
  constructor(match) {
    this.match = match;
    this.wave = 0; this.left = 0; this.pause = 6; this.spawnT = 0; this.cleared = 0; this.record = false; this.restT = 0;
    match.scoreLimit = match.timeLeft = Infinity;
  }

  /** Beginnt die nächste Welle: Kameraden stehen wieder auf, Gegner kommen nacheinander (höchstens `pool` gleichzeitig). */
  next() {
    const m = this.match;
    this.reviveTeam();                                           // auch wer in der Pause gefallen ist
    this.wave++; this.restT = 0; this.left = waveSize(this.wave); this.spawnT = 0;
    const hp = Math.min(SURVIVAL.healthMax, 1 + SURVIVAL.health * (this.wave - 1));
    for (const a of m.actors) if (a.team === 'B') a.maxHealth = Math.round(100 * hp);
    m.ctx.events.emit('wave', { wave: this.wave, size: this.left });
  }

  /** Die letzten Gegner einer Welle erscheinen auf der Minikarte. */
  get reveal() { return this.restT > SURVIVAL.showAfter; }

  reviveTeam() {
    for (const a of this.match.actors) if (a.team === 'A') { if (!a.alive) this.match.respawn(a); else a.health = a.maxHealth; }
  }

  update(dt) {
    const m = this.match;
    let mine = 0, foes = 0, free = null;
    for (const a of m.actors) {
      if (a.protectTimer > 0) a.protectTimer -= dt;
      if (a.team === 'A') { if (a.alive) mine++; } else if (a.alive) foes++; else if (!free || (a.fellAt ?? -99) < (free.fellAt ?? -99)) free = a;
      if (!a.alive) a.respawnTimer = 9;                          // niemand steht von selbst auf; Sanitäter dürfen helfen
    }
    if (this.pause > 0) {
      if ((this.pause -= dt) <= 0) this.next();
    } else {
      if (!mine) { this.finish(false); return; }
      this.spawnT -= dt;
      if (this.left > 0 && free && this.spawnT <= 0 && m.time - (free.fellAt ?? -99) > 4) { this.spawnT = SURVIVAL.gap; this.left--; foes++; m.respawn(free); }
      this.restT = !this.left && foes <= SURVIVAL.rest ? this.restT + dt : 0;      // nur noch wenige: erst auf der Karte zeigen, dann weiter
      if (!this.left && (!foes || this.restT > SURVIVAL.endAfter)) {
        this.cleared = this.wave;
        if (this.cleared >= SURVIVAL.waves) { this.finish(true); return; }
        this.pause = SURVIVAL.pause;
        this.reviveTeam();
        m.ctx.events.emit('waveDone', { wave: this.cleared });
      }
    }
    m.score.A = Math.max(1, this.wave); m.score.B = this.left + foes;
  }

  finish(won) {
    const m = this.match;
    if (this.cleared > bestWave()) { this.record = true; try { localStorage.setItem(BEST_KEY, JSON.stringify({ welle: this.cleared })); } catch { /* kein Speicher: Bestwert gilt nur für diese Runde */ } }
    this.won = won;
    m.end();
  }
}
