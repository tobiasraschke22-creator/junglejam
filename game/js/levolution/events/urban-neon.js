// Neonviertel: power cut. The sparks start, every neon sign flickers, then the whole quarter goes dark for 30 s (only emergency lights
// stay on: station, train windows, stair edges, red roof lights); a big roof billboard comes down onto the street (noScore damage).
// Afterwards the power comes back with a stutter. Once per round, German banner.
import { coreOf, objsOfType, pick, v3, sound, hurtArea } from './common.js';

const FLICKER = 3, DARK = 30, BACK = 2.4;

export function create(ctx, H) {
  const S = coreOf(ctx);
  let t = 0, billboard = null, dropped = false;
  const ne = () => S.neon;
  const power = (k) => ne()?.setPower?.(k);
  return {
    delay: 130,
    title: 'STROMAUSFALL IM NEONVIERTEL!',
    start() {
      const bills = objsOfType(ctx, 'nbill');
      billboard = bills.length ? pick(bills) : null;
      sound(ctx, 'metal_hit', v3(0, 6, 0), 0.8);
      H.shake(0.15, 0.6);
    },
    update(dt) {
      t += dt;
      const n = ne();
      if (!n?.setPower) return true;
      if (t < FLICKER) { power(Math.random() < 0.5 ? 0.15 : 0.9); return false; }
      if (t < FLICKER + DARK) {
        power(0.05);
        if (!dropped && billboard && t > FLICKER + 1.5) {
          dropped = true;
          const plate = billboard.parts.filter((p) => p.alive && p.size.x > 3).sort((a, b) => b.size.x - a.size.x)[0];
          if (plate) {
            const dir = v3(billboard.s, 0, billboard.c);
            S.destroyPart(plate, { dir, power: 3 });
            hurtArea(ctx, billboard.x + dir.x * 2, billboard.z + dir.z * 2, 4, 45, 'debris');
            sound(ctx, 'metal_hit', v3(billboard.x, 3, billboard.z), 1);
            H.shake(0.3, 0.8, { x: billboard.x, y: 3, z: billboard.z });
          }
        }
        return false;
      }
      if (t < FLICKER + DARK + BACK) { power(Math.random() < 0.55 ? 1 : 0.1); return false; }
      power(1);
      return true;
    },
    finish() { power(1); },
  };
}
