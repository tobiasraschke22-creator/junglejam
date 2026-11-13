// Gadget `beacon` (Funkbake, recon): a radio beacon for `duration` s (or until destroyed): the team respawns here with `SHARE`
// probability while no enemy is within `minSpawnDistance` m of it (= "Wiederbelebungs-Spawn"); fallen team mates lying within
// 5 m of it are revived automatically after 3 s (credit to the owner). One per team. Hook: core/match.js respawn -> beaconSpawn(team).
import * as THREE from 'three';
import { registerUse } from './registry.js';
import { addSystem, addTarget, removeTarget, enforce, groundAhead, play, toast } from './fx-common.js';
import { beacon } from './fx-models.js';
import { GADGETS } from './data.js';

const list = [];
const SHARE = 0.75, REVIVE_R = 5, REVIVE_T = 3;

registerUse('beacon', (ctx, actor, def) => {
  const g = groundAhead(ctx, actor, 1.2);
  if (!g) return false;
  const mesh = beacon();
  mesh.position.set(g.x, g.y, g.z); ctx.scene.add(mesh);
  const b = { owner: actor, team: actor.team, pos: new THREE.Vector3(g.x, g.y + 1, g.z), r: 0.9, hp: def.hp, dead: false, age: 0, wake: new Map(), mesh,
    kill() { const i = list.indexOf(b); if (i >= 0) list.splice(i, 1); removeTarget(b); ctx.scene.remove(mesh); },
    onDeath() { const fx = ctx.weapons && ctx.weapons.fx; if (fx) fx.smoke(b.pos, 1.2, 3); play('metal_hit', b.pos); if (b.owner && b.owner.isPlayer) toast('FUNKBAKE ZERSTÖRT'); b.kill(); } };
  addTarget(b);
  list.push(b);
  enforce(list, b, def);
  if (actor.isPlayer) toast('FUNKBAKE GESETZT: EIGENER SPAWN');
  play('switch', mesh.position);
  return true;
});

/** Spawn hook (core/match.js respawn): { x, z } next to the team's beacon, or null (use the normal spawn). */
const recent = [];
export function beaconSpawn(ctx, team) {
  const b = list.find((x) => x.team === team);
  if (!b || Math.random() > SHARE) return null;
  const def = GADGETS.beacon, ph = ctx.physics;
  if (ctx.match.actors.some((o) => o.alive && o.team !== team && Math.hypot(o.position.x - b.pos.x, o.position.z - b.pos.z) < def.minSpawnDistance)) return null;
  const now = ctx.time;
  while (recent.length && now - recent[0].t > 1) recent.shift();
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * 6.283, r = 1.8 + Math.random() * 2.2, x = b.pos.x + Math.cos(a) * r, z = b.pos.z + Math.sin(a) * r, y = ph.heightAt(x, z);
    if (y < -0.8 || ph.overlapSphere(x, y + 0.9, z, 0.7).length) continue;
    if (recent.some((p) => Math.hypot(p.x - x, p.z - z) < 1)) continue;
    recent.push({ x, z, t: now });
    return { x, z };
  }
  return null;
}

addSystem({
  update(ctx, dt) {
    const def = GADGETS.beacon, R = ctx.classes.revive;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      b.age += dt;
      if (b.age > def.duration) { b.kill(); continue; }
      if (!def.revive || !R) continue;
      for (const [a, d] of R.downed) {
        if (a.alive || a.team !== b.team || Math.hypot(d.x - b.pos.x, d.z - b.pos.z) > REVIVE_R) { b.wake.delete(a); continue; }
        const t = (b.wake.get(a) || 0) + dt;
        b.wake.set(a, t);
        if (t >= REVIVE_T) { b.wake.delete(a); R.revive(b.owner && b.owner.alive ? b.owner : null, a); }
      }
    }
  },
  clear() { for (let i = list.length - 1; i >= 0; i--) list[i].kill(); },
});
