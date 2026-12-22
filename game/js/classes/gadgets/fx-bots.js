// Simple bot rules for gadgets (docs/archiv 17, E3). Everything else: bots do not use gadgets.
//  - assault bot, hit within the last second, health < 75 %, enemy known 6-40 m away: throws smoke (lands ~9 m ahead, blocks sight)
//  - medic bot: two or more team mates (itself included) within 6 m below 60 % health: throws a heal cloud at its feet
// Checked twice a second per bot; the normal cooldown (gadgets/index.js tryUse) limits the rate. Pure rule file, no ai/ changes.
import * as THREE from 'three';
import { addSystem } from './fx-common.js';

const _v = new THREE.Vector3();
let acc = 0;

function use(ctx, bot, id, dir, speed) {
  bot.gadgetAim = dir; bot.gadgetSpeed = speed;
  try { return ctx.classes.gadgets.tryUse(id, bot).ok; } finally { bot.gadgetAim = null; bot.gadgetSpeed = 0; }
}

function assaultRule(ctx, bot) {
  const la = bot.lastAttacker, e = bot.target || (la && la.team !== bot.team ? la : null);
  if (!e || !e.alive || ctx.match.time - bot.lastDamageTime > 1 || bot.health > bot.maxHealth * 0.75) return;
  const d = Math.hypot(e.position.x - bot.position.x, e.position.z - bot.position.z);
  if (d < 6 || d > 40) return;
  _v.set(e.position.x - bot.position.x, 0, e.position.z - bot.position.z).normalize();
  _v.y = 0.75;
  use(ctx, bot, 'smoke', _v, 11);
}

function medicRule(ctx, bot) {
  let hurt = 0;
  for (const a of ctx.match.actors) {
    if (!a.alive || a.team !== bot.team || a.health > a.maxHealth * 0.6) continue;
    if (Math.hypot(a.position.x - bot.position.x, a.position.z - bot.position.z) < 6) hurt++;
  }
  if (hurt < 2) return;
  bot.flatForward(_v); _v.multiplyScalar(0.4); _v.y = -0.9;
  use(ctx, bot, 'healcloud', _v, 4);
}

addSystem({
  update(ctx, dt) {
    acc += dt;
    if (acc < 0.5) return;
    acc = 0;
    for (const a of ctx.match.actors) {
      if (a.isPlayer || !a.alive || a.vehicle || ctx.match.over) continue;
      if (a.classId === 'assault') assaultRule(ctx, a);
      else if (a.classId === 'medic') medicRule(ctx, a);
    }
  },
  clear() { acc = 0; },
});
