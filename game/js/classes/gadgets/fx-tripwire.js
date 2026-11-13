// Gadget `tripwire` (Stolperdraht, engineer): wire of `length` m across the front of the engineer, armed after 1.5 s.
// An enemy crossing it sets off the charge (explosion via weapons.explode); the owner gets an alert. Enemies cannot see it. Max 2 each.
import * as THREE from 'three';
import { registerUse } from './registry.js';
import { addSystem, enforce, groundAhead, play, toast } from './fx-common.js';
import { wire } from './fx-models.js';
import { GADGETS } from './data.js';

const list = [];
const _p = new THREE.Vector3();

registerUse('tripwire', (ctx, actor, def) => {
  const g = groundAhead(ctx, actor, 1.8);
  if (!g) return false;
  const mesh = wire(def.length), rx = Math.cos(actor.yaw), rz = -Math.sin(actor.yaw), h = def.length / 2;
  mesh.position.set(g.x, g.y, g.z); mesh.rotation.y = actor.yaw;
  ctx.scene.add(mesh);
  const w = { owner: actor, team: actor.team, mesh, x: g.x, y: g.y, z: g.z, ax: g.x - rx * h, az: g.z - rz * h, bx: g.x + rx * h, bz: g.z + rz * h, age: 0,
    kill() { const i = list.indexOf(w); if (i >= 0) list.splice(i, 1); ctx.scene.remove(mesh); } };
  list.push(w);
  enforce(list, w, def);
  play('switch', mesh.position);
  return true;
});

/** Distance of point (px, pz) to the segment a-b on the ground plane. */
function segDist(w, px, pz) {
  const dx = w.bx - w.ax, dz = w.bz - w.az, t = Math.max(0, Math.min(1, ((px - w.ax) * dx + (pz - w.az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(w.ax + dx * t - px, w.az + dz * t - pz);
}

function trigger(ctx, def, w, victim) {
  w.kill();
  _p.set(w.x, w.y + 0.3, w.z);
  ctx.weapons.explode(_p, def.blastRadius, def.damage, w.owner, { structure: 150, crater: 0.35, impulse: 40, lift: 0.8, shake: 0.8, weapon: 'tripwire' });
  if (def.alertOwner && w.owner && w.owner.isPlayer) { toast('STOLPERDRAHT AUSGELÖST'); play('hitmarker'); }
}

addSystem({
  update(ctx, dt) {
    const def = GADGETS.tripwire, pl = ctx.player;
    for (let i = list.length - 1; i >= 0; i--) {
      const w = list[i];
      w.age += dt;
      if (w.age > def.life || (w.owner && !w.owner.alive)) { w.kill(); continue; }
      w.mesh.visible = !pl || w.team === pl.team;               // invisible for the enemy
      if (w.age < 1.5) continue;
      for (const e of ctx.match.actors) {
        if (!e.alive || e.team === w.team || Math.abs(e.position.y - w.y) > 1.6) continue;
        if (segDist(w, e.position.x, e.position.z) < 0.5) { trigger(ctx, def, w, e); break; }
      }
    }
  },
  clear() { for (let i = list.length - 1; i >= 0; i--) list[i].kill(); },
});
