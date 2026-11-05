// Dschungel: the temple's ring of stone columns collapses one after the other once the temple took heavy damage (grenades, rockets,
// tank shells inside ~34 m) or 4.5 minutes into the round. Debris wrecks the props next to every column and crushes anyone under it.
import { TEMPLE } from '../../world/layout.js';
import { coreOf, hurtArea, sound, v3, groundAt } from './common.js';

const HP = 1500, REACH = 34, STEP = 0.3;

export function create(ctx, H) {
  const T = TEMPLE, S = coreOf(ctx);
  let hp = HP, warned = false, t = 0, cols = [], next = 0;
  const maxCols = ctx.quality?.key === 'low' ? 8 : 12;

  ctx.events.on('explosion', (e) => {
    if (H.phase !== 'armed' || !e.position) return;
    const d = Math.hypot(e.position.x - T.x, e.position.z - T.z);
    if (d > REACH) return;
    hp -= (e.structure ?? (e.radius || 4) * 40) * (1 - d / (REACH + 4));
    if (hp <= 0) H.trigger();
    else if (!warned && hp < HP * 0.5) {                       // half way: the old stones groan
      warned = true;
      const at = v3(T.x, groundAt(ctx, T.x, T.z) + 4, T.z);
      sound(ctx, 'levo_groan', at, 0.5); H.shake(0.5, 1.2, at);
      H.fx.cloud(T.x, at.y, T.z, 8, { speed: 5, up: 1, size0: 1.5, size1: 6, life: 4, alpha: 0.25, spread: 8 });
    }
  });

  return {
    delay: 270,
    title: 'TEMPEL STÜRZT EIN!',
    get hp() { return hp; },
    start() {
      const all = (ctx.world?.breakables || []).filter((b) => b.type === 'column' && Math.hypot(b.x - T.x, b.z - T.z) < 30);
      all.sort((a, b) => Math.hypot(a.x - T.x, a.z - T.z) - Math.hypot(b.x - T.x, b.z - T.z));
      cols = all.slice(0, maxCols).sort((a, b) => Math.atan2(a.z - T.z, a.x - T.x) - Math.atan2(b.z - T.z, b.x - T.x));
      const at = v3(T.x, groundAt(ctx, T.x, T.z) + 4, T.z);
      sound(ctx, 'levo_groan', at, 0.9); sound(ctx, 'levo_rumble', at, 0.7);
      H.shake(1.0, 3, at);
    },
    update(dt) {
      t += dt;
      while (next < cols.length && t >= 0.8 + next * STEP) {   // one column every 0.3 s, walking around the temple
        const c = cols[next++], gy = groundAt(ctx, c.x, c.z), p = v3(c.x, gy + 1.2, c.z);
        H.fx.cloud(c.x, gy + 0.8, c.z, 6, { speed: 3.5, up: 2, size0: 1.6, size1: 6.5, life: 5, alpha: 0.32, spread: 2 });
        ctx.destruct.explode(p, 2.8, 6000, null);              // the column itself
        ctx.destruct.explode(p, 6.5, 260, null);               // props and ruins next to it
        hurtArea(ctx, c.x, c.z, 3.4, 95, 'debris', { y: gy, hy: 6 });
        sound(ctx, 'stone_break', p, 1);
        if (next % 3 === 1) { sound(ctx, 'debris_impact_heavy', p); H.shake(0.5, 0.8, p, 90); }
      }
      if (t > 1.5 + cols.length * STEP) {
        S?.fx.dust(T.x, groundAt(ctx, T.x, T.z) + 3, T.z, 10, [0.62, 0.6, 0.54], 2.2, 6);
        return true;
      }
      return false;
    },
  };
}
