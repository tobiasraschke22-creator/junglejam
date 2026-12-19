// Havelheide event 3: one wind turbine buckles (maps/havelheide/hv-wind.js, group `windrad-fall`). 3 s of groaning (the tower trembles, dust at
// the break height), then the upper half tips over into a random direction like a felled tree (gravity easing), slides down onto the ground
// and crashes: dust, shake, crush damage (noScore) and nearby parts of the destructible world break. A box collider stays where it lies.
import * as THREE from 'three';
import { rnd, sound, v3, hurtArea, navDirty, coreOf } from './common.js';

const GROAN = 3.0, FALL = 2.8, SETTLE = 1.6;

export function createWindEvent(ctx, H) {
  const F = ctx.scene.getObjectByName('windrad-fall')?.userData.fall;
  if (!F) return null;
  const a = rnd() * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), axis = new THREE.Vector3(dz, 0, -dx);
  const L = F.H - F.hingeH, ex = F.x + dx * L * 0.5, ez = F.z + dz * L * 0.5, gy = ctx.physics.heightAt(ex, ez) + 1.4;
  const at = v3(F.x, F.hingeY, F.z);
  let t = 0, cut = false, hit = false;

  function cutTower() {
    cut = true;
    const b = ctx.physics.bounds(F.col);
    ctx.physics.remove(F.col);
    ctx.physics.addCylinder(F.x, F.z, F.y0 - 2, F.hingeY, 2.2, { static: true, material: 'stone', levo: true });   // the stump
    navDirty(ctx, b);
    sound(ctx, 'metal_hit', at, 1); sound(ctx, 'levo_crash', at, 0.6);
    H.shake(0.8, 1.6, at, 220);
  }

  function crash() {
    hit = true;
    const p = v3(ex, gy, ez);
    hurtArea(ctx, ex, ez, 17, 150, 'debris', { y: gy, hy: 6 });
    ctx.destruct.explode(v3(ex, gy + 1, ez), 12, 500, null);
    H.fx.cloud(ex, gy, ez, 10, { speed: 5, up: 1.5, size0: 2, size1: 7, life: 5, alpha: 0.3, spread: L * 0.45 });
    H.shake(1.4, 2.0, p, 260);
    sound(ctx, 'levo_crash', p, 1); sound(ctx, 'debris_impact_heavy', p, 1);
    const q = coreOf(ctx), c = ctx.physics.addBox(ex, gy + 0.3, ez, L / 2, 1.1, 1.1, Math.atan2(-dz, dx), { static: true, material: 'stone', levo: true });   // the wreck lies there
    if (q && c) navDirty(ctx, ctx.physics.bounds(c));
  }

  return {
    start() { sound(ctx, 'levo_groan', at, 1); H.shake(0.35, GROAN, at, 200); },
    update(dt) {
      t += dt;
      const up = F.upper;
      if (t < GROAN) {
        up.rotation.set(0, 0, 0);
        up.quaternion.setFromAxisAngle(axis, Math.sin(t * 30) * 0.004 * (t / GROAN));
        if (rnd() < dt * 6) H.fx.cloud(F.x + (rnd() - 0.5) * 3, F.hingeY, F.z + (rnd() - 0.5) * 3, 1, { speed: 1, up: 0.4, size0: 0.8, size1: 2.5, life: 2.5, alpha: 0.2, spread: 1.5 });
        return false;
      }
      if (!cut) cutTower();
      const u = Math.min(1, (t - GROAN) / FALL), ang = (Math.PI / 2 + 0.06) * u * u;
      up.quaternion.setFromAxisAngle(axis, ang);
      const k = Math.max(0, (u - 0.45) / 0.55);
      up.position.y = F.hingeY - (F.hingeY - gy) * k * k * (3 - 2 * k);
      F.spin = Math.max(0, F.spin * (1 - dt * 0.6));
      if (u >= 1 && !hit) crash();
      return t >= GROAN + FALL + SETTLE;
    },
  };
}
