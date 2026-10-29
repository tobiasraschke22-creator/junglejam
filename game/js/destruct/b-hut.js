// Jungle huts: raised plank floor, corner posts, vertical plank walls with a door and windows,
// gabled thatch roof made of strips that collapse when the posts or most walls are gone.
import { groundRange, tint } from './util.js';

const HW = 2.3;       // wall height above the floor
const PW = 0.28;      // plank width

export function buildHut(S, p, rnd) {
  const w = p.w, d = p.d, ph = S.physics;
  const c = Math.cos(p.rot), s = Math.sin(p.rot);
  const xd = Math.max(-(w / 2 - 1.2), Math.min(w / 2 - 1.2, (rnd() - 0.5) * (w - 2.2)));
  const g = groundRange(ph, p.x, p.z, w / 2, d / 2, p.rot);
  const gDoor = ph.heightAt(p.x + xd * c + (d / 2 + 0.9) * s, p.z - xd * s + (d / 2 + 0.9) * c);
  const y0 = Math.min(gDoor, g.max);
  const obj = S.obj('hut', p, y0);
  const floorTop = Math.max(0.28, g.max - y0 + 0.07);
  const gRel = (lx, lz) => ph.heightAt(obj.x + lx * obj.c + lz * obj.s, obj.z - lx * obj.s + lz * obj.c) - y0;
  const wallTop = floorTop + HW;
  const col = (b = [1.05, 0.98, 0.92], v = 0.15) => tint(rnd, b, v);
  obj.roof = []; obj.planks = 0; obj.planksDead = 0;

  // floor
  const floor = S.part(obj, { pool: 'wood', at: [0, floorTop - 0.07, 0], size: [w, 0.14, d], hp: 700, mat: 'wood', tint: col([0.8, 0.74, 0.68]), frag: 4, kind: 'floor' });
  S.cell(obj, [floor], { fixed: { at: [0, floorTop - 0.07, 0], half: [w / 2, 0.07, d / 2] } });

  // corner posts (also the stilts)
  const posts = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const lx = sx * (w / 2 - 0.1), lz = sz * (d / 2 - 0.1);
    const bottom = Math.min(floorTop - 0.4, gRel(lx, lz) - 0.15);
    const top = wallTop + 0.3;
    const post = S.part(obj, { pool: 'wood', at: [lx, (bottom + top) / 2, lz], size: [0.2, top - bottom, 0.2], hp: 150, mat: 'wood', tint: col([0.78, 0.72, 0.66], 0.1), frag: 2, kind: 'post' });
    S.cell(obj, [post], { material: 'wood' });
    posts.push(post);
  }
  // extra stilts when the floor is high above the ground
  for (const lz of [-d / 2 + 0.1, d / 2 - 0.1]) {
    const lx = 0, h = floorTop - gRel(lx, lz) + 0.3;
    if (h < 0.7) continue;
    const st = S.part(obj, { pool: 'wood', at: [lx, floorTop - h / 2, lz], size: [0.18, h, 0.18], hp: 110, mat: 'wood', tint: col([0.75, 0.7, 0.62], 0.1), frag: 1, kind: 'post' });
    S.cell(obj, [st], { material: 'wood' });
  }
  // entrance step
  if (floorTop > 0.4) {
    const sh = floorTop * 0.5;
    const step = S.part(obj, { pool: 'wood', at: [xd, gRel(xd, d / 2 + 0.35) + sh / 2 - 0.05 + 0.05, d / 2 + 0.35], size: [1.0, sh, 0.5], hp: 80, mat: 'wood', tint: col(), frag: 2, kind: 'step' });
    S.cell(obj, [step], { material: 'wood' });
  }

  // ---------------------------------------------------------------- walls
  const rh = 1.15 + rnd() * 0.2;
  const winB = rnd() < 0.7, winL = rnd() < 0.8, winR = rnd() < 0.35;
  const roofUnder = (lz) => HW + 0.1 + rh * (1 - Math.min(1, Math.abs(lz) / (d / 2))) - 0.14;

  /** side: axis 'x' (front/back, plank runs along x) or 'z' (left/right). */
  function side(name, axis, fixed, from, to, door, win) {
    const n = Math.max(2, Math.round((to - from) / PW)), pw = (to - from) / n;
    const cols = [];
    for (let i = 0; i < n; i++) {
      const cc = from + (i + 0.5) * pw;
      const inDoor = door && cc > door[0] && cc < door[1];
      const inWin = win && cc > win[0] && cc < win[1];
      const top = axis === 'z' ? roofUnder(cc) : HW;
      const mk = (y0l, y1l, kind) => {
        const hgt = y1l - y0l - 0.012;
        const size = axis === 'x' ? [pw * 0.97, hgt, 0.07] : [0.07, hgt, pw * 0.97];
        const at = axis === 'x' ? [cc, floorTop + (y0l + y1l) / 2, fixed] : [fixed, floorTop + (y0l + y1l) / 2, cc];
        const part = S.part(obj, { pool: 'wood', at, size, rot: [0, 0, (rnd() - 0.5) * 0.012], hp: 40, mat: 'wood', tint: col(), frag: 1, kind: 'plank' });
        part.band = kind; part.col = i;
        obj.planks++;
        return part;
      };
      if (inDoor) cols.push({ type: 'door', lintel: mk(2.0, top, 'high') });
      else if (inWin) cols.push({ type: 'win', sill: mk(0, win[2], 'low'), lintel: mk(win[3], top, 'high') });
      else cols.push({ type: 'full', full: mk(0, top, 'mid') });
    }
    // support links for lintels
    const nearestFull = (i, dir) => { for (let j = i + dir; j >= 0 && j < n; j += dir) if (cols[j].type === 'full') return cols[j].full; return null; };
    const groups = new Map();
    const add = (key, part) => { if (!groups.has(key)) groups.set(key, []); groups.get(key).push(part); };
    cols.forEach((cl, i) => {
      const grp = Math.floor(i / 4);
      if (cl.type === 'full') add(`${grp}:m`, cl.full);
      if (cl.type === 'win') { add(`${grp}:l`, cl.sill); add(`${grp}:h`, cl.lintel); }
      if (cl.type === 'door') add(`${grp}:h`, cl.lintel);
      if (cl.lintel) S.link(cl.lintel, [nearestFull(i, -1), nearestFull(i, 1), ...posts], 1);
    });
    for (const parts of groups.values()) S.cell(obj, parts, { material: 'wood' });
    void name;
  }

  const fx = w / 2 - 0.2, fz = d / 2 - 0.2;
  const winW = 0.45, wBack = (rnd() - 0.5) * (w - 3), wLeft = (rnd() - 0.5) * (d - 2.4), wRight = (rnd() - 0.5) * (d - 2.4);
  side('front', 'x', d / 2 - 0.045, -fx, fx, [xd - 0.5, xd + 0.5], null);
  side('back', 'x', -d / 2 + 0.045, -fx, fx, null, winB ? [wBack - winW, wBack + winW, 1.0, 1.85] : null);
  side('left', 'z', -w / 2 + 0.045, -fz, fz, null, winL ? [wLeft - winW, wLeft + winW, 1.0, 1.85] : null);
  side('right', 'z', w / 2 - 0.045, -fz, fz, null, winR ? [wRight - winW, wRight + winW, 1.0, 1.85] : null);

  // ---------------------------------------------------------------- roof
  const oe = 0.5, ox = 0.45;
  const slope = rh / (d / 2), phi = Math.atan(slope);
  const hd = d / 2 + oe, sl = hd / Math.cos(phi);
  const yr = floorTop + HW + 0.1 + rh;
  const nx = Math.max(2, Math.ceil((w + 2 * ox) / 1.2)), sx = (w + 2 * ox) / nx;
  const thatchCol = rnd() < 0.5 ? [1.0, 0.95, 0.85] : [0.82, 0.8, 0.72];
  const mkGroup = (sgn) => {
    const dir = { x: sgn * obj.s, z: sgn * obj.c };
    return {
      members: [],
      kick: () => ({ vel: { x: dir.x * 1.6, y: -0.3, z: dir.z * 1.6 }, ang: { x: dir.z * 0.9, y: 0, z: -dir.x * 0.9 } }),
    };
  };
  for (const sgn of [1, -1]) {
    const grp = mkGroup(sgn);
    for (let i = 0; i < nx; i++) {
      const cx = -(w + 2 * ox) / 2 + (i + 0.5) * sx;
      for (const f of [0.25, 0.75]) {
        const t = sl * f;
        const part = S.part(obj, {
          pool: 'thatch', at: [cx, yr - t * Math.sin(phi) + 0.02, sgn * t * Math.cos(phi)], size: [sx * 1.015, 0.17, (sl / 2) * 1.03],
          rot: [sgn * phi, 0, 0], hp: 55, mat: 'thatch', tint: tint(rnd, thatchCol, 0.14), frag: 2, kind: 'roof',
        });
        S.link(part, posts, 3);
        part.group = grp; grp.members.push(part);
        obj.roof.push(part);
        S.cell(obj, [part], { material: 'thatch' });
      }
    }
  }
  const ridge = S.part(obj, { pool: 'wood', at: [0, yr + 0.07, 0], size: [w + 2 * ox + 0.15, 0.14, 0.15], hp: 130, mat: 'wood', tint: col([0.75, 0.7, 0.62]), frag: 2, kind: 'roof' });
  S.link(ridge, posts, 3);
  obj.roof.push(ridge);
  S.cell(obj, [ridge], { material: 'wood' });

  // roof falls when most of the walls are shot away
  obj.hooks.onPart = (part) => {
    if (part.kind !== 'plank' || obj.roofGone) return;
    obj.planksDead++;
    if (obj.planksDead > obj.planks * 0.5) {
      obj.roofGone = true;
      for (const r of obj.roof) S.collapse(r, 0.1 + rnd() * 0.9);
    }
  };
}
