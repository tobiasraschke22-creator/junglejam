// Bots: class choice on every spawn, medic revive walk, medic heal packs, recon spotting.
import * as THREE from 'three';
import { navTo, lookAtPoint, SPRINT } from '../ai/move.js';
import { CLASSES, CLASS_ORDER, REVIVE, HEAL } from './defs.js';
import { botSpot } from './recon.js';

const _o = new THREE.Vector3(), _v = new THREE.Vector3(), _f = new THREE.Vector3();

export function createBotDuty(K) {
  const ctx = K.ctx;

  function pickClass(bot) {
    const mates = ctx.match.actors.filter((a) => a.team === bot.team && a !== bot);
    const n = Math.max(1, mates.filter((a) => !a.isPlayer).length + 1);
    const count = {};
    for (const id of CLASS_ORDER) count[id] = mates.filter((a) => a.classId === id).length;
    const cap = { medic: Math.max(1, Math.round(n * 0.4)), engineer: Math.max(1, Math.round(n * 0.3)), recon: Math.max(1, Math.round(n * 0.25)), assault: 99 };
    if(n>=4)for(const id of ['medic','engineer','assault','recon'])if(count[id]===0)return id;
    let total = 0;
    const w = CLASS_ORDER.map((id) => {
      let x = CLASSES[id].botWeight*(bot.profile?.favourite===id?1.7:1);
      if (count[id] >= cap[id]) x *= 0.08;
      if (id === 'medic' && count.medic === 0 && n >= 3) x *= 3;       // a team wants one medic
      total += x;
      return x;
    });
    let r = Math.random() * total;
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return CLASS_ORDER[i]; }
    return 'assault';
  }

  return {
    /** Called from the AI spawn hook (after Bot.spawn reset the basics). */
    assignBot(bot) {
      const id = pickClass(bot), def = CLASSES[id];
      bot.classId = id;
      bot.primary = def.weapons[0];
      bot.weapon = bot.primary;
      bot.body.setWeapon(bot.weapon);
      bot.role = id === 'recon' ? 'sniper' : 'rifle';
      bot.grenades = def.grenades;
      bot.rpgRole = id === 'engineer';
      bot.rpgVehOnly = id === 'engineer' && !(bot.diff.accuracy >= 0.6);     // easy / medium: rockets only against vehicles
      bot.rockets = bot.rpgRole ? 2 : 0;
      bot.body.setRpg(bot.rockets > 0);
      bot.reviveTarget = null; bot.reviveT = 0; bot.reviveCheckT = 0; bot.reviveSkip = bot.reviveSkip || new Map();
      bot.packs = def.ability && id === 'medic' ? def.ability.charges : 0;
      bot.abilityCd = ctx.time + 5 + Math.random() * 6;
    },

    /** Brain hook while no enemy is in sight. Returns true while the bot is busy with its class duty. */
    botStep(bot, dt, S) {
      if (bot.classId !== 'medic' || !bot.alive || ctx.match.over) return false;
      const now = S.time, R = K.revive;
      let tgt = bot.reviveTarget;
      if (tgt && (tgt.alive || !R.downed.has(tgt))) { tgt = bot.reviveTarget = null; bot.reviveT = 0; }
      if (!tgt && now > bot.reviveCheckT) {
        bot.reviveCheckT = now + 0.6;
        let best = null, bd = 48;
        for (const [a, d] of R.downed) {
          if (a.alive || a.team !== bot.team) continue;
          if ((bot.reviveSkip.get(a) || 0) > now) continue;
          const dist = Math.hypot(d.x - bot.position.x, d.z - bot.position.z);
          if (dist < bd && d.t > dist / 6 + REVIVE.holdTime + 0.5) { bd = dist; best = a; }
        }
        if (best) { bot.reviveTarget = tgt = best; bot.reviveT = 0; }
      }
      if (!tgt) return false;
      const d = R.downed.get(tgt);
      const dist = Math.hypot(d.x - bot.position.x, d.z - bot.position.z);
      bot.aimRaised = 0.3;
      if (dist > REVIVE.range - 0.5) {
        const arrived = navTo(bot, d.x, d.z, SPRINT, S, 1.2);
        if (bot.pathFail || (arrived && dist > REVIVE.range)) {
          bot.pathFail = false; bot.hasGoal = false;
          bot.reviveSkip.set(tgt, now + 10); bot.reviveTarget = null;
          return false;
        }
        return true;
      }
      bot.wantSpeed = 0; bot.wantCrouch = true;
      lookAtPoint(bot, d.x, d.y + 0.2, d.z);
      bot.reviveT += dt;
      if (bot.reviveT >= REVIVE.holdTime) { R.revive(bot, tgt); bot.reviveTarget = null; bot.reviveT = 0; }
      return true;
    },

    /** Per-frame bot abilities that need no brain involvement. */
    update() {
      const now = ctx.time;
      const bots = ctx.ai && ctx.ai.bots;
      if (!bots) return;
      for (let i = 0; i < bots.length; i++) {
        const b = bots[i];
        if (!b.alive || now < b.abilityCd) continue;
        if (b.classId === 'recon') {
          b.abilityCd = now + 1.0;
          if (b.target && b.target.alive && now - b.targetSeenT < 0.5 && now >= (b.spotCd || 0)) {
            b.spotCd = now + 8;
            botSpot(ctx, b);
          }
        } else if (b.classId === 'medic' && b.packs > 0) {
          b.abilityCd = now + 1.5;
          let hurt = 0;
          for (const a of ctx.match.actors) {
            if (!a.alive || a.team !== b.team || a.health > 62) continue;
            if (Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z) < HEAL.radius * 0.9) hurt++;
          }
          if (hurt > 0) {
            b.packs--; b.abilityCd = now + 12;
            b.eyePosition(_o); b.flatForward(_f);
            _o.addScaledVector(_f, 0.4); _o.y -= 0.6;
            _v.copy(_f).multiplyScalar(2).setY(1.5);
            K.heal.throwPack(b, _o, _v);
          }
        }
      }
    },
  };
}
