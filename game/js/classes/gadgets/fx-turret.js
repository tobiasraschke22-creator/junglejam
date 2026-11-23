// Gadget `turret` (Wachturm, engineer): small sentry for `life` s, `hp` hit points, shoots enemies within `range` m (line of sight).
// Hitscan through ctx.match.applyDamage (weapon 'turret', credit to the owner). Enemy bullets / explosions wear it down (fx-common targets).
import * as THREE from 'three';
import { registerUse } from './registry.js';
import { addSystem, addTarget, removeTarget, enforce, groundAhead, play } from './fx-common.js';
import { turretFoot, turretHead } from './fx-models.js';
import { GADGETS } from './data.js';

const list = [];
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Vector3();

registerUse('turret', (ctx, actor, def) => {
  const g = groundAhead(ctx, actor, 1.5);
  if (!g) return false;
  const foot = turretFoot(), head = turretHead();
  foot.position.set(g.x, g.y, g.z); head.position.set(g.x, g.y + 0.95, g.z); head.rotation.y = actor.yaw;
  ctx.scene.add(foot, head);
  const t = { owner: actor, team: actor.team, pos: new THREE.Vector3(g.x, g.y + 0.7, g.z), r: 0.75, hp: def.hp, maxHp: def.hp, repairable: !!def.repairable, dead: false, age: 0, cd: 0.6, scan: 0, tgt: null, foot, head,
    kill() { const i = list.indexOf(t); if (i >= 0) list.splice(i, 1); removeTarget(t); ctx.scene.remove(foot, head); },
    onDeath() { const fx = ctx.weapons && ctx.weapons.fx; if (fx) { fx.smoke(t.pos, 1.4, 3); fx.puff(t.pos, new THREE.Vector3(0, 1, 0), 6, 1); } play('metal_hit', t.pos); t.kill(); } };
  addTarget(t);
  list.push(t);
  enforce(list, t, def);
  play('switch', t.pos);
  return true;
});

function pickTarget(ctx, t, def) {
  let best = null, bd = def.range;
  _o.set(t.pos.x, t.pos.y + 0.25, t.pos.z);
  for (const e of ctx.match.actors) {
    if (!e.alive || e.team === t.team) continue;
    const d = Math.hypot(e.position.x - t.pos.x, e.position.y - t.pos.y, e.position.z - t.pos.z);
    if (d >= bd) continue;
    _c.set(e.position.x, e.position.y + e.height * 0.6, e.position.z);
    if (!ctx.physics.lineOfSight(_o, _c)) continue;
    bd = d; best = e;
  }
  return best;
}

function shoot(ctx, t, def, e) {
  _o.set(t.pos.x, t.pos.y + 0.25, t.pos.z);
  _c.set(e.position.x, e.position.y + e.height * 0.55, e.position.z);
  _d.subVectors(_c, _o).normalize();
  _d.x += (Math.random() - 0.5) * 0.07; _d.y += (Math.random() - 0.5) * 0.07; _d.z += (Math.random() - 0.5) * 0.07;
  _d.normalize();
  const h = ctx.physics.raycast(_o, _d, def.range + 4, { filter: (c) => !(c.data && c.data.passFrom && c.data.passFrom(_o)) });   // own shield pane lets it through
  const fx = ctx.weapons && ctx.weapons.fx;
  if (fx) { fx.tracer(_o, h ? h.point : _c, 420, 0.018); fx.worldFlash(_o, 0.5); }
  play('rifle', t.pos, { volume: 0.45 });
  if (h && h.type === 'actor' && h.actor.team !== t.team) ctx.match.applyDamage(h.actor, def.damage * (h.part === 'head' ? def.headMul : 1), t.owner, { weapon: 'turret', headshot: h.part === 'head', dir: _d.clone() });
}

addSystem({
  update(ctx, dt) {
    const def = GADGETS.turret;
    for (let i = list.length - 1; i >= 0; i--) {
      const t = list[i];
      t.age += dt;
      if (t.age > def.life || !t.owner) { t.kill(); continue; }
      t.cd -= dt; t.scan -= dt;
      if (t.scan <= 0) { t.scan = 0.25; t.tgt = pickTarget(ctx, t, def); }
      const e = t.tgt;
      if (!e || !e.alive) { t.tgt = null; t.head.rotation.y += dt * 0.6; continue; }
      const want = Math.atan2(-(e.position.x - t.pos.x), -(e.position.z - t.pos.z));
      let d = want - t.head.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      t.head.rotation.y += Math.max(-7 * dt, Math.min(7 * dt, d));
      if (t.cd <= 0 && Math.abs(d) < 0.25) { t.cd = 60 / def.rpm; shoot(ctx, t, def, e); }
    }
  },
  clear() { for (let i = list.length - 1; i >= 0; i--) list[i].kill(); },
});
