// Gadget `healcloud` (Heilnebel, medic): thrown, on landing a zone (radius, duration) that heals team mates `hps` hp/s (also the thrower).
import * as THREE from 'three';
import { registerUse } from './registry.js';
import { launch, addSystem, enforce, play } from './fx-common.js';

const zones = [];
const UP = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3();
let auraMat = null;

function startZone(ctx, def, p) {
  auraMat = auraMat || new THREE.MeshBasicMaterial({ color: 0x38e070, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const aura = new THREE.Mesh(new THREE.CircleGeometry(def.radius, 32).rotateX(-Math.PI / 2), auraMat);
  aura.position.set(p.pos.x, ctx.physics.heightAt(p.pos.x, p.pos.z) + 0.1, p.pos.z); aura.renderOrder = 2;
  ctx.scene.add(aura);
  const z = { owner: p.owner, team: p.team, x: p.pos.x, y: p.pos.y, z: p.pos.z, age: 0, tick: 0, r: def.radius, hps: def.hps, life: def.duration, aura,
    kill() { const i = zones.indexOf(z); if (i >= 0) zones.splice(i, 1); ctx.scene.remove(aura); aura.geometry.dispose(); } };
  zones.push(z);
  enforce(zones, z, { maxActiveTeam: def.maxActiveTeam });
  play('gas_hiss', _p.set(z.x, z.y, z.z), { volume: 0.5 });
}

registerUse('healcloud', (ctx, actor, def) => {
  launch(ctx, actor, def.throwSpeed, { color: 0x3fcf6a, onLand: (p) => startZone(ctx, def, p) });
  return true;
});

addSystem({
  update(ctx, dt) {
    const low = ctx.quality && ctx.quality.key === 'low', fx = ctx.weapons && ctx.weapons.fx;
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      z.age += dt;
      if (z.age > z.life) { z.kill(); continue; }
      z.aura.material === auraMat && (auraMat.opacity = 0.14 + 0.07 * Math.sin(z.age * 6));
      const k = z.hps * dt;
      for (const a of ctx.match.actors) {
        if (!a.alive || a.team !== z.team || a.health >= a.maxHealth) continue;
        if (Math.hypot(a.position.x - z.x, a.position.z - z.z) > z.r || Math.abs(a.position.y - z.y) > 2.8) continue;
        const add = Math.min(k, a.maxHealth - a.health);
        a.health += add;
        if (z.owner && z.owner !== a) z.owner.healed = (z.owner.healed || 0) + add;
      }
      z.tick -= dt;
      if (z.tick <= 0 && fx) { z.tick = low ? 0.5 : 0.25; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * z.r * 0.8; fx.puff(_p.set(z.x + Math.cos(a) * r, z.y + 0.3, z.z + Math.sin(a) * r), UP, 1, 2.5); }
    }
  },
  clear() { for (let i = zones.length - 1; i >= 0; i--) zones[i].kill(); },
});
