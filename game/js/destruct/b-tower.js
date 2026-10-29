// Wooden watchtower: four legs, braces, plank platform, railings, ladder and a thatched gable roof.
// Collapses (platform, rails, roof, ladder fall as debris) once two legs are gone.
import { groundRange, tint } from './util.js';

const PH = 4.3;     // platform top
const LEG = 1.25;   // leg half spacing at the base

export function buildTower(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, 1.6, 1.6, p.rot);
  const obj = S.obj('tower', p, g.min - 0.05);
  const gRel = (lx, lz) => S.physics.heightAt(obj.x + lx * obj.c + lz * obj.s, obj.z - lx * obj.s + lz * obj.c) - obj.y;
  const col = (b = [0.82, 0.76, 0.7], v = 0.14) => tint(rnd, b, v);
  const wood = (at, size, rot, hp, kind, b) => S.part(obj, { pool: 'wood', at, size, rot, hp, mat: 'wood', tint: col(b), frag: 1, kind });

  // legs
  const legs = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const bx = sx * LEG, bz = sz * LEG, bottom = gRel(bx, bz) - 0.25, top = PH;
    const h = top - bottom;
    // lean inwards by 0.045 rad
    const leg = wood([bx - sx * Math.sin(0.045) * h / 2, (bottom + top) / 2, bz - sz * Math.sin(0.045) * h / 2], [0.25, h, 0.25], [-sz * 0.045, 0, sx * 0.045], 170, 'leg', [0.7, 0.65, 0.58]);
    S.cell(obj, [leg], { material: 'wood' });
    legs.push(leg);
  }
  // braces (no collider: only shot away when legs fail)
  const L = 3.1;
  for (const s of [-1, 1]) {
    for (const a of [0.66, -0.66]) {
      const b1 = wood([0, 2.1, s * 1.15], [L, 0.11, 0.07], [0, 0, a], 40, 'brace');
      const b2 = wood([s * 1.15, 2.1, 0], [0.07, 0.11, L], [a, 0, 0], 40, 'brace');
      S.link(b1, legs, 3); S.link(b2, legs, 3);
    }
  }
  for (const s of [-1, 1]) {
    S.link(wood([0, 0.9, s * 1.2], [2.6, 0.12, 0.08], null, 40, 'brace'), legs, 3);
    S.link(wood([s * 1.2, 0.9, 0], [0.08, 0.12, 2.6], null, 40, 'brace'), legs, 3);
  }

  const platform = { members: [], deadLegs: [] };
  const roofGrp = { members: [] };
  const tip = (k) => (cen) => {
    // tip toward the side where legs are gone
    let dx = 0, dz = 0;
    for (const l of platform.deadLegs) { dx += l.local.x; dz += l.local.z; }
    const w = obj.toWorld(dx, 0, dz), o0 = obj.toWorld(0, 0, 0);
    let vx = w.x - o0.x, vz = w.z - o0.z;
    const l = Math.hypot(vx, vz) || 1;
    vx /= l; vz /= l;
    if (!platform.deadLegs.length) { vx = Math.cos(cen.x); vz = Math.sin(cen.x); }
    return { vel: { x: vx * 1.8 * k, y: -0.5, z: vz * 1.8 * k }, ang: { x: vz * 1.1 * k, y: 0, z: -vx * 1.1 * k } };
  };
  platform.kick = tip(1);
  roofGrp.kick = tip(0.8);
  obj.hooks.onPart = (part) => {
    if (part.kind !== 'leg') return;
    platform.deadLegs.push(part);
    if (platform.deadLegs.length >= 2) for (const l of legs) S.collapse(l, 0.3 + rnd() * 0.5);
  };

  // platform
  const floor = [];
  for (let i = 0; i < 7; i++) {
    const pl = wood([0, PH + 0.06, -1.2 + i * 0.4], [3.0, 0.12, 0.39], [0, 0, 0], 70, 'floor');
    S.link(pl, legs, 3);
    pl.group = platform; platform.members.push(pl);
    floor.push(pl);
  }
  S.cell(obj, floor, { material: 'wood' });

  // railings (open at the front where the ladder is)
  const railCell = (parts) => { for (const q of parts) { S.link(q, floor, 1); q.group = platform; q.phys = false; platform.members.push(q); } S.cell(obj, parts, { material: 'wood' }); };
  const bars = (x, z, len, alongX) => {
    const parts = [];
    for (const hh of [0.25, 0.62, 1.0]) parts.push(wood([x, PH + 0.12 + hh, z], alongX ? [len, 0.11, 0.05] : [0.05, 0.11, len], null, 35, 'rail'));
    parts.push(wood([x + (alongX ? len / 2 - 0.05 : 0), PH + 0.62, z + (alongX ? 0 : len / 2 - 0.05)], [0.07, 1.0, 0.07], null, 45, 'rail'));
    return parts;
  };
  railCell(bars(0, -1.42, 3.0, true));
  railCell(bars(-1.42, 0, 3.0, false));
  railCell(bars(1.42, 0, 3.0, false));
  railCell(bars(-0.95, 1.42, 1.1, true));
  railCell(bars(0.95, 1.42, 1.1, true));

  // roof posts and thatch roof
  const rp = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const post = wood([sx * 1.4, PH + 1.2, sz * 1.4], [0.15, 2.4, 0.15], null, 80, 'rpost', [0.7, 0.65, 0.58]);
    S.link(post, floor, 1);
    post.group = roofGrp; post.phys = false; roofGrp.members.push(post);
    rp.push(post);
  }
  const eave = PH + 2.4, rise = 0.95, ridge = eave + rise;
  const slope = rise / 1.5, phi = Math.atan(slope), sl = 1.95 / Math.cos(phi);
  for (const sgn of [1, -1]) {
    const part = S.part(obj, {
      pool: 'thatch', at: [0, ridge - 0.5 * 1.95 * slope + 0.03, sgn * 0.975], size: [3.6, 0.17, sl], rot: [sgn * phi, 0, 0],
      hp: 75, mat: 'thatch', tint: tint(rnd, [1, 0.95, 0.85], 0.12), frag: 2, kind: 'roof',
    });
    S.link(part, rp, 2);
    part.group = roofGrp; roofGrp.members.push(part);
    S.cell(obj, [part], { material: 'thatch' });
  }
  const rb = wood([0, ridge + 0.07, 0], [3.7, 0.14, 0.15], null, 100, 'roof', [0.7, 0.65, 0.58]);
  S.link(rb, rp, 2);
  rb.group = roofGrp; roofGrp.members.push(rb);

  // ladder
  const lad = [];
  const lh = PH + 0.9;
  for (const sx of [-1, 1]) lad.push(wood([sx * 0.34, lh / 2 - 0.25 + (gRel(0, 1.65) < 0 ? 0 : 0), 1.66], [0.07, lh + 0.5, 0.07], null, 30, 'ladder'));
  for (let k = 0; k < 10; k++) lad.push(wood([0, 0.55 + k * 0.42, 1.66], [0.68, 0.05, 0.05], null, 25, 'ladder'));
  for (const q of lad) { S.link(q, floor, 1); q.group = platform; q.phys = false; platform.members.push(q); }
  S.cell(obj, lad, { material: 'wood' });
}
