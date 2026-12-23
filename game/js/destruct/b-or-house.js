// Altstadt house ('orhouse', Karte urban-altstadt): 2 or 3 storeys, enterable, flat walkable roof. Built from the Frontlinie town-house kit
// (b-town-kit / b-town-floor): sand / ochre adobe walls, front door (local +z) with frame and awning, lattice windows, a partition with a
// door on every floor (when the house is wide enough), stairs along the back wall. Flight k climbs +x in the strip z = zs + 2 (k mod 2),
// so flights on neighbouring storeys sit side by side (switchback): the hole in slab k+1 is always above flight k. The last flight ends
// in a hatch in the roof slab (rails around it); the roof has a parapet with gaps where plank bridges (p.planks, world coordinates) land.
// p: { x, z, rot (multiple of 90 deg), w, d (>= 10 each), storeys 2|3, tone, gaps:[{x,z}], planks:[{ax,az,bx,bz}] }.
import { groundRange, tint } from './util.js';
import { kit } from './b-city-kit.js';
import { K, makeCtx, makeRun } from './b-town-kit.js';
import { buildSlab, linkSlabs, rail, buildStairs, entrySteps } from './b-town-floor.js';
import { buildRoofDeck } from './b-or-roof.js';
import { lattice, doorFrame, awning, bay } from './b-or-face.js';

/** adobe colour multipliers: sand, ochre, terracotta, lime-wash, beige, clay */
// Hausfarben auf dem ockerfarbenen Lehmputz: Kalkweiß, Sand, Ocker, Rosé, Taubenblau, Naturlehm
export const TONES = [[1.6, 2.4, 4.4], [1.5, 1.75, 2.3], [1.5, 1.28, 0.95], [1.5, 1.5, 2.3], [0.95, 1.7, 4.0], [1.32, 1.2, 1.15]];

export function buildOrHouse(S, p, rnd) {
  const w = p.w, d = p.d, st = p.storeys || 2, { TH, WI, DW, SW } = K;
  const g = groundRange(S.physics, p.x, p.z, w / 2 + 1, d / 2 + 1, p.rot);
  const obj = S.obj('orhouse', p, g.min - 0.05);
  const tone = TONES[(p.tone ?? Math.floor(rnd() * TONES.length)) % TONES.length];
  const cfg = { pool: 'adobe', mat: 'adobe', hp: 300, wall: tone, roofTint: tone.map((v) => v * 0.9), slab: [0.6, 0.48, 0.36] };
  const B = makeCtx(S, obj, rnd, cfg, st);
  B.F0 = Math.min(1.6, g.max - g.min + 0.6);
  const run = makeRun(B), { snap } = B;

  // ---- plan (same arithmetic as b-town.js): stair along the back wall, partition behind its top, door in the hall
  const xa = snap.x(-w / 2 + TH + 1.0) + 1, n = Math.round(K.H / K.RISE) - 1, xend = xa + n * K.RUN;
  let zs = snap.z(-d / 2 + TH + SW / 2 + 0.05);
  while (zs - SW / 2 < -d / 2 + TH + 0.02) zs += 2;
  const xp = snap.x(xend + 1.5) + 1, xd = snap.x((-w / 2 + xp) / 2);
  const zc = snap.z(zs + SW / 2 + 1.7), hasP = w / 2 - xp >= 2.4, eastC = hasP ? (xp + w / 2) / 2 : (xend + w / 2) / 2 + 0.5;
  const zA = -d / 2 + TH, zF = d / 2 - TH, zk = (k) => zs + 2 * (k % 2);
  obj.info = { w, d, xa, zs, xend, xp, zc, xd, F0: B.F0, storeys: st, hasP, zk: Array.from({ length: st }, (_, k) => zk(k)) };
  const holeOf = (k) => ({ x0: xa, x1: xend, z0: zk(k - 1) - SW / 2, z1: zk(k - 1) + SW / 2 });   // slab k, above flight k-1

  // ---- foundation (ground floor = its top) and floor slabs with the stairwell holes
  const fnd = S.part(obj, { pool: 'concrete', at: [0, (B.F0 - 0.3) / 2, 0], size: [w - 0.02, B.F0 + 0.3, d - 0.02], hp: 1e9, mat: 'concrete', tint: tint(rnd, [1.05, 0.95, 0.8], 0.05), frag: 0, kind: 'foundation' });
  S.cell(obj, [fnd], { fixed: { at: [0, (B.F0 - 0.3) / 2, 0], half: [w / 2, (B.F0 + 0.3) / 2, d / 2] } });
  for (let k = 1; k < st; k++) buildSlab(B, k, { x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2 }, holeOf(k));

  // ---- walls per storey (+ facade decoration)
  const win = (c) => ({ c, ow: 1.3, kind: 'win' });
  const far = (a, b) => Math.abs(a - b) >= 3.2;
  for (let k = 0; k < st; k++) {
    const front = [{ c: xd, ow: k === 0 ? DW : 1.3, kind: k === 0 ? 'door' : 'win' }];
    if (far(eastC, xd) && eastC < w / 2 - 1.3) front.push(win(eastC));
    const back = [win((xa + xend) / 2)];
    if (far(eastC, back[0].c) && eastC < w / 2 - 1.3) back.push(win(eastC));
    const east = d >= 12 ? [win(-d / 4), win(d / 4)] : [win(0)];
    const west = [win((zs + SW / 2 + zF) / 2)];
    const F = { id: 'F', axis: 'x', fixed: d / 2 - TH / 2, from: -w / 2, to: w / 2, th: TH, ops: front, facade: true, nrm: [0, 1] };
    const Bk = { id: 'B', axis: 'x', fixed: -d / 2 + TH / 2, from: -w / 2, to: w / 2, th: TH, ops: back, facade: true, nrm: [0, -1] };
    const W = { id: 'W', axis: 'z', fixed: -w / 2 + TH / 2, from: zA, to: zF, th: TH, ops: west, facade: true, nrm: [-1, 0] };
    const E = { id: 'E', axis: 'z', fixed: w / 2 - TH / 2, from: zA, to: zF, th: TH, ops: east, facade: true, nrm: [1, 0] };
    for (const f of [F, Bk, W, E]) run(k, f);
    if (hasP) run(k, { id: 'P', axis: 'z', fixed: xp, from: zA, to: zF, th: WI, ops: [{ c: zc, ow: DW, kind: 'idoor' }], pool: 'adobe', mat: 'adobe', hp: 110, base: tone.map((v) => v * 1.08) });
    for (const f of [F, Bk, W, E]) for (const op of f.ops) {
      lattice(B, k, f, op);
      if (op.kind === 'door') { doorFrame(B, k, f, op); if (rnd() < 0.7) awning(B, k, f, op); }
      else if (k === 0 && f === F && rnd() < 0.35) awning(B, k, f, op);
    }
    if (k >= 1 && far(xd, eastC) && Math.abs(xd - eastC) > 5.5 && rnd() < 0.45) bay(B, k, F, (xd + eastC) / 2);
  }

  // ---- stairs, rails, roof
  for (let k = 0; k < st; k++) {
    buildStairs(B, k, xa, zk(k));
    for (const sd of [-1, 1]) rail(B, k, xa, zk(k) + sd * (SW / 2), xend, zk(k) + sd * (SW / 2));   // balustrade along both sides: a flight is entered at its foot and left over its top, never sideways
  }
  for (let k = 1; k < st; k++) { const h = holeOf(k); rail(B, k, h.x0, h.z1, h.x1, h.z1); rail(B, k, h.x0, h.z0, h.x1, h.z0); if (k === 1) rail(B, k, h.x0, h.z0, h.x0, h.z1); }   // both long sides railed (bots must leave a flight over its top, not sideways); x0 rail only on the lowest slab: the west corridor beside the upper holes stays clear
  buildRoofDeck(B, st, w, d, holeOf(st), p.gaps, null);
  for (let k = 1; k <= st; k++) linkSlabs(B, k);
  entrySteps(B, xd, d / 2);

  // ---- plank bridges to neighbouring roofs (top flush with this roof)
  for (const pl of p.planks || []) {
    const dx = pl.bx - pl.ax, dz = pl.bz - pl.az, len = Math.hypot(dx, dz);
    const roofY = obj.y + B.L(st), yaw = Math.atan2(-dz, dx);
    const k = kit(S, { x: (pl.ax + pl.bx) / 2, z: (pl.az + pl.bz) / 2, rot: yaw }, rnd, 'orplank', len / 2, 0.7, roofY - 0.14);
    k.solid('wood', [0, 0.08, 0], [len, 0.16, 1.4], 90, 'wood', [0.62, 0.46, 0.3], { frag: 2 });
  }
}
