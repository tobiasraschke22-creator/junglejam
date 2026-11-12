// Frontlinie Nord, part 1: the south timber bridge breaks. 2.4 s of groaning (dust, the planks tremble), then both halves let go, hinge
// down at the bank ends into the river and leave the piers standing. The deck colliders vanish at the snap (people on the deck fall into
// the water and take some damage), the bots are told (navChanged). The fords stay untouched (wadable, no collider).
import * as THREE from 'three';
import { rnd, coreOf, sound, v3, navDirty } from './common.js';

const GROAN = 2.4, FALL = 2.0, SETTLE = 1.2;

export function createBridgeEvent(ctx, H) {
  const F = ctx.scene.getObjectByName('bridge-fall')?.userData.fall;
  if (!F) return null;
  const S = coreOf(ctx);
  const sink = 2.3;                                       // the far ends end up ~2.3 m below the bank: in the river bed
  const ang = { w: -Math.asin(Math.min(0.4, sink / F.half)) * (0.9 + rnd() * 0.25), e: Math.asin(Math.min(0.4, sink / F.half)) * (0.75 + rnd() * 0.3) };
  const roll = { w: (rnd() - 0.5) * 0.12, e: (rnd() - 0.5) * 0.12 }, yaw = { w: (rnd() - 0.5) * 0.05, e: (rnd() - 0.5) * 0.05 };
  let t = 0, snapped = false, splashed = false;
  const mid = v3(F.x0, F.top, F.z0);

  function snap() {
    snapped = true;
    let b = null;
    for (const c of F.cols) {                                     // deck, rails and steps leave the physics world
      const k = ctx.physics.bounds(c);
      b = b ? { minX: Math.min(b.minX, k.minX), minZ: Math.min(b.minZ, k.minZ), maxX: Math.max(b.maxX, k.maxX), maxZ: Math.max(b.maxZ, k.maxZ) } : k;
      ctx.physics.remove(c);
    }
    if (b) navDirty(ctx, b);
    for (const a of ctx.match?.actors || []) {                    // whoever stood on the deck falls (noScore); not those below the bank
      const q = a.position;
      if (!a.alive || q.y < F.top - 1 || q.x < F.x0 - F.half || q.x > F.x0 + F.half || q.z < F.z0 - 3.4 || q.z > F.z0 + 3.4) continue;
      ctx.match.applyDamage(a, 22, null, { weapon: 'debris', noScore: true });
    }
    sound(ctx, 'levo_crash', mid, 1); sound(ctx, 'wood_break', mid, 1);
    H.shake(1.0, 1.6, mid, 110);
    H.fx.cloud(F.x0, F.top, F.z0, 6, { speed: 3, up: 1, size0: 1.5, size1: 6, life: 4, alpha: 0.3, spread: 10 });
    const key = S?.poolKey('wood', { x: F.x0, z: F.z0 });          // loose planks tumble into the water
    for (let i = 0; S && i < 14; i++) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 0.5, rnd() * 6, rnd() * 0.5));
      S.debris.spawn(key, v3(F.x0 + (rnd() - 0.5) * 24, F.top + 0.3, F.z0 + (rnd() - 0.5) * 4), q, v3(2 + rnd() * 1.6, 0.12, 0.4),
        v3((rnd() - 0.5) * 3, 1 + rnd() * 2, (rnd() - 0.5) * 3), v3(rnd() * 4, rnd() * 4, rnd() * 4), { r: 0.95, g: 0.82, b: 0.68 }, { life: 8 });
    }
  }

  function pose(u) {
    for (const k of ['w', 'e']) {
      const g = F[k];
      g.rotation.z = ang[k] * u * u;                              // gravity: slow start, fast end
      g.rotation.x = roll[k] * u; g.rotation.y = yaw[k] * u;
    }
  }

  return {
    start() {
      sound(ctx, 'levo_groan', mid, 1); H.shake(0.35, GROAN, mid, 90);
    },
    update(dt) {
      t += dt;
      if (!snapped) {
        const a = Math.min(1, t / GROAN) * 0.004;                   // trembling before the snap
        F.w.rotation.z = Math.sin(t * 38) * a; F.e.rotation.z = Math.sin(t * 31 + 1) * a;
        if (rnd() < dt * 5) H.fx.cloud(F.x0 + (rnd() - 0.5) * 36, F.top, F.z0, 1, { speed: 1, up: 0.5, size0: 0.8, size1: 2.5, life: 2.5, alpha: 0.18, spread: 2 });
        if (t >= GROAN) snap();
        return false;
      }
      const u = Math.min(1, (t - GROAN) / FALL);
      pose(u);
      if (!splashed && u > 0.8) {                                   // the halves hit the water
        splashed = true;
        for (const k of [-1, 1]) {
          const x = F.x0 + k * 3, y = ctx.physics.heightAt(x, F.z0);
          S?.fx.water(x, y + 0.6, F.z0, 40, 8, null, 2.5);
          S?.fx.wave(x, y, F.z0, 8, 26);
        }
        sound(ctx, 'water_burst', mid, 1); H.shake(0.8, 1.0, mid, 100);
      }
      return t >= GROAN + FALL + SETTLE;
    },
  };
}
