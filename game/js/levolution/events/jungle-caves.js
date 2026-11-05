// Dschungel Höhlen: the roof above the western second cave mouth (x -47..-50, z 15..21) comes down and walls the mouth with rocks
// (static colliders, bots re-plan). The first mouth and both eastern mouths stay open.
import { ROOF_Y, G0 } from '../../maps/jungle-caves/layout.js';
import { rnd, sound, v3 } from './common.js';
import { createBoulders } from './boulders.js';

const MOUTH = [[-47, 15.9], [-47, 18], [-47, 20.1], [-50, 16.9], [-50, 19.1]];

export function create(ctx, H) {
  let t = 0, rocks = null;
  return {
    delay: 160,
    title: 'HÖHLENDECKE STÜRZT EIN!',
    start() {
      const at = v3(-48.5, G0 + 2, 18);
      sound(ctx, 'levo_groan', at, 0.7); sound(ctx, 'levo_rumble', at, 0.7);
      H.shake(0.9, 2.5, at, 120);
      H.fx.cloud(-48.5, ROOF_Y - 0.5, 18, 22, { speed: 3.5, up: 0.4, size0: 1.2, size1: 6, life: 7, alpha: 0.35, spread: 8, rise: -0.1 });
      rocks = createBoulders(ctx, H, MOUTH.map(([x, z], k) => ({
        x, z, r: 1.3 + rnd() * 0.2, sx: x + (rnd() - 0.5) * 3, sz: z + (rnd() - 0.5) * 2, sy: ROOF_Y - 0.2, delay: 1.2 + k * 0.28,
      })));
    },
    update(dt) {
      t += dt;
      return rocks.update(dt) || t > 12;
    },
  };
}
