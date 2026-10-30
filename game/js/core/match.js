// Team deathmatch rules: damage, kills, score, respawns, timer.
import { MATCH } from '../config.js';
import { SPAWNS, SPAWN_YAW } from '../world/layout.js';

export class Match {
  constructor(ctx) {
    this.ctx = ctx;
    this.actors = [];
    this.score = { A: 0, B: 0 };
    this.timeLeft = MATCH.timeLimit;
    this.scoreLimit = MATCH.scoreLimit;
    this.over = false;
    this.winner = null;
    this.time = 0;
  }

  add(actor) {
    this.actors.push(actor);
    this.ctx.physics.actors = this.actors;
  }

  start() {
    for (const a of this.actors) this.respawn(a);
    this.ctx.events.emit('matchStart', {});
  }

  enemiesOf(actor) { return this.actors.filter((a) => a.team !== actor.team); }
  teammatesOf(actor) { return this.actors.filter((a) => a.team === actor.team && a !== actor); }

  /** Pick the team spawn point farthest from living enemies. */
  pickSpawn(team) {
    const pts = SPAWNS[team];
    let best = pts[0], bestScore = -Infinity;
    for (const p of pts) {
      let minD = Infinity;
      for (const a of this.actors) {
        if (!a.alive) continue;
        const d = Math.hypot(a.position.x - p.x, a.position.z - p.z);
        if (a.team !== team) minD = Math.min(minD, d);
        else if (d < 1.5) minD = Math.min(minD, d * 5); // avoid stacking on teammates
      }
      const s = minD + Math.random() * 4;
      if (s > bestScore) { bestScore = s; best = p; }
    }
    return best;
  }

  respawn(actor) {
    const p = this.pickSpawn(actor.team);
    const y = this.ctx.physics.heightAt(p.x, p.z) + 0.05;
    actor.spawn(p.x, y, p.z, SPAWN_YAW[actor.team] + (Math.random() - 0.5) * 0.4);
    actor.protectTimer = MATCH.spawnProtection;
    this.ctx.events.emit('spawn', { actor });
  }

  /**
   * Apply damage. info: { weapon, headshot, dir (THREE.Vector3, direction of travel), explosive }
   * Friendly fire is off (self damage from own grenade is on).
   */
  applyDamage(target, amount, attacker, info = {}) {
    if (this.over || !target || !target.alive) return 0;
    if (attacker && attacker !== target && attacker.team === target.team) return 0;
    if (target.protectTimer > 0) return 0;
    const dmg = Math.min(target.health, amount);
    target.health -= dmg;
    target.lastDamageTime = this.time;
    if (attacker) target.lastAttacker = attacker;
    this.ctx.events.emit('damage', { target, attacker, amount: dmg, headshot: !!info.headshot, dir: info.dir || null, weapon: info.weapon || null });
    const kill = target.health <= 0;
    if (attacker && attacker !== target) {
      this.ctx.events.emit('hit', { shooter: attacker, target, headshot: !!info.headshot, kill });
    }
    if (kill) this.kill(target, attacker, info);
    return dmg;
  }

  kill(victim, killer, info) {
    victim.health = 0;
    victim.deaths++;
    victim.die(info);
    victim.respawnTimer = MATCH.respawnDelay;
    if (killer && killer !== victim) {
      killer.kills++;
      this.score[killer.team]++;
    } else if (this.ctx.settings.mode !== 'sandbox') {
      // suicide: point for the other team (not in the sandbox, which keeps no score)
      this.score[victim.team === 'A' ? 'B' : 'A']++;
    }
    this.ctx.events.emit('kill', { killer: killer || victim, victim, weapon: info?.weapon || null, headshot: !!info?.headshot });
    if (this.score.A >= this.scoreLimit || this.score.B >= this.scoreLimit) this.end();
  }

  end() {
    if (this.over) return;
    this.over = true;
    this.winner = this.score.A > this.score.B ? 'A' : this.score.B > this.score.A ? 'B' : null;
    this.ctx.events.emit('matchEnd', { winner: this.winner, score: { ...this.score } });
  }

  update(dt) {
    if (this.over) return;
    this.time += dt;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.end(); return; }
    for (const a of this.actors) {
      if (a.protectTimer > 0) a.protectTimer -= dt;
      if (!a.alive) {
        a.respawnTimer -= dt;
        if (a.respawnTimer <= 0) this.respawn(a);
      }
    }
  }
}
