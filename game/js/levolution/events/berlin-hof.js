// Berlin Hinterhof: one pole of a laundry line falls (the line and the washing come down with it), and the row of wheelie bins next to it
// catches fire. The fire jumps from bin to bin and burns for 20 s (flames, smoke, small damage; crates nearby may catch fire too).
import { coreOf, objsOfType, nearest, pick, v3, sound } from './common.js';
import { createBurn } from './burn.js';

const FIRE = 20;

export function create(ctx, H) {
  const S = coreOf(ctx);
  let t = 0, line = null, burn = null, lit = false;
  const timers = [];
  return {
    delay: 150,
    title: 'BRAND IM HINTERHOF!',
    start() {
      line = pick(objsOfType(ctx, 'clothesline'));
      const bins = nearest(objsOfType(ctx, 'binrow'), line.x, line.z);
      const [p0, , ln] = line.parts;                                     // poles, then the line (washing hangs on it)
      const dir = v3(line.c, 0, -line.s);
      sound(ctx, 'metal_hit', v3(line.x, 2, line.z), 1);
      S.destroyPart(p0, { dir: dir.clone().negate(), power: 3 });
      timers.push([0.5, () => S.destroyPart(ln, { dir, power: 1.5 })]);
      burn = createBurn(ctx, H);
      const n = bins.p.n || 3;
      for (let i = 0; i < n; i++) {
        const w = bins.toWorld((i - (n - 1) / 2) * 0.75, 0.2, 0);
        const delay = 1.2 + i * 3.5;
        burn.add({ x: w.x, y: w.y, z: w.z, delay, dur: FIRE + 1.2 - delay, r0: 0.8, r1: 2.0, dps: 6 });
      }
      timers.push([2.5, () => { S.fire.igniteArea(bins.toWorld(0, 0.8, 0), 3.5, null, 0.6); lit = true; }]);
      timers.push([9, () => S.fire.igniteArea(bins.toWorld(0, 0.8, 0), 4.5, null, 0.4)]);
    },
    update(dt) {
      t += dt;
      for (let i = timers.length - 1; i >= 0; i--) if (t >= timers[i][0]) { const f = timers[i][1]; timers.splice(i, 1); f(); }
      return burn.update(dt) && t > 4 && lit;
    },
  };
}
