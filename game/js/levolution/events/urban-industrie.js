// Industriestadt event: the east factory chimney topples onto the hall. After 3 s of groaning and dust the base staves on the hall side
// give way (destruct/b-industrial-chimney.js: the whole stack falls as one rigid body and bursts into bricks); where it lands the
// crush damage (noScore) hits everybody nearby and the east hall wall + roof edge are torn open. Never hangs: timeout ends it.
import { coreOf, objsOfType, sound, v3, hurtArea } from './common.js';
import { impact } from './fl-crash.js';

const HALL = { x: -28, z: 56 }, WALL = { x: -8, z: 56 }, TIMEOUT = 20, FALLBACK = 9.5;

export function create(ctx, H) {
  let obj = null, t = 0, stage = 0, hit = false, doneAt = 0, dir = null;
  const wallBlast = () => {
    const y = ctx.physics.heightAt(WALL.x, WALL.z) + 3.5;
    for (const dz of [-4.5, 0, 4.5]) ctx.destruct.explode(v3(WALL.x + 0.5, y, WALL.z + dz), 8, 1600, null);   // three blasts along the wall: a wide breach
    ctx.destruct.explode(v3(WALL.x - 5, y + 4, WALL.z), 8, 900, null);
    hurtArea(ctx, WALL.x - 3, WALL.z, 7, 90, 'debris', { y: y - 3.5, hy: 6 });
    H.fx.cloud(WALL.x - 2, y, WALL.z, 10, { speed: 4, up: 2, size0: 2, size1: 8, life: 5, alpha: 0.3, spread: 6 });
  };
  const land = (p) => {
    if (hit) return;
    hit = true; doneAt = t;
    impact(ctx, H, { x: p.x, y: ctx.physics.heightAt(p.x, p.z), z: p.z }, { radius: 7, dmg: 130, blast: 9, power: 900 });
    wallBlast();
  };
  return {
    delay: 140,
    title: 'SCHORNSTEIN STÜRZT EIN!',
    start() {
      const list = objsOfType(ctx, 'chimney').filter((o) => o.parts.some((p) => p.alive));
      obj = list.reduce((b, o) => (!b || Math.hypot(o.x - WALL.x, o.z - WALL.z) < Math.hypot(b.x - WALL.x, b.z - WALL.z) ? o : b), null);
      if (!obj) throw new Error('no chimney on this map');
      const dx = HALL.x - obj.x, dz = HALL.z - obj.z, l = Math.hypot(dx, dz) || 1;
      dir = { dx: dx / l, dz: dz / l };
      obj.hooks.onCrash = (p) => land(p);
      sound(ctx, 'levo_groan', v3(obj.x, obj.y + 10, obj.z), 1); H.shake(0.5, 3, { x: obj.x, y: obj.y, z: obj.z }, 110);
    },
    update(dt) {
      t += dt;
      if (stage === 0) {
        if (Math.random() < dt * 8) H.fx.cloud(obj.x + (Math.random() - 0.5) * 4, obj.y + 1, obj.z + (Math.random() - 0.5) * 4, 1, { speed: 1, up: 0.6, size0: 0.8, size1: 2.6, life: 2.5, alpha: 0.2, spread: 1.5 });
        if (t >= 3) {
          stage = 1;
          coreOf(ctx) && obj.fall(dir.dx, dir.dz);
          sound(ctx, 'stone_break', v3(obj.x, obj.y + 2, obj.z), 1); H.shake(0.8, 1.6, { x: obj.x, y: obj.y, z: obj.z }, 110);
        }
        return false;
      }
      if (!hit && t > 3 + FALLBACK) land({ x: obj.x + dir.dx * 24, z: obj.z + dir.dz * 24 });
      return (hit && t > doneAt + 2) || t > TIMEOUT;
    },
  };
}
