// Gadget `drone` (Späher-Drohne, recon): flies for `duration` s towards the point the player looks at (kept within 60 m, min. 3 m above
// ground) and marks enemies within `markRange` m (line of sight) for `markTime` s through the existing spotting (e.spottedUntil: minimap +
// HUD diamonds, team mates turn towards the contact). Enemy bullets can shoot it down (hp).
import * as THREE from 'three';
import { registerUse } from './registry.js';
import { addSystem, addTarget, removeTarget, enforce, aimOf, play, toast } from './fx-common.js';
import { drone } from './fx-models.js';
import { GADGETS } from './data.js';

const list = [];
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

registerUse('drone', (ctx, actor, def) => {
  if (actor.vehicle) return false;
  const mesh = drone(), p = new THREE.Vector3(actor.position.x, actor.position.y + actor.height + 0.6, actor.position.z);
  mesh.position.copy(p); ctx.scene.add(mesh);
  const d = { owner: actor, team: actor.team, pos: p, r: 0.6, hp: def.hp, dead: false, age: 0, scan: 0, mesh, marked: 0, goal: p.clone().add(new THREE.Vector3(0, 6, 0)),
    kill() { const i = list.indexOf(d); if (i >= 0) list.splice(i, 1); removeTarget(d); ctx.scene.remove(mesh); },
    onDeath() { const fx = ctx.weapons && ctx.weapons.fx; if (fx) fx.puff(d.pos, new THREE.Vector3(0, 1, 0), 5, 0.7); play('metal_hit', d.pos); d.kill(); } };
  addTarget(d);
  list.push(d);
  enforce(list, d, def);
  if (actor.isPlayer) toast('DROHNE GESTARTET');
  play('switch', p);
  return true;
});

function steer(ctx, d, def, dt) {
  const o = d.owner;
  if (o.isPlayer) {                                             // fly to what the player aims at
    const { o: org, d: dir } = aimOf(ctx, o);
    const h = ctx.physics.raycast(org, dir, 60, { actors: false });
    _a.copy(org).addScaledVector(dir, h ? Math.max(1, h.distance - 1) : 60);
    d.goal.set(_a.x, _a.y + 4, _a.z);
  }
  const dx = d.goal.x - o.position.x, dz = d.goal.z - o.position.z, far = Math.hypot(dx, dz);
  if (far > 60) { d.goal.x = o.position.x + dx / far * 60; d.goal.z = o.position.z + dz / far * 60; }
  d.goal.y = Math.max(d.goal.y, ctx.physics.heightAt(d.goal.x, d.goal.z) + 3);
  _b.subVectors(d.goal, d.pos);
  const dist = _b.length();
  if (dist > 0.2) d.pos.addScaledVector(_b, Math.min(1, def.speed * dt / dist));
  d.pos.y = Math.max(d.pos.y, ctx.physics.heightAt(d.pos.x, d.pos.z) + 1.5);
}

function mark(ctx, d, def) {
  let n = 0;
  for (const e of ctx.match.actors) {
    if (!e.alive || e.team === d.team) continue;
    if (Math.hypot(e.position.x - d.pos.x, e.position.y - d.pos.y, e.position.z - d.pos.z) > def.markRange) continue;
    _c.set(e.position.x, e.position.y + e.height * 0.7, e.position.z);
    if (!ctx.physics.lineOfSight(d.pos, _c)) continue;
    const fresh = !(e.spottedUntil > ctx.time && e.spottedBy === d.team);
    e.spottedUntil = ctx.time + def.markTime; e.spottedBy = d.team;
    if (!fresh) continue;
    n++;
    const S = ctx.ai && ctx.ai.S;
    if (S && S.shareContact) S.shareContact(d.owner, e);
  }
  if (n && d.owner.isPlayer) { d.marked += n; toast(n === 1 ? 'DROHNE: 1 GEGNER MARKIERT' : `DROHNE: ${n} GEGNER MARKIERT`); play('hitmarker'); }
}

addSystem({
  update(ctx, dt) {
    const def = GADGETS.drone;
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      d.age += dt;
      if (d.age > def.duration || !d.owner.alive) { d.kill(); continue; }
      steer(ctx, d, def, dt);
      d.mesh.position.set(d.pos.x, d.pos.y + Math.sin(d.age * 7) * 0.04, d.pos.z);
      d.mesh.rotation.y += dt * 1.2;
      d.scan -= dt;
      if (d.scan <= 0) { d.scan = 0.4; mark(ctx, d, def); }
    }
  },
  clear() { for (let i = list.length - 1; i >= 0; i--) list[i].kill(); },
});
