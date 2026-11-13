// Gadget `smoke` (Nebelkerze, assault): thrown canister, on landing a smoke cloud (radius/duration from data.js) that blocks bot sight.
// Reuses the smoke look of the Frontlinie support (weapons fx.puff) and its sight-blocking test (same line-to-sphere formula as
// gameplay/frontline-support.js smokeBlocks); works in every mode, ai/perception.js asks ctx.classes.gadgets.smokeBlocks.
import * as THREE from 'three';
import { registerUse } from './registry.js';
import { launch, addSystem, enforce, play } from './fx-common.js';

const clouds = [];
const UP = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3();

function startCloud(ctx, def, p) {
  const c = { owner: p.owner, team: p.team, x: p.pos.x, y: p.pos.y, z: p.pos.z, age: 0, tick: 0, r: def.radius, life: def.duration, kill() { const i = clouds.indexOf(c); if (i >= 0) clouds.splice(i, 1); } };
  clouds.push(c);
  enforce(clouds, c, { maxActiveTeam: def.maxActiveTeam });
  play('gas_hiss', _p.set(c.x, c.y, c.z));
}

registerUse('smoke', (ctx, actor, def) => {
  launch(ctx, actor, def.throwSpeed, { color: 0xc9ccc8, onLand: (p) => startCloud(ctx, def, p) });
  return true;
});

/** True if a gadget smoke cloud lies on the line a-b (vision blocker for bots). */
export function smokeBlocks(a, b) {
  for (const e of clouds) {
    const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, l2 = abx * abx + aby * aby + abz * abz || 1;
    const t = Math.max(0, Math.min(1, ((e.x - a.x) * abx + (e.y + 2 - a.y) * aby + (e.z - a.z) * abz) / l2));
    const dx = a.x + abx * t - e.x, dy = a.y + aby * t - e.y - 2, dz = a.z + abz * t - e.z;
    if (dx * dx + dy * dy * 0.5 + dz * dz < e.r * e.r) return true;
  }
  return false;
}

addSystem({
  update(ctx, dt) {
    const low = ctx.quality && ctx.quality.key === 'low', fx = ctx.weapons && ctx.weapons.fx;
    for (let i = clouds.length - 1; i >= 0; i--) {
      const e = clouds[i];
      e.age += dt;
      if (e.age > e.life) { clouds.splice(i, 1); continue; }
      e.tick -= dt;
      if (e.tick > 0 || !fx) continue;
      e.tick = low ? 0.14 : 0.07;
      for (let k = 0; k < 2; k++) {
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * e.r * 0.7;
        fx.puff(_p.set(e.x + Math.cos(a) * r, e.y + 0.4 + Math.random() * 2.5, e.z + Math.sin(a) * r), UP, 2, 5.5);
      }
    }
  },
  clear() { clouds.length = 0; },
});
