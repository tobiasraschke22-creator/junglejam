// Havelheide event 1: the Foerderbruecke collapses into the open-cast pit (maps/havelheide/hv-conveyor.js, group `conveyor-fall`). 4 s of groaning
// (dust at the mid pylon, the truss shivers), the mid pylon buckles to one side, then both 290 m halves hinge down at their abutments into the pit
// (gravity easing, ~7 s), dust clouds roll along the pit, shake, crush damage (noScore) near the mid pylon and where the tips land.
import * as THREE from 'three';
import { rnd, sound, v3, hurtArea, navDirty } from './common.js';

const GROAN = 4.0, BUCKLE = 3.2, DROP = 7.0, SETTLE = 2.5;
const ease = (u) => u * u;

export function createConveyorEvent(ctx, H) {
  const F = ctx.scene.getObjectByName('conveyor-fall')?.userData.fall;
  if (!F) return null;
  const k = new THREE.Vector3(-F.az, 0, F.ax), mid = v3(F.mid[0], F.mid[1] + 20, F.mid[2]), half = F.len / 2;
  const groundMid = ctx.physics.heightAt(F.mid[0], F.mid[2]);
  const thMax = Math.asin(Math.min(0.5, (F.y - groundMid - 1) / half));
  const sd = rnd() < 0.5 ? 1 : -1;                                   // the pylon falls to this side (across the bridge axis)
  const pAxis = new THREE.Vector3(F.az, 0, -F.ax).multiplyScalar(sd);
  let t = 0, cut = false, hit = false;

  function cutPylon() {
    cut = true;
    for (const c of F.cols) { const b = ctx.physics.bounds(c); ctx.physics.remove(c); navDirty(ctx, b); }
    sound(ctx, 'metal_hit', mid, 1); sound(ctx, 'levo_crash', mid, 0.7);
    H.shake(0.9, 2.0, mid, 450);
  }

  function crash(tip) {
    const [x, , z] = tip, gy = ctx.physics.heightAt(x, z), p = v3(x, gy, z);
    hurtArea(ctx, x, z, 30, 160, 'debris', { y: gy, hy: 12 });
    ctx.destruct.explode(v3(x, gy + 1, z), 14, 500, null);
    H.fx.cloud(x, gy, z, 14, { speed: 6, up: 2, size0: 3, size1: 10, life: 6, alpha: 0.34, spread: 22 });
    H.shake(1.6, 2.4, p, 500);
    sound(ctx, 'levo_crash', p, 1); sound(ctx, 'debris_impact_heavy', p, 1);
  }

  return {
    start() { sound(ctx, 'levo_groan', mid, 1); H.shake(0.4, GROAN, mid, 450); },
    update(dt) {
      t += dt;
      if (t < GROAN) {
        const a = (t / GROAN) * 0.0015;
        F.w.quaternion.setFromAxisAngle(k, Math.sin(t * 22) * a); F.e.quaternion.setFromAxisAngle(k, Math.sin(t * 19 + 1) * a);
        if (rnd() < dt * 6) H.fx.cloud(F.mid[0] + (rnd() - 0.5) * 8, F.mid[1] + 2 + rnd() * 20, F.mid[2] + (rnd() - 0.5) * 8, 1, { speed: 1, up: 0.5, size0: 1, size1: 3, life: 3, alpha: 0.2, spread: 2 });
        return false;
      }
      if (!cut) cutPylon();
      const tb = Math.min(1, (t - GROAN) / BUCKLE);
      F.pylon.quaternion.setFromAxisAngle(pAxis, (Math.PI / 2.6) * ease(tb));
      const td = Math.min(1, Math.max(0, (t - GROAN - 0.5) / DROP));
      F.w.quaternion.setFromAxisAngle(k, -thMax * ease(td));
      F.e.quaternion.setFromAxisAngle(k, thMax * ease(td));
      if (td >= 0.92 && !hit) {
        hit = true;
        crash([F.mid[0] - F.ax * 30, 0, F.mid[2] - F.az * 30]); crash([F.mid[0] + F.ax * 30, 0, F.mid[2] + F.az * 30]);
      }
      return t >= GROAN + 0.5 + DROP + SETTLE;
    },
  };
}
