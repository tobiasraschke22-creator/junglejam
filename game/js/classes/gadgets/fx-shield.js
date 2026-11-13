// Gadget `shield` (Schutzfeld, medic): a pane `width` x `height` m for `duration` s, placed ahead of the medic.
// It is a collider (data.shield): bullets that come from the FRONT stop and wear down `hp`; bullets from behind (own side) pass
// (ballistics.js asks data.passFrom), explosions are not blocked (data.seeThrough, physics-ray.js lineOfSight ignores the pane).
import * as THREE from 'three';
import { registerUse } from './registry.js';
import { addSystem, enforce, play, groundAhead } from './fx-common.js';
import { pane } from './fx-models.js';

const shields = [];

registerUse('shield', (ctx, actor, def) => {
  const g = groundAhead(ctx, actor, 2.2);
  if (!g) return false;
  const P = ctx.physics, hw = def.width / 2, th = 0.07;
  const nx = g.fx, nz = g.fz, rx = Math.cos(actor.yaw), rz = -Math.sin(actor.yaw);        // front normal, pane direction (box local x)
  const base = Math.max(g.y, P.heightAt(g.x + rx * hw, g.z + rz * hw), P.heightAt(g.x - rx * hw, g.z - rz * hw)) - 0.1;
  const cy = base + def.height / 2;
  const s = { owner: actor, team: actor.team, age: 0, hp: def.hp, mesh: pane(def.width, def.height), col: null,
    kill() { const i = shields.indexOf(s); if (i >= 0) shields.splice(i, 1); P.remove(s.col); ctx.scene.remove(s.mesh); s.mesh.geometry.dispose(); } };
  s.col = P.addBox(g.x, cy, g.z, hw, def.height / 2, th, actor.yaw, {
    material: 'metal', seeThrough: true, shield: true, team: actor.team,
    passFrom: (o) => (o.x - g.x) * nx + (o.z - g.z) * nz < 0,
    onBullet: (dmg) => { s.hp -= dmg; if (s.hp <= 0) { play('metal_hit'); s.kill(); } },
  });
  s.mesh.position.set(g.x, cy, g.z); s.mesh.rotation.y = actor.yaw;
  ctx.scene.add(s.mesh);
  shields.push(s);
  enforce(shields, s, def);
  play('switch', s.mesh.position);
  return true;
});

addSystem({
  update(ctx, dt) {
    for (let i = shields.length - 1; i >= 0; i--) {
      const s = shields[i];
      s.age += dt;
      const left = 10 - s.age;                                  // fades out over its last second
      if (left <= 0) { s.kill(); continue; }
      s.mesh.scale.y = left < 1 ? Math.max(0.05, left) : 1;
    }
  },
  clear() { for (let i = shields.length - 1; i >= 0; i--) shields[i].kill(); },
});
