// Town house ('townhouse', Frontlinie Nord): two storeys, enterable. Plaster walls (adobe pool, tinted) with a front door, windows with sill
// boards, a stair hall (straight flight along the back wall, stairwell with rails upstairs), a partition with a door that splits off a
// side room on both floors, wooden slab, gable roof. Door and stair axis are snapped to the AI nav grid. Walls, floors and roof are
// linked by support: shoot out the facade and the floor above and the roof come down. p: { x, z, rot (multiple of 90 deg), w, d }.
import { groundRange, tint } from './util.js';
import { K, makeCtx, makeRun } from './b-town-kit.js';
import { buildSlab, linkSlabs, rail, buildStairs, entrySteps } from './b-town-floor.js';
import { buildRoof } from './b-town-roof.js';

// plaster colours (multiplied onto the tan adobe texture) and roof tints (multiplied onto the wood texture)
const WALLS = [[1.9, 2.1, 2.6], [2.1, 2.1, 2.0], [1.7, 2.2, 2.5], [2.1, 2.0, 1.7], [1.9, 2.4, 2.9], [1.7, 2.1, 3.0], [2.2, 1.8, 1.9]];
const ROOFS = [[1.15, 0.5, 0.34], [0.95, 0.42, 0.3], [0.6, 0.55, 0.5], [1.0, 0.62, 0.4]];

export function buildTownhouse(S, p, rnd) {
  const w = p.w, d = p.d, { TH, WI, HW, DW, SW } = K;
  const g = groundRange(S.physics, p.x, p.z, w / 2 + 1, d / 2 + 1, p.rot);
  const obj = S.obj('townhouse', p, g.min - 0.05);
  const cfg = { pool: 'adobe', mat: 'adobe', hp: 260, wall: WALLS[Math.floor(rnd() * WALLS.length)], roof: ROOFS[Math.floor(rnd() * ROOFS.length)] };
  const B = makeCtx(S, obj, rnd, cfg, 2);
  B.F0 = Math.min(1.6, g.max - g.min + 0.6);   // foundation top >= 0.55 m above the highest ground: a real nav surface everywhere (no terrain node inside)
  const run = makeRun(B), { snap } = B;

  // ---- plan: stair along the back wall, partition behind its top, front door in the hall
  const xa = snap.x(-w / 2 + TH + 1.0) + 1, n = Math.round(K.H / K.RISE) - 1, xend = xa + n * K.RUN;
  let zs = snap.z(-d / 2 + TH + SW / 2 + 0.05);
  while (zs - SW / 2 < -d / 2 + TH + 0.02) zs += 2;
  const xp = snap.x(xend + 1.5) + 1, xd = snap.x((-w / 2 + xp) / 2);
  const zc = snap.z(zs + SW / 2 + 1.7), eastC = (xp + w / 2) / 2;
  const zA = -d / 2 + TH, zF = d / 2 - TH;
  obj.info = { w, d, xa, zs, xend, xp, zc, xd, F0: B.F0 };

  // ---- foundation (indestructible; its top is the ground floor) and the upstairs slab with the stairwell hole
  const fnd = S.part(obj, { pool: 'concrete', at: [0, (B.F0 - 0.3) / 2, 0], size: [w - 0.02, B.F0 + 0.3, d - 0.02], hp: 1e9, mat: 'concrete', tint: tint(rnd, [0.62, 0.62, 0.6], 0.05), frag: 0, kind: 'foundation' });
  S.cell(obj, [fnd], { fixed: { at: [0, (B.F0 - 0.3) / 2, 0], half: [w / 2, (B.F0 + 0.3) / 2, d / 2] } });
  const hole = { x0: xa, x1: xend, z0: zs - SW / 2, z1: zs + SW / 2 };
  buildSlab(B, 1, { x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2 }, hole);

  // ---- walls per storey
  for (let k = 0; k < 2; k++) {
    const front = [{ c: k === 0 ? xd : xd, ow: k === 0 ? DW : 1.3, kind: k === 0 ? 'door' : 'win' }, { c: eastC, ow: 1.3, kind: 'win' }];
    run(k, { id: 'F', axis: 'x', fixed: d / 2 - TH / 2, from: -w / 2, to: w / 2, th: TH, ops: front, facade: true, nrm: [0, 1] });
    run(k, { id: 'B', axis: 'x', fixed: -d / 2 + TH / 2, from: -w / 2, to: w / 2, th: TH, ops: [{ c: eastC, ow: 1.3, kind: 'win' }], facade: true, nrm: [0, -1] });
    run(k, { id: 'W', axis: 'z', fixed: -w / 2 + TH / 2, from: zA, to: zF, th: TH, ops: [{ c: (zs + SW / 2 + zF) / 2, ow: 1.3, kind: 'win' }], facade: true, nrm: [-1, 0] });
    run(k, { id: 'E', axis: 'z', fixed: w / 2 - TH / 2, from: zA, to: zF, th: TH, ops: [{ c: -d / 4, ow: 1.3, kind: 'win' }, { c: d / 4, ow: 1.3, kind: 'win' }], facade: true, nrm: [1, 0] });
    run(k, { id: 'P', axis: 'z', fixed: xp, from: zA, to: zF, th: WI, ops: [{ c: zc, ow: DW, kind: 'idoor' }], pool: 'wood', mat: 'wood', hp: 90, base: [0.95, 0.82, 0.65] });
  }
  linkSlabs(B, 1);

  // ---- stairs (ground -> upstairs), rails around the stairwell, entrance steps, roof
  buildStairs(B, 0, xa, zs);
  rail(B, 1, hole.x0, hole.z1, hole.x1, hole.z1);
  rail(B, 1, hole.x0, hole.z0, hole.x0, hole.z1);
  entrySteps(B, xd, d / 2);
  buildRoof(B, w, d, B.L(1) + HW, 1.9 + (d - 8) * 0.12, B.ext.filter((q) => q.lvl === 1));
}
