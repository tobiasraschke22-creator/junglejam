// Dschungel Sumpf: part of the long north-south boardwalk breaks. Four deck segments (9 m) next to the central platform give way one after
// the other, the planks fall into the water. The walkway colliders go (destruct breakables), bots re-plan through navChanged.
import { coreOf, v3, groundAt, sound, rnd } from './common.js';

const SEG = 2.25;

export function create(ctx, H) {
  const S = coreOf(ctx);
  let t = 0, i = 0, z0 = 0;
  const order = [];
  return {
    delay: 150,
    title: 'STEG BRICHT!',
    start() {
      const side = rnd() < 0.5 ? -1 : 1;
      z0 = side * (16 + rnd() * 6);                                      // centre of the break, 16..22 m from the platform
      for (let k = 0; k < 4; k++) order.push(z0 + (k - 1.5) * SEG);
      if (side < 0) order.reverse();                                     // the crack runs away from the platform
      const at = v3(0, groundAt(ctx, 0, z0) + 1, z0);
      sound(ctx, 'levo_groan', at, 0.45); sound(ctx, 'wood_break', at, 0.9);
      H.shake(0.35, 1.2, at, 70);
    },
    update(dt) {
      t += dt;
      while (i < order.length && t >= 2.2 + i * 0.5) {                   // 2.2 s of creaking, then segment by segment
        const z = order[i++], y = groundAt(ctx, 0, z) + 0.6;
        const p = v3(0, y, z);
        S.breakables.explode(p, 1.3, 9000, null);
        S.fx.water(0, y - 0.2, z, 14, 5, null, 1.4);
        S.fx.dust(0, y + 0.3, z, 4, [0.58, 0.46, 0.32], 0.8, 1.6);
        sound(ctx, 'wood_break', p); sound(ctx, 'water_burst', p, 0.8);
      }
      return i >= order.length && t > 4.5 + order.length * 0.5;
    },
  };
}
