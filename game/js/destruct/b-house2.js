// Two-storey jungle stilt house / research station: stilts, floor slab panels on both storeys, plank walls
// (door + windows), outside staircase to the upper floor, thatch gable roof. Everything is linked by
// support: lose the stilts and the floors drop as panels onto the storey below, walls tip out as slabs,
// the roof crashes down.
import { groundRange, tint } from './util.js';

const PW_HI = 0.42, PW_LOW = 0.62;   // wall plank width (wider on low: fewer instances)
const HW = 2.5;           // wall height per storey
const STOREY = 2.7;       // floor to floor
const STEP = 0.36;

export function buildHouse2(S, p, rnd) {
  const w = p.w, d = p.d, ph = S.physics;
  const PW = S.ctx.quality?.key === 'low' ? PW_LOW : PW_HI;
  const g = groundRange(ph, p.x, p.z, w / 2 + 1.2, d / 2 + 2.6, p.rot);
  const obj = S.obj('house2', p, g.min - 0.05);
  const F1 = Math.max(1.0, Math.min(1.9, g.max - g.min + 0.25));
  const F2 = F1 + STOREY;
  const gRel = (lx, lz) => ph.heightAt(obj.x + lx * obj.c + lz * obj.s, obj.z - lx * obj.s + lz * obj.c) - obj.y;
  const col = (b = [1.0, 0.93, 0.86], v = 0.15) => tint(rnd, b, v);
  const wood = (at, size, rot, hp, kind, b, frag = 1) => S.part(obj, { pool: 'wood', at, size, rot, hp, mat: 'wood', tint: col(b), frag, kind });
  obj.roof = []; obj.planks = 0; obj.planksDead = 0;

  // ------------------------------------------------------------ stilts + posts
  const hx0 = w / 2 - 0.3, hz0 = d / 2 - 0.3;
  const stilts = [];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 3; j++) {
      const lx = -hx0 + (i / 3) * 2 * hx0, lz = -hz0 + (j / 2) * 2 * hz0;
      const bottom = gRel(lx, lz) - 0.3, top = F1 - 0.12;
      const s = wood([lx, (bottom + top) / 2, lz], [0.32, top - bottom, 0.32], null, 170, 'stilt', [0.7, 0.65, 0.58], 2);
      S.cell(obj, [s], { material: 'wood' });
      stilts.push(s);
    }
  }

  // ------------------------------------------------------------ floor panels
  const cols = Math.max(2, Math.round(w / 1.5)), rows = Math.max(2, Math.round(d / 1.4));
  const cw = w / cols, rh = d / rows;
  const floors = [[], []];
  const levels = [F1, F2];
  for (let s = 0; s < 2; s++) {
    for (let r = 0; r < rows; r++) {
      let pair = [];
      for (let c = 0; c < cols; c++) {
        const lx = -w / 2 + (c + 0.5) * cw, lz = -d / 2 + (r + 0.5) * rh;
        const pn = wood([lx, levels[s] - 0.09, lz], [cw * 0.985, 0.18, rh * 0.985], null, 160, 'floor', [0.85, 0.78, 0.7], 3);
        pn.cx = c; pn.cr = r;
        floors[s].push(pn);
        pair.push(pn);
        if (pair.length === 2 || c === cols - 1) { S.cell(obj, pair, { material: 'wood' }); pair = []; }
      }
    }
  }
  const panelAt = (s, lx, lz) => {
    const c = Math.max(0, Math.min(cols - 1, Math.floor((lx + w / 2) / cw)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor((lz + d / 2) / rh)));
    return floors[s][r * cols + c];
  };
  // storey-0 posts (between the floors) and storey-1 posts (to the roof)
  const posts = [[], []];
  const px = [-w / 2 + 0.2, 0, w / 2 - 0.2], pz = [-d / 2 + 0.2, d / 2 - 0.2];
  for (let s = 0; s < 2; s++) {
    for (const lx of px) for (const lz of pz) {
      const post = wood([lx, levels[s] + (HW + 0.1) / 2, lz], [0.24, HW + 0.1, 0.24], null, 150, 'post', [0.75, 0.7, 0.62], 2);
      post.postStorey = s;
      S.link(post, [panelAt(s, lx, lz)], 1);
      S.cell(obj, [post], { material: 'wood' });
      posts[s].push(post);
    }
  }
  // floors rest on the posts / stilts below them
  for (const pn of floors[0]) {
    const lx = -w / 2 + (pn.cx + 0.5) * cw, lz = -d / 2 + (pn.cr + 0.5) * rh;
    const near = stilts.filter((q) => Math.abs(q.local.x - lx) < cw * 0.95 && Math.abs(q.local.z - lz) < rh * 1.0);
    S.link(pn, near.length ? near : stilts, 1);
  }
  for (const pn of floors[1]) {
    const lx = -w / 2 + (pn.cx + 0.5) * cw, lz = -d / 2 + (pn.cr + 0.5) * rh;
    const near = posts[0].filter((q) => Math.abs(q.local.x - lx) < cw * 1.6 && Math.abs(q.local.z - lz) < rh * 2.2);
    S.link(pn, near.length ? near : posts[0], 1);
  }

  // ------------------------------------------------------------ walls
  const mkGroup = (nx, nz) => {
    const dx = nx * obj.c + nz * obj.s, dz = -nx * obj.s + nz * obj.c;
    return { members: [], kick: () => ({ vel: { x: dx * 1.8, y: -0.3, z: dz * 1.8 }, ang: { x: dz * 1.0, y: 0, z: -dx * 1.0 } }) };
  };
  const roofUnder = (lz, rise) => HW + 0.1 + rise * (1 - Math.min(1, Math.abs(lz) / (d / 2))) - 0.14;
  const rise = 1.5;

  function side(s, axis, fixed, from, to, door, wins, nrm) {
    const F = levels[s];
    const n = Math.max(2, Math.round((to - from) / PW)), pw = (to - from) / n;
    const groups = new Map();
    const group = (i) => { const k = Math.floor(i / 7); if (!groups.has(k)) groups.set(k, mkGroup(nrm[0], nrm[1])); return groups.get(k); };
    const cl = [];
    for (let i = 0; i < n; i++) {
      const cc = from + (i + 0.5) * pw;
      const inDoor = door && cc > door[0] && cc < door[1];
      const win = wins.find((q) => cc > q[0] && cc < q[1]);
      const top = axis === 'z' && s === 1 ? roofUnder(cc, rise) : HW;
      const mk = (y0, y1, band) => {
        const hgt = y1 - y0 - 0.012;
        const size = axis === 'x' ? [pw * 0.97, hgt, 0.08] : [0.08, hgt, pw * 0.97];
        const at = axis === 'x' ? [cc, F + (y0 + y1) / 2, fixed] : [fixed, F + (y0 + y1) / 2, cc];
        const part = wood(at, size, [0, 0, (rnd() - 0.5) * 0.012], 42, 'plank', [1.0, 0.93, 0.86]);
        part.band = band; part.col = i;
        const lx = axis === 'x' ? cc : fixed, lz = axis === 'x' ? fixed : cc;
        S.link(part, [panelAt(s, lx, lz)], 1);
        part.group = group(i); part.group.members.push(part);
        obj.planks++;
        return part;
      };
      if (inDoor) cl.push({ type: 'door', lintel: mk(2.05, top, 'h') });
      else if (win) cl.push({ type: 'win', sill: mk(0, 0.95, 'l'), lintel: mk(1.85, top, 'h') });
      else cl.push({ type: 'full', full: mk(0, top, 'm') });
    }
    const cells = new Map();
    const add = (k, q) => { if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); };
    cl.forEach((c, i) => {
      const gi = Math.floor(i / 4);
      if (c.type === 'full') add(`${gi}m`, c.full);
      if (c.type === 'win') { add(`${gi}l`, c.sill); add(`${gi}h`, c.lintel); }
      if (c.type === 'door') add(`${gi}h`, c.lintel);
    });
    for (const parts of cells.values()) S.cell(obj, parts, { material: 'wood' });
  }

  const fx = w / 2 - 0.25, fz = d / 2 - 0.25, W = 0.5;
  const win = (c) => [c - W, c + W];
  // storey 0: door on the left wall (entrance steps), windows elsewhere
  side(0, 'x', d / 2 - 0.05, -fx, fx, null, [win(-2.6), win(0.5), win(3.0)], [0, 1]);
  side(0, 'x', -d / 2 + 0.05, -fx, fx, null, [win(-2.6), win(0.5), win(3.0)], [0, -1]);
  side(0, 'z', -w / 2 + 0.05, -fz, fz, [-0.55, 0.55], [], [-1, 0]);
  side(0, 'z', w / 2 - 0.05, -fz, fz, null, [win(-1.6), win(1.6)], [1, 0]);
  // storey 1: door on the front wall at the stair landing
  const xDoor = w / 2 - 1.2;
  side(1, 'x', d / 2 - 0.05, -fx, fx, [xDoor - 0.55, xDoor + 0.55], [win(-2.6), win(-0.6)], [0, 1]);
  side(1, 'x', -d / 2 + 0.05, -fx, fx, null, [win(-2.6), win(0.5), win(3.0)], [0, -1]);
  side(1, 'z', -w / 2 + 0.05, -fz, fz, null, [win(-1.6), win(1.6)], [-1, 0]);
  side(1, 'z', w / 2 - 0.05, -fz, fz, null, [win(0)], [1, 0]);

  // ------------------------------------------------------------ roof (two halves slide off)
  const oe = 0.55, ox = 0.5;
  const slope = rise / (d / 2), phi = Math.atan(slope);
  const hd = d / 2 + oe, sl = hd / Math.cos(phi);
  const yr = F2 + HW + 0.1 + rise;
  const nx = Math.max(2, Math.ceil((w + 2 * ox) / 1.3)), sx = (w + 2 * ox) / nx;
  const thatchCol = rnd() < 0.5 ? [1.0, 0.95, 0.85] : [0.8, 0.78, 0.7];
  for (const sgn of [1, -1]) {
    const dir = { x: sgn * obj.s, z: sgn * obj.c };
    const grp = { members: [], kick: () => ({ vel: { x: dir.x * 1.8, y: -0.4, z: dir.z * 1.8 }, ang: { x: dir.z * 1.0, y: 0, z: -dir.x * 1.0 } }) };
    for (let i = 0; i < nx; i++) {
      const cx = -(w + 2 * ox) / 2 + (i + 0.5) * sx;
      for (const f of [0.25, 0.75]) {
        const t = sl * f;
        const part = S.part(obj, { pool: 'thatch', at: [cx, yr - t * Math.sin(phi) + 0.02, sgn * t * Math.cos(phi)], size: [sx * 1.015, 0.18, (sl / 2) * 1.03], rot: [sgn * phi, 0, 0], hp: 60, mat: 'thatch', tint: tint(rnd, thatchCol, 0.14), frag: 2, kind: 'roof' });
        S.link(part, posts[1], 4);
        part.group = grp; grp.members.push(part);
        obj.roof.push(part);
        S.cell(obj, [part], { material: 'thatch' });
      }
    }
  }
  const ridge = wood([0, yr + 0.08, 0], [w + 2 * ox + 0.2, 0.16, 0.17], null, 140, 'roof', [0.75, 0.7, 0.62], 2);
  S.link(ridge, posts[1], 4);
  obj.roof.push(ridge);
  S.cell(obj, [ridge], { material: 'wood' });

  // ------------------------------------------------------------ outside stairs (front) + entrance steps (left)
  const n2 = Math.ceil(F2 / STEP), sh = F2 / n2, run = (w - 0.3) / n2;
  const zS = d / 2 + 0.95;
  for (let k = 0; k < n2; k++) {
    const lx = -w / 2 + 0.15 + (k + 0.5) * run, top = (k + 1) * sh, bottom = Math.min(gRel(lx, zS) - 0.15, top - 0.2);
    const st = wood([lx, (top + bottom) / 2, zS], [run * 0.995, top - bottom, 1.25], null, 90, 'step', [0.9, 0.85, 0.78], 2);
    S.cell(obj, [st], { material: 'wood' });
    if (k % 3 === 2 || k === n2 - 1) {
      const rp = wood([lx, top + 0.5, zS + 0.62], [0.08, 1.0, 0.08], null, 30, 'rail', [0.85, 0.8, 0.7], 1);
      S.cell(obj, [rp], { material: 'wood' });
    }
  }
  const n1 = Math.ceil(F1 / STEP), sh1 = F1 / n1;
  for (let k = 0; k < n1; k++) {
    const lx = -w / 2 - 0.3 - (n1 - 1 - k) * 0.55, top = (k + 1) * sh1, bottom = Math.min(gRel(lx, 0) - 0.15, top - 0.2);
    const st = wood([lx, (top + bottom) / 2, 0], [0.55, top - bottom, 1.3], null, 80, 'step', [0.9, 0.85, 0.78], 2);
    S.cell(obj, [st], { material: 'wood' });
  }

  obj.hooks.onPart = (part) => {
    if (part.kind !== 'plank' || obj.roofGone) return;
    obj.planksDead++;
  };
}
