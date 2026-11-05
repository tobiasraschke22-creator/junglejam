// Dschungel Dorf: a fire breaks out in one hut near the village square and jumps to the neighbouring huts, one about every 6 s for 30 s.
// The burning itself is the destruct fire system (thatch/bamboo/wood burn, hurt anyone inside and collapse); this module lights the
// huts in order and adds the smoke columns.
import { coreOf, objsOfType, rnd, v3, sound, pick } from './common.js';

const SPREAD = 6, SPAN = 30, MAX_HUTS = 6;

export function create(ctx, H) {
  const S = coreOf(ctx);
  let t = 0, nextAt = 0, smokeT = 0;
  const burning = [];
  let huts = [];

  function light(o) {
    burning.push(o);
    S.fire.igniteArea(v3(o.x, o.y + 1.3, o.z), 3.6, null, 1);
    S.fx.flame(o.x, o.y + 1.5, o.z, 8);
    sound(ctx, 'fire_crackle', v3(o.x, o.y + 1, o.z), 1);
  }

  return {
    delay: 180,
    title: 'DORFBRAND!',
    start() {
      huts = objsOfType(ctx, 'hut').filter((o) => Math.hypot(o.x, o.z) < 48);
      if (!huts.length) return;
      const centre = huts.filter((o) => Math.hypot(o.x, o.z) < 24);
      light(pick(centre.length ? centre : huts));
      nextAt = SPREAD;
      H.shake(0.3, 1, v3(burning[0].x, 0, burning[0].z), 80);
    },
    update(dt) {
      t += dt;
      if (!burning.length) return true;
      if (t >= nextAt && t <= SPAN && burning.length < MAX_HUTS) {      // spread: the unburnt hut closest to the flames
        nextAt += SPREAD;
        let best = null, bd = Infinity;
        for (const o of huts) {
          if (burning.includes(o)) continue;
          const d = Math.min(...burning.map((b) => Math.hypot(b.x - o.x, b.z - o.z)));
          if (d < bd) { bd = d; best = o; }
        }
        if (best && bd < 36) light(best);
      }
      if ((smokeT -= dt) <= 0 && t < SPAN + 12) {                        // dark smoke columns (big soft puffs)
        smokeT = 0.7;
        for (const o of burning) H.fx.cloud(o.x + (rnd() - 0.5) * 2, o.y + 3, o.z + (rnd() - 0.5) * 2, 1, { speed: 0.4, up: 2.6, size0: 1.4, size1: 7, life: 7, alpha: 0.28, rgb: [0.18, 0.17, 0.16], rise: 0.7, spread: 1.5 });
      }
      return t > SPAN + 14;
    },
  };
}
