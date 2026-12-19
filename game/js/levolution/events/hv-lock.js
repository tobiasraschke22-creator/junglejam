// Havelheide event 2: the lock gate breaks (maps/havelheide/hv-lock.js, group `lock-gates`). 2.5 s of groaning at the gate, then the leaves swing
// open against the wall under the pressure of the river, water bursts through, the canal floods the meadow and the lowland (the flood module of the
// Gebirge dam: levolution/dam/flood.js, ribbon along the canal, ~40 s to the final level) and nobody drowns (dam/rescue.js: climb out to dry ground).
// The flood stays for the rest of the round, so this sub-event keeps running (the rescue must keep checking).
import { rnd, sound, v3, navDirty, coreOf } from './common.js';
import { createFlood } from '../dam/flood.js';
import { createRescue } from '../dam/rescue.js';
import { floodPath } from '../../maps/havelheide/hv-lock.js';

const GROAN = 2.5, OPEN = 2.2, ease = (u) => u * u * (3 - 2 * u);

export function createLockEvent(ctx, H) {
  const F = ctx.scene.getObjectByName('lock-gates')?.userData.fall;
  if (!F) return null;
  const cfg = { valley: { path: floodPath(), halfWidth: 44 }, flood: { delay: 1.2, secs: 40, top: 2.4, front: 0.5, deep: 1.35, rowStep: 4, crossStep: 2, navPeriod: 2, navStep: 0.12, rescueAfter: 15, rescueSpeed: 5 } };
  const flood = createFlood(ctx, cfg), rescue = createRescue(ctx, flood), S = coreOf(ctx);
  const at = v3(F.x, 0.5, F.z), aim = Math.atan2(F.tz, F.tx);          // aim = polar angle of the canal downstream
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const targets = F.leaves.map((l) => wrap(Math.atan2(l.tip[1] - l.hinge[1], l.tip[0] - l.hinge[0]) - aim));   // rotation.y that lays each leaf along its wall (angle -> angle - theta)
  let t = 0, stage = 0;

  function open() {
    stage = 1;
    for (const c of F.cols) { const b = ctx.physics.bounds(c); ctx.physics.remove(c); navDirty(ctx, b); }
    flood.start();
    sound(ctx, 'levo_crash', at, 1); sound(ctx, 'water_burst', at, 1); H.shake(1.0, 3.5, at, 260);
    S?.fx.water(F.x, 0, F.z, 60, 9, { x: F.tx, y: 0.4, z: F.tz }, 3);
    S?.fx.wave(F.x, 0, F.z, 14, 40);
  }

  return {
    start() { sound(ctx, 'levo_groan', at, 1); H.shake(0.35, GROAN, at, 200); },
    update(dt) {
      t += dt;
      if (stage === 0) {
        for (const l of F.leaves) l.pivot.rotation.y = Math.sin(t * 34 + l.hinge[0]) * 0.012 * (t / GROAN);
        if (rnd() < dt * 8) S?.fx.water(F.x + (rnd() - 0.5) * 12, -0.5, F.z, 6, 4, null, 1.5);
        if (t >= GROAN) open();
        return false;
      }
      const u = ease(Math.min(1, (t - GROAN) / OPEN));
      F.leaves.forEach((l, i) => { l.pivot.rotation.y = targets[i] * u; });
      flood.update(dt); rescue.update(dt);
      if (flood.level > 0.5 && !F.said) { F.said = true; sound(ctx, 'water_burst', at, 0.6); }
      return false;                                                     // the flood and the rescue stay for the rest of the round
    },
  };
}
