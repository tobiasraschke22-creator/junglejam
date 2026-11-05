// Dschungel Wasserfall: a rock slide thunders down beside the gorge. It dams the creek above the fall (the waterfall runs dry within
// ~12 s, the creek shrinks to a trickle) and piles rocks across the east lane near the creek. Bots take the other lanes (navChanged).
import { gorgeX, FALLS_Z } from '../../maps/jungle-falls/layout.js';
import { rnd, groundAt, sound, v3, ease } from './common.js';
import { createBoulders } from './boulders.js';

const DRY = 12;                       // s until the fall is dry
const LANE_AT = { x: 55.3, z: -46 }, LANE_N = { x: 0.79, z: -0.61 };   // east lane (46,-58)->(60,-40): centre and its normal

function slide(ctx) {
  const rocks = [];
  const add = (x, z, r, fromX, delay) => rocks.push({ x, z, r, sx: x + fromX, sz: z + (rnd() - 0.5) * 6, sy: groundAt(ctx, x, z) + 13 + rnd() * 5, delay });
  const zc = FALLS_Z - 10.5;                                              // dam in the creek bed, upstream of the fall
  for (let k = -2; k <= 2; k++) add(gorgeX(zc) + k * 1.5, zc + (k & 1) * 0.8, 1.4 + rnd() * 0.3, 14, 0.2 + Math.abs(k) * 0.25);
  for (let k = -1; k <= 1; k++) add(gorgeX(zc - 3) + k * 1.7, zc - 2.6, 1.3, 14, 0.9 + Math.abs(k) * 0.2);
  for (let k = -3; k <= 3; k++) add(LANE_AT.x + LANE_N.x * k * 1.9, LANE_AT.z + LANE_N.z * k * 1.9, 1.3 + rnd() * 0.3, 16, 0.5 + Math.abs(k) * 0.3);
  return rocks;
}

export function create(ctx, H) {
  let t = 0, rocks = null, ws = [], landedAt = 0;
  return {
    delay: 150,
    title: 'WASSERFALL VERSIEGT!',
    start() {
      const at = v3(gorgeX(FALLS_Z - 10), groundAt(ctx, gorgeX(FALLS_Z - 10), FALLS_Z - 10) + 6, FALLS_Z - 10);
      sound(ctx, 'levo_groan', at, 0.8); sound(ctx, 'levo_rumble', at, 0.9);
      H.shake(0.8, 2.5, at, 150);
      H.fx.cloud(at.x + 12, at.y + 8, at.z, 14, { speed: 5, up: 2, size0: 2, size1: 9, life: 6, alpha: 0.3, spread: 8 });   // the slope lets go
      rocks = createBoulders(ctx, H, slide(ctx));
      const g = ctx.scene.getObjectByName('extras');
      ws = (g?.children || []).filter((m) => m.name.startsWith('falls-')).map((m) => ({ m, o: m.material.opacity, keep: m.name === 'falls-creek' ? 0.12 : 0 }));
    },
    update(dt) {
      t += dt;
      const landed = rocks.update(dt);
      if (landed && !landedAt) landedAt = t;
      if (landedAt) {                                       // the dam is in place: the water drains away
        const k = ease((t - landedAt) / DRY);
        for (const w of ws) {
          w.m.material.opacity = w.o * (1 - k) + w.o * w.keep * k;
          w.m.visible = w.m.material.opacity > 0.02;
        }
        return k >= 1;
      }
      return t > 25;                                              // safety: never hangs
    },
  };
}
