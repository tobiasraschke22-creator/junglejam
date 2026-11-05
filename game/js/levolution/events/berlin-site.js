// Berlin Baustelle: a tower crane loses its jib. After 3 s of groaning and shaking both chords of the arm give way; the arm, the hook and the
// diagonal braces fall as rigid debris over the building site (the destruct support links do the rest), crushing everything below.
import { coreOf, objsOfType, pick, v3, sound, hurtArea, groundAt } from './common.js';

export function create(ctx, H) {
  const S = coreOf(ctx);
  let t = 0, crane = null, stage = 0, jib = 30;
  const tipAt = (d) => crane.toWorld(d, 0, 0);
  return {
    delay: 150,
    title: 'KRAN STÜRZT AB!',
    start() {
      crane = pick(objsOfType(ctx, 'crane'));
      jib = crane.p.jib || 30;
      const at = tipAt(jib / 2);
      sound(ctx, 'levo_groan', at, 0.8); H.shake(0.5, 3, at, 120);
    },
    update(dt) {
      t += dt;
      if (stage === 0 && t >= 3) {
        stage = 1;
        const chords = crane.parts.filter((p) => p.alive && p.size.x > jib && p.size.y < 0.5);   // the two long chords (jib + counter jib)
        const dir = v3(crane.c, 0, -crane.s);
        for (const c of chords) S.destroyPart(c, { dir, power: 2.5 });
        const at = tipAt(jib * 0.6);
        sound(ctx, 'metal_hit', at, 1); sound(ctx, 'debris_impact_heavy', at, 0.8);
        H.fx.cloud(at.x, at.y, at.z, 4, { speed: 2, up: 0.5, size0: 1.2, size1: 5, life: 4, alpha: 0.2, rgb: [0.6, 0.58, 0.54] });
      }
      if (stage === 1 && t >= 4.4) {                                   // the arm hits the ground: crush along its length, structure damage at the tip
        stage = 2;
        for (let d = 3; d <= jib; d += 3.5) {
          const p = tipAt(d), gy = groundAt(ctx, p.x, p.z);
          hurtArea(ctx, p.x, p.z, 3, 100, 'debris', { y: gy, hy: 8 });
          H.fx.cloud(p.x, gy + 0.5, p.z, 2, { speed: 4, up: 1, size0: 1.5, size1: 6, life: 4, alpha: 0.3, spread: 2 });
        }
        const tip = tipAt(jib * 0.8);
        ctx.destruct.explode(v3(tip.x, groundAt(ctx, tip.x, tip.z) + 1, tip.z), 5, 300, null);
        sound(ctx, 'levo_crash', tip, 0.6);
        H.shake(1.2, 1.5, tip, 110);
      }
      return stage === 2 && t > 8;
    },
  };
}
