// Conquest rules (Battlefield-style): three flags, capture by standing near them, tickets.
// Used by Match when ctx.settings.mode === 'conquest'.
import { riverX } from '../world/layout.js';

export const CONQUEST = {
  tickets: 200,
  timeLimit: 900,
  radius: 12,          // horizontal capture radius
  height: 14,          // max vertical distance from the flag base
  captureTime: 10,     // seconds for one soldier to go from neutral to owned
  maxRate: 3,          // more soldiers capture faster, up to this factor
  bleedEvery: 3,       // seconds per lost ticket per extra flag held by the enemy
  regen: 0.05,         // progress per second back to the owner when nobody is there
};

export class Conquest {
  constructor(match) {
    this.match = match;
    this.ctx = match.ctx;
    const y = (x, z) => this.ctx.physics.heightAt(x, z);
    this.flags = [
      { id: 'A', name: 'Ruinen', x: -55, z: 0 },
      { id: 'B', name: 'Tempel', x: 0, z: 0 },
      { id: 'C', name: 'Fluss', x: riverX(0) + 10, z: 0 },
    ].map((f) => ({ ...f, y: y(f.x, f.z), owner: null, progress: 0, contested: false, count: { A: 0, B: 0 } }));
    this.tickets = { A: CONQUEST.tickets, B: CONQUEST.tickets };
    this.bleed = { A: 0, B: 0 };
  }

  owned(team) { return this.flags.filter((f) => f.owner === team); }

  /** Is an actor inside a flag's capture zone? */
  inside(f, a) {
    return Math.hypot(a.position.x - f.x, a.position.z - f.z) <= CONQUEST.radius && Math.abs(a.position.y - f.y) <= CONQUEST.height;
  }

  onDeath(victim) {
    this.tickets[victim.team] = Math.max(0, this.tickets[victim.team] - 1);
  }

  update(dt) {
    const ev = this.ctx.events;
    for (const f of this.flags) {
      f.count.A = 0; f.count.B = 0;
      for (const a of this.match.actors) if (a.alive && this.inside(f, a)) f.count[a.team]++;
      const diff = f.count.A - f.count.B;
      f.contested = f.count.A > 0 && f.count.B > 0;
      const before = f.progress;
      if (diff !== 0) {
        const rate = Math.min(CONQUEST.maxRate, Math.abs(diff)) / CONQUEST.captureTime;
        f.progress = Math.max(-1, Math.min(1, f.progress + Math.sign(diff) * rate * dt));
      } else if (!f.contested) {
        // drift back toward the owner's full state (or to neutral if unowned)
        const target = f.owner === 'A' ? 1 : f.owner === 'B' ? -1 : 0;
        const d = target - f.progress;
        f.progress += Math.sign(d) * Math.min(Math.abs(d), CONQUEST.regen * dt);
      }
      // ownership changes
      if (f.owner === 'A' && before > 0 && f.progress <= 0) { f.owner = null; ev.emit('flagNeutral', { flag: f, lostBy: 'A' }); }
      if (f.owner === 'B' && before < 0 && f.progress >= 0) { f.owner = null; ev.emit('flagNeutral', { flag: f, lostBy: 'B' }); }
      if (f.owner !== 'A' && f.progress >= 1) { f.owner = 'A'; ev.emit('flagCaptured', { flag: f, team: 'A' }); }
      if (f.owner !== 'B' && f.progress <= -1) { f.owner = 'B'; ev.emit('flagCaptured', { flag: f, team: 'B' }); }
    }
    // ticket bleed for the team holding fewer flags
    const nA = this.owned('A').length, nB = this.owned('B').length;
    for (const [team, mine, theirs] of [['A', nA, nB], ['B', nB, nA]]) {
      const lead = theirs - mine;
      if (lead > 0 && theirs >= 2) {
        this.bleed[team] += dt * lead;
        while (this.bleed[team] >= CONQUEST.bleedEvery) {
          this.bleed[team] -= CONQUEST.bleedEvery;
          this.tickets[team] = Math.max(0, this.tickets[team] - 1);
        }
      } else this.bleed[team] = 0;
    }
    if (this.tickets.A <= 0 || this.tickets.B <= 0) this.match.end();
  }

  winner() {
    const { A, B } = this.tickets;
    return A > B ? 'A' : B > A ? 'B' : null;
  }

  /** Spawn at an owned flag that has no enemy within 25 m (half of the time), else null. */
  pickFlagSpawn(team) {
    const safe = this.owned(team).filter((f) => !this.match.actors.some((a) => a.alive && a.team !== team &&
      Math.hypot(a.position.x - f.x, a.position.z - f.z) < 25));
    if (!safe.length || Math.random() < 0.5) return null;
    const f = safe[Math.floor(Math.random() * safe.length)];
    const ph = this.ctx.physics;
    for (let i = 0; i < 12; i++) {
      // ring around the flag; widen it on later tries (the temple flag sits on a big pyramid)
      const ang = Math.random() * Math.PI * 2, r = 5 + i * 1.2 + Math.random() * 3;
      const x = f.x + Math.cos(ang) * r, z = f.z + Math.sin(ang) * r;
      const y = ph.heightAt(x, z);
      if (y < -0.8) continue; // not into the river
      if (ph.overlapSphere(x, y + 0.9, z, 0.7).length === 0) return { x, z };
    }
    return null;
  }
}
