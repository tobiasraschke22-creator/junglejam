// The dam breaks: from the breach centre outwards whole columns of blocks are released as welded concrete chunks
// (destruct core: S.releaseChunk -> cannon-es bodies, colliders vanish, navChanged follows by itself), with dust cloud,
// camera shake, deep sounds and the HUD message. The abutments on both sides stay standing.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** L: event state (index.js). Returns the number of columns that will fall. */
export function breakDam(L, opts = {}) {
  const { S, dam, cfg, fx } = L, o = dam.obj, half = cfg.breachW / 2;
  const bx = clamp(opts.at ?? L.hitX ?? cfg.breachX, -cfg.len / 2 + half, cfg.len / 2 - half);
  const down = new THREE.Vector3(o.s, 0, o.c);                         // local +z = downstream
  const spin = new THREE.Vector3(down.z, 0, -down.x);                  // tips the chunk downstream
  const centre = o.toWorld(bx, dam.topY - dam.baseY, cfg.base / 2 - cfg.crest / 2);
  L.breach = { x: centre.x, z: centre.z, localX: bx };

  fx.banner('DAMM BRICHT!');
  fx.health(0);
  fx.sound('levo_snap', centre, 1.2);
  fx.sound('levo_rumble', centre, 1.0);
  fx.sound('dam_roar', o.toWorld(bx, 2, cfg.base), 1.2);
  fx.shake(2.6, 4.5, centre, 420);
  fx.cloud(centre.x, centre.y - 4, centre.z, 90, { speed: 15, up: 5, size0: 3.5, size1: 22, life: 10, alpha: 0.5, drag: 0.8, spread: 10 });
  fx.cloud(centre.x, centre.y - 8, centre.z, 40, { speed: 5, up: 14, size0: 3, size1: 18, life: 9, alpha: 0.45, spread: 6 });

  const falling = dam.cols.filter((c) => Math.abs(c.x - bx) <= half);
  L.pending = falling.length;
  for (const col of falling) {
    const delay = (Math.abs(col.x - bx) / half) * cfg.openSecs + Math.random() * 0.15;
    S.after(delay, () => {
      const top = col.parts[col.parts.length - 1].pos;
      S.releaseChunk(col.parts, {
        power: 6, attacker: L.attacker,
        kick: () => ({
          vel: down.clone().multiplyScalar(3.2 + Math.random() * 2.6).setY(0.8 + Math.random() * 0.8),
          ang: spin.clone().multiplyScalar(0.35 + Math.random() * 0.5),
        }),
      });
      fx.cloud(top.x, top.y - 3, top.z, 14, { speed: 7, up: 3, size0: 2, size1: 11, life: 6, alpha: 0.4, spread: 3 });
      if (--L.pending <= 0) L.phase = 'flooding';
    });
  }
  return falling.length;
}
