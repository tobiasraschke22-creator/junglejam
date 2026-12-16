// Berlin apartment blocks (Altbau 3-4 floors, Plattenbau 5 floors). Enterable: shop doors on the ground floor,
// corridor + stairwell (steps 0.2 m), rooms with interior walls, windows with glass panes, flat roof with parapet.
// Everything is built from parts / cells / support links of core.js: facade chunks, walls and floor slabs break and
// collapse storey by storey. Door centres and the corridor are snapped to the AI nav grid (odd world coordinates).
import { groundRange, tint } from './util.js';
import { K, makeRunner, buildStairs } from './b-city-wall.js';
import { addRoomProps } from './b-city-props.js';
import { createDecor } from './b-city-decor.js';
import { LIT_TINT } from './city-glass.js';
import { mulberry32 } from '../core/noise.js';
import { CITY } from '../world/layout.js';

const odd = (v) => 2 * Math.round((v - 1) / 2) + 1;
// muted real-world paint: ochre, grey, pale green, dusty pink, cream, blue-grey, terracotta, sand
const PAL = [[0.95, 0.8, 0.55], [0.78, 0.8, 0.82], [0.78, 0.88, 0.74], [0.92, 0.74, 0.72], [1.0, 0.94, 0.8], [0.76, 0.82, 0.9], [0.86, 0.62, 0.5], [0.9, 0.84, 0.68], [0.66, 0.7, 0.66]];
const PLAT = [[0.97, 0.97, 0.94], [0.88, 0.9, 0.92], [0.95, 0.92, 0.85], [0.84, 0.88, 0.82], [0.8, 0.82, 0.84], [0.92, 0.88, 0.8]];
const BRICK = [[1.0, 0.95, 0.9], [0.82, 0.72, 0.68], [1.1, 1.0, 0.85], [0.7, 0.66, 0.64]];
const LIT = { night: 0.54, dusk: 0.31 };

export function buildApartment(S, p, rnd) {
  const SNOW = (CITY?.snow || 0) > 0.5;   // winter map: white roofs and parapets (tint only, no extra geometry)
  const { H, T, F0, TO, WI, CW, CORE_W, CORE_L, DW } = K;
  const n = p.floors || 3, w = p.w, d = p.d, plat = p.style === 'plattenbau';
  const g = groundRange(S.physics, p.x, p.z, w / 2, d / 2, p.rot);
  const obj = S.obj('apt', p, g.min - 0.03);
  const pal = p.pal || (plat ? PLAT : PAL)[Math.floor(rnd() * (plat ? PLAT : PAL).length)];   // p.pal / p.brick: map-specific paint (Neonviertel)
  const brick = p.brick || BRICK[Math.floor(rnd() * BRICK.length)], plasterShop = !plat && rnd() < 0.3;      // some shop floors are plastered, not brick
  // Independent tint by address: the same building keeps its colour across restarts.
  const warmth = Math.sin(p.x*1.72 + p.z*0.48);
  const paint = p.pal ? pal : pal.map((channel,i)=>channel * (1 + [0.24,0.035,-0.21][i]*warmth));
  const R2 = mulberry32(Math.round(p.x * 131 + p.z * 17) | 0), litP = LIT[S.ctx.settings?.timeOfDay] || 0;

  // ---- local -> world axis mapping (rot is a multiple of 90 deg) for snapping to odd world coordinates
  const xIsX = Math.abs(obj.c) > 0.5, zIsX = Math.abs(obj.s) > 0.5;
  const kx = Math.sign(xIsX ? obj.c : -obj.s), ox = xIsX ? obj.x : obj.z;
  const kz = Math.sign(zIsX ? obj.s : obj.c), oz = zIsX ? obj.x : obj.z;
  const snapX = (lx) => kx * (odd(ox + kx * lx) - ox);
  const snapZ = (lz) => kz * (odd(oz + kz * lz) - oz);

  const B = {
    S, obj, rnd, n, w, d, plat,
    L: (k) => F0 + k * H,
    levelParts: Array.from({ length: n + 1 }, () => []),
    coreWall: Array.from({ length: n + 1 }, () => []),
    tiles: Array.from({ length: n + 1 }, () => []),
    groups: new Map(),
    facadePool: (k) => (plat ? 'cpanel' : k === 0 && !plasterShop ? 'cbrick' : 'cplaster'),
    facadeTint: (k) => {
      if (!plat && k === 0 && !plasterShop) return brick;
      const scale = k === 0 ? 0.68 : k === 1 ? 0.84 : k === n-1 ? 1.15 : 1;
      return paint.map(value=>value*scale);
    },
    litWindow: () => (litP && R2() < litP ? LIT_TINT(R2) : null),
    group(key, nrm) {
      let gr = B.groups.get(key);
      if (!gr) {
        const dx = nrm ? nrm[0] * obj.c + nrm[1] * obj.s : 0, dz = nrm ? -nrm[0] * obj.s + nrm[1] * obj.c : 0;
        gr = { members: [], kick: () => ({ vel: { x: dx * 1.8 + (rnd() - 0.5) * 0.4, y: -0.3, z: dz * 1.8 + (rnd() - 0.5) * 0.4 }, ang: { x: dz * 0.9, y: (rnd() - 0.5) * 0.3, z: -dx * 0.9 } }) };
        B.groups.set(key, gr);
      }
      return gr;
    },
    tileAt(k, lx, lz) {
      let best = null, bd = 1e9;
      for (const t of B.tiles[k]) {
        const dx = Math.max(t.x0 - lx, 0, lx - t.x1), dz = Math.max(t.z0 - lz, 0, lz - t.z1);
        const dd = dx * dx + dz * dz;
        if (dd < bd) { bd = dd; best = t; if (dd === 0) break; }
      }
      return best;
    },
  };

  // ---- plan
  const zc0 = -d / 2 + TO + CORE_L + CW / 2;
  let zc = snapZ(zc0);
  while (zc < zc0 - 0.01) zc += 2;
  const xw = -w / 2 + TO;
  let xaC = snapX(xw + 1.0);                                 // stair lane A axis on an odd world coordinate (nav cell centre)
  while (xaC < xw + 1.0 - 0.01) xaC += 2;
  B.zA0 = zc - CW / 2; B.xa = xaC - 1.0;
  const zA0 = B.zA0, xa = B.xa, xe = w / 2 - TO, xb0 = xa + CORE_W + WI;
  const zF0 = zc + CW / 2 + WI, zF1 = d / 2 - TO, zB1 = zA0 - WI, zB0 = -d / 2 + TO;
  const centres = (x0, x1, per) => {
    const m = Math.max(1, Math.round((x1 - x0) / per)), out = [];
    for (let i = 0; i < m; i++) {
      let c = snapX(x0 + ((i + 0.5) * (x1 - x0)) / m);
      if (out.length && c <= out[out.length - 1] + 1.9) c = out[out.length - 1] + 4;
      if (c < x1 - 1.4) out.push(c);
    }
    return out.length ? out : [snapX((x0 + x1) / 2)];
  };
  const fc = centres(xw, xe, plat ? 5.4 : 5.0), bc = centres(xb0, xe, plat ? 5.0 : 4.6);
  const bounds = (cs) => cs.slice(0, -1).map((c, i) => (c + cs[i + 1]) / 2);
  obj.info = { fc, bc, zc, n };

  // ---- foundation (indestructible ground slab; its top is the ground floor)
  const fnd = S.part(obj, { pool: 'cpanel', at: [0, (F0 - 0.3) / 2, 0], size: [w - 0.02, F0 + 0.3, d - 0.02], hp: 1e9, mat: 'concrete', tint: tint(rnd, [0.62, 0.62, 0.6], 0.05), frag: 0, kind: 'foundation' });
  S.cell(obj, [fnd], { fixed: { at: [0, (F0 - 0.3) / 2, 0], half: [w / 2, (F0 + 0.3) / 2, d / 2] } });

  // ---- floor slabs (storeys 1..n; n = roof), tiled around the stair opening
  const lines = (lo, hi, key) => {
    const ks = [lo, ...key.filter((v) => v > lo + 0.01 && v < hi - 0.01), hi], out = [lo];
    for (let i = 0; i < ks.length - 1; i++) {
      const m = Math.max(1, Math.ceil((ks[i + 1] - ks[i]) / 3.6));
      for (let j = 1; j <= m; j++) out.push(ks[i] + ((ks[i + 1] - ks[i]) * j) / m);
    }
    return out;
  };
  const xs = lines(-w / 2, w / 2, [xa, xa + CORE_W]), zs = lines(-d / 2, d / 2, [zA0 - CORE_L, zA0]);
  for (let k = 1; k <= n; k++) {
    for (let i = 0; i < xs.length - 1; i++) {
      for (let j = 0; j < zs.length - 1; j++) {
        const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1];
        const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
        if (mx > xa && mx < xa + CORE_W && mz > zA0 - CORE_L && mz < zA0) continue;      // stair opening
        const part = S.part(obj, { pool: 'cpanel', at: [mx, B.L(k) - T / 2, mz], size: [x1 - x0 - 0.01, T, z1 - z0 - 0.01], hp: 560, mat: 'concrete', tint: tint(rnd, k === n ? (SNOW ? [1.5, 1.55, 1.65] : [0.55, 0.55, 0.53]) : [0.82, 0.82, 0.8], 0.08), frag: 3, kind: 'floor' });
        S.cell(obj, [part]);
        const gr = B.group(`sl${k}|${i >> 1}|${j >> 1}`, null);
        part.group = gr; gr.members.push(part);
        B.tiles[k].push({ part, x0, x1, z0, z1 });
      }
    }
  }

  // ---- walls per storey
  B.decor = createDecor(B, Math.round(p.x * 977 + p.z * 331));
  const run = makeRunner(B);
  const winW = plat ? 1.9 : 1.35;
  const frontOps = (k, cs) => cs.map((c) => (k === 0 ? { c, ow: DW, kind: 'door' } : { c, ow: winW, kind: 'win' }));
  const mid = (a, b) => (a + b) / 2;
  for (let k = 0; k < n; k++) {
    run(k, { id: 'F', axis: 'x', fixed: d / 2 - TO / 2, from: -w / 2, to: w / 2, th: TO, ops: frontOps(k, fc), facade: true, nrm: [0, 1] });
    run(k, { id: 'B', axis: 'x', fixed: -d / 2 + TO / 2, from: -w / 2, to: w / 2, th: TO, ops: frontOps(k, bc), facade: true, nrm: [0, -1] });
    const sideOps = [{ c: zc, ow: 1.2, kind: 'win' }, { c: mid(zF0, zF1), ow: winW, kind: 'win' }];
    run(k, { id: 'W', axis: 'z', fixed: -w / 2 + TO / 2, from: zB0, to: zF1, th: TO, ops: sideOps, facade: true, nrm: [-1, 0] });
    run(k, { id: 'E', axis: 'z', fixed: w / 2 - TO / 2, from: zB0, to: zF1, th: TO, ops: [...sideOps, { c: mid(zB0, zB1), ow: 1.2, kind: 'win' }], facade: true, nrm: [1, 0] });
    // interior: corridor walls with a door per room, stairwell wall, cross walls
    run(k, { id: 'cf', axis: 'x', fixed: zc + CW / 2 + WI / 2, from: xw, to: xe, th: WI, ops: fc.map((c) => ({ c, ow: DW, kind: 'idoor' })) });
    run(k, { id: 'cb', axis: 'x', fixed: zA0 - WI / 2, from: xb0, to: xe, th: WI, ops: bc.map((c) => ({ c, ow: DW, kind: 'idoor' })) });
    run(k, { id: 'core', axis: 'z', fixed: xa + CORE_W + WI / 2, from: zB0, to: zA0, th: WI, ops: [], core: true });
    bounds(fc).forEach((x, i) => run(k, { id: 'xf' + i, axis: 'z', fixed: x, from: zF0, to: zF1, th: WI, ops: [] }));
    bounds(bc).forEach((x, i) => run(k, { id: 'xb' + i, axis: 'z', fixed: x, from: zB0, to: zB1, th: WI, ops: [] }));
  }
  buildStairs(B);

  // ---- roof parapet
  const pool = B.facadePool(1), pm = plat ? 'concrete' : 'stone', yP = B.L(n) + 0.45;
  const para = (axis, fixed, a, b) => {
    const len = b - a, m = Math.max(1, Math.ceil(len / 2.8)), sl = len / m;
    for (let i = 0; i < m; i++) {
      const c = a + (i + 0.5) * sl, at = axis === 'x' ? [c, yP, fixed] : [fixed, yP, c];
      const size = axis === 'x' ? [sl, 0.9, TO - 0.04] : [TO - 0.04, 0.9, sl];
      const part = S.part(obj, { pool, at, size, hp: 190, mat: pm, tint: tint(rnd, SNOW ? [1.45, 1.5, 1.6] : plat ? [0.9, 0.9, 0.88] : pal, 0.1), frag: 2, kind: 'parapet' });
      const t = B.tileAt(n, ...(axis === 'x' ? [c, fixed] : [fixed, c]));
      if (t) S.link(part, [t.part], 1);
      S.cell(obj, [part]);
    }
  };
  para('x', d / 2 - TO / 2, -w / 2, w / 2); para('x', -d / 2 + TO / 2, -w / 2, w / 2);
  para('z', -w / 2 + TO / 2, -d / 2 + TO, d / 2 - TO); para('z', w / 2 - TO / 2, -d / 2 + TO, d / 2 - TO);

  // ---- slabs rest on the walls beneath them (so facades / walls falling takes the floors down)
  for (let k = 1; k <= n; k++) {
    const below = B.levelParts[k - 1];
    for (const t of B.tiles[k]) {
      let sup = below.filter((q) => q.rect[1] > t.x0 - 0.35 && q.rect[0] < t.x1 + 0.35 && q.rect[3] > t.z0 - 0.35 && q.rect[2] < t.z1 + 0.35);
      if (!sup.length) {
        const cx = (t.x0 + t.x1) / 2, cz = (t.z0 + t.z1) / 2;
        sup = below.slice().sort((a, b) => Math.hypot((a.rect[0] + a.rect[1]) / 2 - cx, (a.rect[2] + a.rect[3]) / 2 - cz) - Math.hypot((b.rect[0] + b.rect[1]) / 2 - cx, (b.rect[2] + b.rect[3]) / 2 - cz)).slice(0, 2);
      }
      S.link(t.part, sup, sup.length >= 4 ? 2 : 1);
    }
  }
  addRoomProps(B, { fc, bc, zc, zF0, zF1, zB0, zB1, xa: xw, xb0, xe });
}
