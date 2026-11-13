// Gadget `demopack` (Sprengpaket, engineer): places a charge ahead; pressing the gadget key again detonates it (remote igniter, no
// cooldown check). Strong against walls (structureDamage) and enemy vehicles (vehicleDamage). Max 1 per engineer; an enemy can shoot it
// (it then goes off early); it fizzles after `life` s or when its owner dies.
import * as THREE from 'three';
import { registerUse, registerRecall } from './registry.js';
import { addSystem, addTarget, removeTarget, enforce, groundAhead, play, toast } from './fx-common.js';
import { demo } from './fx-models.js';
import { GADGETS } from './data.js';

const list = [];
const _p = new THREE.Vector3();

function detonate(ctx, def, c, by) {
  c.kill();
  _p.set(c.pos.x, c.pos.y + 0.2, c.pos.z);
  const vs = ctx.vehicles && ctx.vehicles.list;
  if (vs) for (const v of vs) {
    if (!v || v.dead || v.wreck || v.team === c.team || !v.takeDamage) continue;
    const q = v.body ? v.body.position : v.position;
    if (Math.hypot(q.x - _p.x, q.z - _p.z) < def.blastRadius + 2 && Math.abs(q.y - _p.y) < 5) v.takeDamage(def.vehicleDamage, c.owner);
  }
  ctx.weapons.explode(_p, def.blastRadius, def.damage, c.owner, { structure: def.structureDamage, crater: def.crater, impulse: 200, lift: 1.4, shake: 1.2, weapon: 'demopack' });
}

registerUse('demopack', (ctx, actor, def) => {
  const g = groundAhead(ctx, actor, 1.3);
  if (!g) return false;
  const mesh = demo();
  mesh.position.set(g.x, g.y + 0.02, g.z); mesh.rotation.y = actor.yaw;
  ctx.scene.add(mesh);
  const c = { owner: actor, team: actor.team, pos: new THREE.Vector3(g.x, g.y + 0.1, g.z), r: 0.4, hp: 60, dead: false, age: 0, mesh,
    kill() { const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); removeTarget(c); ctx.scene.remove(mesh); },
    onDeath(by) { detonate(ctx, def, c, by); } };
  addTarget(c);
  list.push(c);
  enforce(list, c, def);
  if (actor.isPlayer) toast('SPRENGPAKET GELEGT: TASTE ERNEUT = ZÜNDEN');
  play('switch', mesh.position);
  return true;
});

registerRecall('demopack', (ctx, actor, def) => {
  const c = list.find((x) => x.owner === actor);
  if (!c) return false;
  detonate(ctx, def, c, actor);
  return true;
});

addSystem({
  update(ctx, dt) {
    const def = GADGETS.demopack, pl = ctx.player;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i];
      c.age += dt;
      if (c.age > def.life || (c.owner && !c.owner.alive)) { c.kill(); continue; }
      c.mesh.visible = !pl || c.team === pl.team;
    }
  },
  clear() { for (let i = list.length - 1; i >= 0; i--) list[i].kill(); },
});
