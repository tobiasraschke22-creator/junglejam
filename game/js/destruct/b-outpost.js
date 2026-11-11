// Vorposten der Frontlinie (Prop-Typ 'outpost', angelegt von gameplay/frontline-spawn.js): Funkkiste (Kern, viele
// Lebenspunkte) mit Kisten, Sandsäcken und einem Mast. Fällt der Kern aus, entfernt das den vorderen Spawn des
// Stützpunkts (ctx.match.frontline.outpostDestroyed). Nur im Modus Frontlinie gebaut.
import { groundRange, tint } from './util.js';

const CRATE_FRAG = [0.6, 0.14, 0.09];

export function buildOutpost(S, p, rnd) {
  const fl = S.ctx.match.frontline;
  const g = groundRange(S.physics, p.x, p.z, 1.6, 1.4, p.rot);
  const obj = S.obj('outpost', p, g.min - 0.03);
  const crate = (x, z, s, hp, yaw) => {
    const part = S.part(obj, {
      pool: 'crate', at: [x, s / 2, z], size: [s, s, s], rot: [0, yaw, 0], hp, mat: 'wood',
      tint: tint(rnd, [1.2, 1.15, 1.0], 0.14), frag: 6, fragPool: 'wood', fragSize: CRATE_FRAG,
    });
    S.cell(obj, [part]);
    return part;
  };
  // Kern: schwere Funkkiste (metallisch, olivgrün)
  const core = S.part(obj, {
    pool: 'crate', at: [0, 0.5, 0], size: [1.3, 1.0, 0.9], rot: [0, 0.1, 0], hp: fl.rules.forward.outpost.hp, mat: 'metal',
    tint: { r: 0.55, g: 0.72, b: 0.5 }, frag: 6, fragPool: 'wood', fragSize: CRATE_FRAG,
  });
  S.cell(obj, [core]);
  crate(-1.1, 0.5, 0.9, 70, 0.3);
  crate(1.15, -0.4, 0.85, 70, -0.2);
  crate(0.1, 1.1, 0.8, 70, 0.6);
  // Antennenmast neben dem Kern
  const mast = S.part(obj, {
    pool: 'wood', at: [0.85, 1.9, 0.5], size: [0.1, 3.8, 0.1], hp: 120, mat: 'wood',
    tint: tint(rnd, [0.8, 0.8, 0.8], 0.1), frag: 4, fragPool: 'wood', fragSize: [0.1, 0.5, 0.1],
  });
  S.cell(obj, [mast]);
  obj.hooks.onPart = (part) => { if (part === core) fl.outpostDestroyed(p.postId); };
  fl.outpostBuilt(p.postId, obj);
}
