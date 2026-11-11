// Barn ('barn', Frontlinie Nord farmland): tall timber walls with a wide front gate and a small back door, high gable vents, a hayloft
// over the east half reached by a straight stair along the back wall, hay bales, gable roof. Gate and stair axis are snapped to the AI
// nav grid. p: { x, z, rot (multiple of 90 deg), w (>= 13), d (>= 8) }.
import { groundRange, tint } from './util.js';
import { K, makeCtx, makeRun } from './b-town-kit.js';
import { buildSlab, linkSlabs, rail, buildStairs, entrySteps } from './b-town-floor.js';
import { buildRoof } from './b-town-roof.js';

const WOODS = [[1.25, 0.55, 0.42], [0.95, 0.8, 0.62], [0.8, 0.72, 0.64], [1.1, 0.7, 0.5]];

export function buildBarn(S, p, rnd) {
  const w = p.w, d = p.d, { TH, SW } = K, WH = 4.8;                     // wall height 4.8 m: the roof boxes start there, a standing body needs 1.9 m under them above the loft (2.8 m)
  const g = groundRange(S.physics, p.x, p.z, w / 2 + 1, d / 2 + 1, p.rot);
  const obj = S.obj('barn', p, g.min - 0.05);
  const cfg = { pool: 'wood', mat: 'wood', hp: 130, wall: WOODS[Math.floor(rnd() * WOODS.length)], roof: [0.7, 0.62, 0.55], slab: [0.75, 0.62, 0.45] };
  const B = makeCtx(S, obj, rnd, cfg, 2);
  B.F0 = Math.min(1.6, g.max - g.min + 0.6);   // foundation top >= 0.55 m above the highest ground: a real nav surface everywhere (no terrain node inside)
  const run = makeRun(B), { snap } = B;
  const xa = snap.x(-w / 2 + TH + 1.0) + 1, xend = xa + (Math.round(K.H / K.RISE) - 1) * K.RUN;
  let zs = snap.z(-d / 2 + TH + SW / 2 + 0.05);
  while (zs - SW / 2 < -d / 2 + TH + 0.02) zs += 2;
  const xg = snap.x(-w / 2 + 3.0 + TH);                                  // gate: west part, left of the loft
  const zA = -d / 2 + TH, zF = d / 2 - TH;
  obj.info = { w, d, xa, zs, xend, xg, F0: B.F0 };

  const fnd = S.part(obj, { pool: 'concrete', at: [0, (B.F0 - 0.3) / 2, 0], size: [w - 0.02, B.F0 + 0.3, d - 0.02], hp: 1e9, mat: 'concrete', tint: tint(rnd, [0.6, 0.58, 0.55], 0.05), frag: 0, kind: 'foundation' });
  S.cell(obj, [fnd], { fixed: { at: [0, (B.F0 - 0.3) / 2, 0], half: [w / 2, (B.F0 + 0.3) / 2, d / 2] } });
  const loft = { x0: xend, x1: w / 2, z0: -d / 2, z1: d / 2 };           // slab right behind the stair top, no hole needed
  buildSlab(B, 1, loft, null);

  const wt = { h: WH };
  run(0, { ...wt, id: 'F', axis: 'x', fixed: d / 2 - TH / 2, from: -w / 2, to: w / 2, th: TH, facade: true, nrm: [0, 1], ops: [{ c: xg, ow: 3.4, kind: 'gate', top: 3.1 }, { c: (xend + w / 2) / 2 + 1, ow: 0.8, kind: 'win', sill: 2.2, top: 3.1 }] });
  run(0, { ...wt, id: 'B', axis: 'x', fixed: -d / 2 + TH / 2, from: -w / 2, to: w / 2, th: TH, facade: true, nrm: [0, -1], ops: [{ c: snap.x(w / 2 - 2.5), ow: 1.4, kind: 'door', top: 2.3 }] });
  run(0, { ...wt, id: 'W', axis: 'z', fixed: -w / 2 + TH / 2, from: zA, to: zF, th: TH, facade: true, nrm: [-1, 0], ops: [{ c: d / 4, ow: 0.8, kind: 'win', sill: 2.2, top: 3.1 }] });
  run(0, { ...wt, id: 'E', axis: 'z', fixed: w / 2 - TH / 2, from: zA, to: zF, th: TH, facade: true, nrm: [1, 0], ops: [{ c: -d / 4, ow: 0.8, kind: 'win', sill: 2.2, top: 3.1 }, { c: d / 4, ow: 0.8, kind: 'win', sill: 2.2, top: 3.1 }] });
  buildStairs(B, 0, xa, zs);
  rail(B, 1, loft.x0 + 0.05, zs + SW / 2 + 0.1, loft.x0 + 0.05, zF);                   // loft edge beside the stair top
  entrySteps(B, xg, d / 2, 3.4);
  buildRoof(B, w, d, B.F0 + WH, 2.3 + (d - 8) * 0.12, B.ext.filter((q) => q.lvl === 0));
  linkSlabs(B, 1);

  // hay bales on the ground floor and in the loft (crate pool, straw tint)
  const bale = (lx, lz, y0, rot) => {
    const part = S.part(obj, { pool: 'crate', at: [lx, y0 + 0.4, lz], size: [1.4, 0.8, 0.9], rot: [0, rot, 0], hp: 60, mat: 'wood', tint: tint(rnd, [1.5, 1.25, 0.55], 0.1), frag: 2, kind: 'bale' });
    S.cell(obj, [part], { material: 'wood' });
  };
  bale(xend + 2.4, zF - 0.8, B.L(1), 0.1); bale(w / 2 - 1.2, zF - 0.8, B.L(1), 0); bale(w / 2 - 1.1, zF - 2.0, B.L(1), 1.57);
  bale(xend + 2.4, zF - 0.8, B.F0, 0.2); bale(xend + 4.0, zF - 0.8, B.F0, -0.1);
}
