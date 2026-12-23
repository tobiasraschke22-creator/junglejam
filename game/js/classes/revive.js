// Downed soldiers: everyone who dies can be revived by a medic for a few seconds (the ragdoll stays).
import { PLAYER } from '../config.js';
import { REVIVE } from './defs.js';

export function createRevive(K) {
  const ctx = K.ctx;
  const downed = new Map();      // actor -> { t, x, y, z }

  const medicNear = (victim) => {
    for (const a of ctx.match.actors) {
      if (a === victim || !a.alive || a.team !== victim.team || a.classId !== 'medic') continue;
      if (Math.hypot(a.position.x - victim.position.x, a.position.z - victim.position.z) < 50) return true;
    }
    return false;
  };

  ctx.events.on('kill', ({ victim, weapon }) => {
    if (!victim || ctx.settings.mode === 'sandbox' || weapon === 'fall' || weapon === 'collapse') return;
    downed.set(victim, { t: REVIVE.downTime, x: victim.position.x, y: victim.position.y, z: victim.position.z });
    // stay down long enough for a medic to arrive (only when one is around)
    if (victim.respawnTimer < REVIVE.downTime && medicNear(victim)) victim.respawnTimer = REVIVE.downTime;
  });
  ctx.events.on('spawn', ({ actor }) => downed.delete(actor));

  function reviveBot(bot, d) {
    const S = K.ctx.ai.S;
    if (S.ragdolls) S.ragdolls.stop(bot);
    bot.body.reset();
    bot.mesh.visible = true;
    bot.position.set(d.x, d.y + 0.05, d.z);
    bot.velocity.set(0, 0, 0);
    bot.height = PLAYER.height; bot.crouching = false; bot.proneOn = false;
    bot.target = null; bot.huntUntil = 0; bot.cs = 0; bot.retreatUntil = 0; bot.relocate = false;
    bot.path = null; bot.hasGoal = false; bot.goalActive = false; bot.needPlan = true; bot.replan = false;
    bot.reloadT = 0; bot.fireCd = 0.6; bot.switchT = 0; bot.throwT = -1; bot.pendingThrow = null; bot.burstLeft = 0;
    bot.holdT = 1 + Math.random(); bot.holdYaw = bot.yaw; bot.stuckT = 0; bot.stuckCount = 0;
  }

  return {
    downed,
    isDowned(a) { return downed.has(a) && !a.alive; },
    /** Nearest downed team mate of `actor` within r metres (horizontal), or null. */
    nearest(actor, r, minLeft = 0) {
      let best = null, bd = r;
      for (const [a, d] of downed) {
        if (a.alive || a.team !== actor.team || a === actor || d.t < minLeft) continue;
        const dist = Math.hypot(d.x - actor.position.x, d.z - actor.position.z);
        if (dist < bd && Math.abs(d.y - actor.position.y) < 2.6) { bd = dist; best = a; }
      }
      return best;
    },
    revive(medic, target) {
      const d = downed.get(target);
      if (!d || target.alive || ctx.match.over) return false;
      downed.delete(target);
      target.alive = true;
      target.health = Math.min(target.maxHealth, REVIVE.health);
      target.respawnTimer = 0;
      target.protectTimer = 1.5;
      target.lastAttacker = null;
      if (target.isPlayer) { target.position.set(d.x, d.y + 0.05, d.z); target.velocity.set(0, 0, 0); target.deathTime = 0; } else reviveBot(target, d);
      const m = ctx.match;
      if (medic) {
        medic.revives = (medic.revives || 0) + 1;
        if (ctx.settings.mode !== 'sandbox' && ctx.settings.mode !== 'capture' && !m.survival) {
          m.score[medic.team] += REVIVE.score;
          if (m.score[medic.team] >= m.scoreLimit) m.end();
        }
      }
      if (m.conquest) m.conquest.tickets[target.team] += 1;    // the death cost a ticket
      ctx.events.emit('revive', { medic, target });
      return true;
    },
    update(dt) {
      for (const [a, d] of downed) {
        d.t -= dt;
        if (a.alive || d.t <= 0) downed.delete(a);
      }
    },
  };
}
