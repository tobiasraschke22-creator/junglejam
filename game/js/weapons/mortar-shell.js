// Mortar shells in flight (pool). Closed-form ballistic path so the shell lands exactly where mortar-solve.js aimed it; smoke trail like the
// rockets, whistle in the last second, swept ray per frame (trees / roofs / walls stop it), explosion through the shared `explode`.
import * as THREE from 'three';
import { WEAPONS } from '../config.js';
import { buildShell } from './models-mortar.js';
import { launchVelocity } from './mortar-solve.js';
import './mortar-audio.js';

const MAX = 8;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _dir = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, -1);

export function createShells(ctx, fx, materials, explode, play, onBoom) {
  const W = WEAPONS.mortar, cfg = W.mortar, G = cfg.gravity;
  const template = buildShell(materials);
  const pool = [];
  for (let i = 0; i < MAX; i++) {
    const mesh = template.clone();
    mesh.visible = false;
    ctx.scene.add(mesh);
    pool.push({ mesh, active: false, owner: null, t: 0, T: 0, p0: new THREE.Vector3(), v0: new THREE.Vector3(), pos: new THREE.Vector3(), vel: new THREE.Vector3(), whistled: false, target: new THREE.Vector3() });
  }
  let next = 0;

  /** Launch from `origin` with a solution of mortar-solve.js; `aim` = the point it is solved for. Returns the shell record. */
  function launch(owner, origin, sol, aim) {
    const s = pool[next]; next = (next + 1) % MAX;
    s.active = true; s.owner = owner; s.t = 0; s.T = sol.time; s.whistled = false;
    s.p0.copy(origin); s.pos.copy(origin); s.target.copy(aim);
    launchVelocity(sol, s.v0); s.vel.copy(s.v0);
    s.mesh.visible = true; s.mesh.position.copy(origin); s.mesh.scale.setScalar(1.8);   // larger than life so it reads in the chase view
    s.mesh.quaternion.setFromUnitVectors(_z, _dir.copy(s.v0).normalize());
    play('mortar_plop', owner && owner.isPlayer ? null : origin);
    ctx.events.emit('shot', { shooter: owner, weapon: 'mortar', origin: origin.clone(), dir: _dir.clone() });
    return s;
  }

  function detonate(s, point) {
    s.active = false; s.mesh.visible = false;
    onBoom(s, point);
    explode(point, W.blastRadius, W.damage, s.owner, { structure: W.structureDamage, crater: W.crater, impulse: 170, lift: 1.8, shake: 1.6, weapon: 'mortar' });
  }

  function update(dt) {
    for (const s of pool) {
      if (!s.active) continue;
      const t0 = s.t;
      s.t = Math.min(s.T, s.t + dt);
      _a.copy(s.pos);
      s.pos.set(s.p0.x + s.v0.x * s.t, s.p0.y + s.v0.y * s.t - 0.5 * G * s.t * s.t, s.p0.z + s.v0.z * s.t);
      s.vel.set(s.v0.x, s.v0.y - G * s.t, s.v0.z);
      if (!s.whistled && s.T - s.t < 1.2) { s.whistled = true; play('mortar_whistle', s.pos); }
      const len = _a.distanceTo(s.pos);
      if (len > 1e-4) {
        _dir.subVectors(s.pos, _a).divideScalar(len);
        fx.rocketTrail(_a, s.pos);
        if (t0 > 0.2) {                                   // not in the first frames (muzzle may sit on a slope)
          const hit = ctx.physics.raycast(_a, _dir, len + 0.1, { ignore: s.owner });
          if (hit) { detonate(s, _b.copy(hit.point).addScaledVector(hit.normal, 0.25)); continue; }
        }
      }
      if (s.t >= s.T) { detonate(s, _b.set(s.target.x, ctx.physics.heightAt(s.target.x, s.target.z) + 0.25, s.target.z)); continue; }
      s.mesh.position.copy(s.pos);
      s.mesh.quaternion.setFromUnitVectors(_z, _dir.copy(s.vel).normalize());
    }
  }

  return { launch, update, pool, clear() { for (const s of pool) { s.active = false; s.mesh.visible = false; } } };
}
