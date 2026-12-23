// Gadget `motion` (Bewegungsmelder, recon): ground sensor for `duration` s; enemies moving faster than `minSpeed` within `radius` m
// show as red dots on the minimap of the team (drawn by ctx.classes.gadgets.drawMinimap). Enemy bullets / explosions can destroy it.
import * as THREE from 'three';
import { registerUse } from './registry.js';
import { addSystem, addTarget, removeTarget, enforce, groundAhead, play, toast } from './fx-common.js';
import { sensor } from './fx-models.js';
import { GADGETS } from './data.js';
import { TEAMS } from '../../config.js';

const list = [];
const BLIP = 1.3;                                               // s a dot stays after the last detection

registerUse('motion', (ctx, actor, def) => {
  const g = groundAhead(ctx, actor, 1.2);
  if (!g) return false;
  const mesh = sensor();
  mesh.position.set(g.x, g.y, g.z); ctx.scene.add(mesh);
  const s = { owner: actor, team: actor.team, pos: new THREE.Vector3(g.x, g.y + 0.2, g.z), r: 0.45, hp: def.hp, dead: false, age: 0, scan: 0, blips: [], alertT: 0, mesh,
    kill() { const i = list.indexOf(s); if (i >= 0) list.splice(i, 1); removeTarget(s); ctx.scene.remove(mesh); },
    onDeath() { const fx = ctx.weapons && ctx.weapons.fx; if (fx) fx.puff(s.pos, new THREE.Vector3(0, 1, 0), 4, 0.6); play('metal_hit', s.pos); s.kill(); } };
  addTarget(s);
  list.push(s);
  enforce(list, s, def);
  if (actor.isPlayer) toast('BEWEGUNGSMELDER AKTIV');
  play('switch', mesh.position);
  return true;
});

/** Called from classes/ui.js drawMinimap (world space, rotated): sensor circle + moving enemies of the viewer's team sensors. */
export function drawMotion(ctx, g, p, sc, rr) {
  if (!list.length) return;
  const t = ctx.time, def = GADGETS.motion;
  g.save();
  for (const s of list) {
    if (s.team !== p.team) continue;
    g.beginPath(); g.arc(s.pos.x, s.pos.z, def.radius, 0, 6.2832);
    g.fillStyle = 'rgba(80,220,120,0.07)'; g.fill(); g.lineWidth = 1.2 / sc; g.strokeStyle = 'rgba(80,220,120,0.6)'; g.stroke();
    g.beginPath(); g.arc(s.pos.x, s.pos.z, rr * 0.7, 0, 6.2832); g.fillStyle = '#4be07f'; g.fill();
    for (const b of s.blips) {
      if (t - b.t > BLIP) continue;
      g.beginPath(); g.arc(b.x, b.z, rr * 1.0, 0, 6.2832); g.fillStyle = TEAMS[p.team === 'A' ? 'B' : 'A'].css; g.fill(); g.lineWidth = 1 / sc; g.strokeStyle = '#fff'; g.stroke();
    }
  }
  g.restore();
}

addSystem({
  update(ctx, dt) {
    const def = GADGETS.motion;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      s.age += dt; s.alertT -= dt;
      if (s.age > def.duration) { s.kill(); continue; }
      s.mesh.visible = !ctx.player || s.team === ctx.player.team;
      s.scan -= dt;
      if (s.scan > 0) continue;
      s.scan = 0.3;
      s.blips.length = 0;
      for (const e of ctx.match.actors) {
        if (!e.alive || e.team === s.team) continue;
        if (Math.hypot(e.position.x - s.pos.x, e.position.z - s.pos.z) > def.radius || Math.abs(e.position.y - s.pos.y) > 6) continue;
        if (Math.hypot(e.velocity.x, e.velocity.z) < def.minSpeed) continue;
        s.blips.push({ x: e.position.x, z: e.position.z, t: ctx.time });
      }
      if (s.blips.length && s.alertT <= 0 && s.owner.isPlayer) { s.alertT = 4; toast('BEWEGUNGSMELDER: BEWEGUNG'); }
    }
  },
  clear() { for (let i = list.length - 1; i >= 0; i--) list[i].kill(); },
});
