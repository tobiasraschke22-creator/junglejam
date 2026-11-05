// Running people over with a vehicle (jeep, tank): called every frame for the player's vehicle and for bot-driven ones.
import * as THREE from 'three';

const RUN_DIMS = { x: 1.5, z: 2.5 };
const _v = new THREE.Vector3();

export function createRunOver(ctx) {
  const hitCd = new Map();        // actor id -> time of last run-over
  return function runOver(v, dt) {
    const speed = v.speed;
    if (speed < (v.runMin || 3.5) || !v.driver) return;
    const rd = v.runDims || RUN_DIMS;
    const b = v.body.position, c = Math.cos(v.yaw), s = Math.sin(v.yaw);
    for (const a of ctx.match.actors) {
      if (!a.alive || a === v.driver || a === v.passenger || (a.team === v.team && (v.isTank || !v.driver.isPlayer))) continue;   // bot crews never run over their own side
      const dx = a.position.x - b.x, dz = a.position.z - b.z;
      if (Math.abs(dx) > rd.z + 0.8 || Math.abs(dz) > rd.z + 0.8) continue;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) > rd.x || Math.abs(lz) > rd.z || Math.abs(a.position.y - (b.y - 0.7)) > 2.2) continue;
      if ((hitCd.get(a.id) || -9) > ctx.time - 0.5) continue;
      hitCd.set(a.id, ctx.time);
      _v.set(v.body.velocity.x, 0, v.body.velocity.z).normalize();
      const dmg = v.isTank ? 400 : Math.min(160, (speed - 2.5) * 10);
      const done = ctx.match.applyDamage(a, dmg, v.driver, { weapon: v.runWeapon || 'vehicle', dir: _v.clone() });
      if (done > 0) {
        a.velocity.x += _v.x * speed * 0.7; a.velocity.z += _v.z * speed * 0.7; a.velocity.y += 4; a.onGround = false;
        ctx.audio && ctx.audio.play('impact_flesh', a.position);
        v.body.velocity.x *= 0.93; v.body.velocity.z *= 0.93;
      }
    }
    void dt;
  };
}
