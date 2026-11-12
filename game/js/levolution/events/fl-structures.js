// Frontlinie Nord events 2 + 3: a grain silo on the farmland (destruct/b-silo.js) and the water tower in the town (destruct/b-wtower.js)
// collapse. Both are rigid-body topplings of the destruct core; here the base is knocked out on the side of the nearest building, the
// impact hook (obj.hooks.onCrash) delivers the crush damage and wrecks the neighbouring house or barn. Never hangs: a timeout ends each.
import { coreOf, objsOfType, pick, sound, v3 } from './common.js';
import { fallDirection, impact } from './fl-crash.js';

const TIMEOUT = 16, FALLBACK = 5.5;

/** kind: 'silo' | 'watertower'. Returns null when the map has no such structure. */
export function createStructureEvent(ctx, H, kind) {
  const list = objsOfType(ctx, kind).filter((o) => o.parts.some((p) => p.alive));
  if (!list.length) return null;
  const S = coreOf(ctx), silo = kind === 'silo';
  let obj = null, t = 0, stage = 0, doneAt = 0, hit = false, dir = null, at = null;

  function knockOut() {
    if (silo) { obj.fall(dir.dx, dir.dz); return; }
    const legs = obj.parts.filter((p) => p.kind === 'leg' && p.alive).sort((a, b) => (b.local.x * dir.dx + b.local.z * dir.dz) - (a.local.x * dir.dx + a.local.z * dir.dz));
    for (const l of legs.slice(0, 2)) S.destroyPart(l, { dir: { x: dir.dx, y: 0, z: dir.dz }, power: 2.5 });   // the two legs on the house side
  }

  /** The impact: from the rigid body's crash hook, or after FALLBACK s at the predicted spot (far from the camera the debris body fades
   *  early and never reports a crash) - the damage must not depend on whether anyone watches. */
  function hitGround(p) {
    if (hit) return;
    hit = true; doneAt = t;
    const x = p.x + dir.dx * 4, z = p.z + dir.dz * 4;               // the top of the structure reaches further than its centre: shift towards the house
    impact(ctx, H, { x, y: ctx.physics.heightAt(x, z), z }, silo ? { radius: 7, dmg: 140, blast: 10, power: 1200 } : { radius: 6.5, dmg: 120, blast: 9.5, power: 1000 });
  }

  return {
    start() {
      obj = pick(list);
      dir = fallDirection(ctx, obj);
      at = v3(obj.x, obj.y + (silo ? 6 : 4), obj.z);
      obj.hooks.onCrash = (p) => hitGround(p);
      sound(ctx, 'levo_groan', at, 1); H.shake(0.4, 2.2, at, 100);
    },
    update(dt) {
      t += dt;
      if (stage === 0) {
        if (Math.random() < dt * 6) H.fx.cloud(obj.x + (Math.random() - 0.5) * 5, obj.y + 0.5, obj.z + (Math.random() - 0.5) * 5, 1, { speed: 1, up: 0.5, size0: 0.8, size1: 2.5, life: 2.5, alpha: 0.2, spread: 1.5 });
        if (t >= 2.2) { stage = 1; knockOut(); sound(ctx, silo ? 'stone_break' : 'wood_break', at, 1); H.shake(0.7, 1.4, at, 100); }
        return false;
      }
      if (!hit && t > 2.2 + FALLBACK) {
        const d = silo ? 8 : 6, x = obj.x + dir.dx * d, z = obj.z + dir.dz * d;
        hitGround({ x, y: ctx.physics.heightAt(x, z), z });
      }
      return (hit && t > doneAt + 2) || t > TIMEOUT;
    },
  };
}
