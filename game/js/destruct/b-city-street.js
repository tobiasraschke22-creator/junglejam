// Berlin street furniture: parked cars (burn out, can be flipped by blasts), street lamps, traffic lights, bollards,
// bus stops, kiosks, benches, planters with trees, a world-clock monument, a fountain, U-Bahn entrances, scaffolding.
import * as THREE from 'three';
import { groundRange, tint } from './util.js';
import { buildCar } from './b-city-car.js';
import { buildExtraProp } from './b-city-extra.js';
import { CITY } from '../world/layout.js';

const rgb = (hex) => { const c = new THREE.Color(hex); return { r: c.r, g: c.g, b: c.b }; };
const GREY = [0.55, 0.57, 0.6];

function helpers(S, rnd, obj) {
  const part = (pool, at, size, hp, mat, base, o = {}) => S.part(obj, { pool, at, size, hp, mat, tint: Array.isArray(base) ? tint(rnd, base, 0.08) : base, frag: o.frag ?? 1, rot: o.rot, kind: o.kind || '' });
  const cell = (parts, o) => S.cell(obj, Array.isArray(parts) ? parts : [parts], o);
  return { part, cell };
}
const glowK = (S) => ({ night: 3.2, dusk: 1.7 }[S.ctx.settings?.timeOfDay] || 0.3);

function lamp(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, 0.3, 0.3, 0);
  const obj = S.obj('lamp', p, g.min - 0.02), { part, cell } = helpers(S, rnd, obj);
  const pole = part('cmetal', [0, 2.7, 0], [0.16, 5.4, 0.16], 170, 'metal', [0.16, 0.2, 0.18], { frag: 0, kind: 'pole' });
  cell(pole, { material: 'metal' });
  const arm = part('cmetal', [0.55, 5.4, 0], [1.1, 0.09, 0.09], 60, 'metal', [0.16, 0.2, 0.18], { frag: 0 });
  S.link(arm, [pole], 1);
  const k = glowK(S);
  const head = part('cglow', [1.05, 5.33, 0], [0.55, 0.1, 0.3], 30, 'metal', { r: 1.0 * k, g: 0.86 * k, b: 0.62 * k }, { frag: 0 });
  S.link(head, [pole], 1);
}

function tlight(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, 0.3, 0.3, 0);
  const obj = S.obj('tlight', p, g.min - 0.02), { part, cell } = helpers(S, rnd, obj);
  const pole = part('cmetal', [0, 1.9, 0], [0.13, 3.8, 0.13], 150, 'metal', [0.12, 0.12, 0.13], { frag: 0 });
  cell(pole, { material: 'metal' });
  const head = part('cmetal', [0, 3.5, 0.18], [0.3, 0.9, 0.22], 50, 'metal', [0.08, 0.08, 0.08], { frag: 0 });
  S.link(head, [pole], 1);
  const l = glowK(S) * 0.5 + 0.25;
  [[0.28, { r: 1 * l, g: 0.1 * l, b: 0.08 * l }], [0, { r: 0.3 * l, g: 0.22 * l, b: 0.02 * l }], [-0.28, { r: 0.05 * l, g: 0.6 * l, b: 0.2 * l }]].forEach(([dy, c]) => {
    const lt = part('cglow', [0, 3.5 + dy, 0.31], [0.14, 0.14, 0.04], 10, 'metal', c, { frag: 0 });
    S.link(lt, [pole], 1);
  });
}

function bollard(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, 0.2, 0.2, 0);
  const obj = S.obj('bollard', p, g.min - 0.02), { part, cell } = helpers(S, rnd, obj);
  const post = part('cmetal', [0, 0.45, 0], [0.22, 0.9, 0.22], 160, 'metal', [0.3, 0.32, 0.36], { frag: 0 });
  cell(post, { material: 'metal' });
  if (CITY?.snow) { const sn = part('cpanel', [0, 0.95, 0], [0.3, 0.1, 0.3], 20, 'concrete', { r: 1.6, g: 1.65, b: 1.7 }, { frag: 0 }); sn.phys = false; S.link(sn, [post], 1); }   // winter: snow cap
}

function bench(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, 0.9, 0.3, p.rot);
  const obj = S.obj('bench', p, g.min - 0.02), { part, cell } = helpers(S, rnd, obj);
  const legs = [-0.75, 0.75].map((x) => part('cmetal', [x, 0.22, 0], [0.08, 0.44, 0.4], 80, 'metal', [0.1, 0.1, 0.12], { frag: 0 }));
  const seat = part('wood', [0, 0.46, 0], [1.8, 0.07, 0.42], 55, 'wood', [0.75, 0.6, 0.42], { frag: 2 });
  const back = part('wood', [0, 0.78, -0.2], [1.8, 0.36, 0.05], 45, 'wood', [0.75, 0.6, 0.42], { frag: 2 });
  S.link(seat, legs, 1); S.link(back, legs, 1);
  legs.forEach((l) => cell(l, { material: 'metal' })); cell(seat, { material: 'wood' }); cell(back, { material: 'wood' });
  if (CITY?.snow) for (const [at, size, par] of [[[0, 0.51, 0], [1.8, 0.07, 0.42], seat], [[0, 0.98, -0.2], [1.8, 0.07, 0.07], back]]) {   // winter: snow on seat and backrest
    const sn = part('cpanel', at, size, 20, 'concrete', { r: 1.6, g: 1.65, b: 1.7 }, { frag: 0 }); sn.phys = false; S.link(sn, [par], 1);
  }
}

function planter(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, 0.8, 0.8, 0);
  const obj = S.obj('planter', p, g.min - 0.02), { part, cell } = helpers(S, rnd, obj);
  const box = part('cpanel', [0, 0.28, 0], [1.5, 0.56, 1.5], 320, 'concrete', [0.85, 0.85, 0.82], { frag: 2 });
  cell(box);
  const trunk = part('trunk', [0, 2.2, 0], [0.3, 3.3, 0.3], 140, 'wood', [0.8, 0.75, 0.7], { frag: 2, kind: 'trunk' });
  S.link(trunk, [box], 1); cell(trunk, { material: 'wood' });
  const r = 2.4 + rnd() * 0.8, hgt = 2.2 + rnd() * 0.6;
  const crown = part('cleaf', [0, 3.9 + hgt / 2 - 1.1, 0], [r, hgt, r], 50, 'leaf', CITY?.snow ? [3.1, 2.4, 6.2] : [0.9 + rnd() * 0.3, 1, 0.85], { frag: 0, kind: 'crown' });   // winter: frosted crowns
  S.link(crown, [trunk], 1);
}

function busstop(S, p, rnd) {
  const g = groundRange(S.physics, p.x, p.z, 1.6, 0.9, p.rot);
  const obj = S.obj('busstop', p, g.min - 0.02), { part, cell } = helpers(S, rnd, obj);
  const posts = [-1.35, 1.35].map((x) => part('cmetal', [x, 1.25, 0.6], [0.1, 2.5, 0.1], 120, 'metal', [0.25, 0.28, 0.3], { frag: 0 }));
  posts.forEach((q) => cell(q, { material: 'metal' }));
  const roof = part('cmetal', [0, 2.55, 0.3], [3.0, 0.1, 1.4], 90, 'metal', [0.3, 0.33, 0.35], { frag: 0 });
  S.link(roof, posts, 1); cell(roof, { material: 'metal' });
  const glass = part('cglass', [0, 1.3, -0.25], [2.7, 1.5, 0.04], 8, 'glass', [0.9, 1, 1], { frag: 2 });
  cell(glass, { material: 'wood' });
  const seat = part('cmetal', [0, 0.45, -0.05], [2.2, 0.08, 0.4], 70, 'metal', [0.2, 0.22, 0.25], { frag: 0 });
  cell(seat, { material: 'metal' });
}

function kiosk(S, p, rnd) {
  const w = 3.2, d = 2.4, h = 2.5;
  const g = groundRange(S.physics, p.x, p.z, w / 2, d / 2, p.rot);
  const obj = S.obj('kiosk', p, g.min - 0.02), { part, cell } = helpers(S, rnd, obj);
  const col = [[0.2, 0.5, 0.35], [0.7, 0.2, 0.18], [0.2, 0.35, 0.6]][Math.floor(rnd() * 3)];
  const walls = [];
  const W = (at, size, kind) => { const q = part('cmetal', at, size, 200, 'metal', col, { frag: 1, kind }); cell(q, { material: 'metal' }); walls.push(q); return q; };
  W([0, h / 2, -d / 2 + 0.06], [w, h, 0.12]);
  W([-w / 2 + 0.06, h / 2, 0], [0.12, h, d - 0.24]); W([w / 2 - 0.06, h / 2, 0], [0.12, h, d - 0.24]);
  const sill = W([0, 0.45, d / 2 - 0.06], [w, 0.9, 0.12]);
  const lint = W([0, h - 0.3, d / 2 - 0.06], [w, 0.6, 0.12]);
  const pane = part('cglass', [0, 1.35, d / 2 - 0.06], [w - 0.3, 1.2, 0.04], 8, 'glass', [0.9, 1, 1], { frag: 2 });
  cell(pane, { material: 'wood' });
  void sill; void lint;
  const roof = part('cmetal', [0, h + 0.07, 0], [w + 0.4, 0.14, d + 0.4], 150, 'metal', [col[0] * 0.7, col[1] * 0.7, col[2] * 0.7], { frag: 1 });
  S.link(roof, walls, 2); cell(roof, { material: 'metal' });
}

function monument(S, p, rnd) {
  const obj = S.obj('monument', p, groundRange(S.physics, p.x, p.z, 2, 2, 0).min - 0.02), { part, cell } = helpers(S, rnd, obj);
  const base = part('drum', [0, 0.3, 0], [4.6, 0.6, 4.6], 900, 'stone', [0.9, 0.88, 0.85], { frag: 3 });
  const base2 = part('drum', [0, 0.75, 0], [3.0, 0.3, 3.0], 700, 'stone', [0.95, 0.93, 0.9], { frag: 3 });
  const col = part('drum', [0, 2.4, 0], [1.1, 3.0, 1.1], 520, 'stone', [0.85, 0.85, 0.88], { frag: 3 });
  const top = part('drum', [0, 4.15, 0], [3.2, 0.6, 3.2], 360, 'stone', [0.7, 0.74, 0.8], { frag: 3 });
  const cap = part('cmetal', [0, 4.7, 0], [0.8, 0.5, 0.8], 120, 'metal', [0.6, 0.55, 0.3], { frag: 1 });
  S.link(base2, [base], 1); S.link(col, [base2], 1); S.link(top, [col], 1); S.link(cap, [top], 1);
  cell(base, { cyl: { x: p.x, z: p.z, y0: obj.y, y1: obj.y + 0.6, r: 2.3 }, material: 'stone' });
  cell(base2, { cyl: { x: p.x, z: p.z, y0: obj.y + 0.6, y1: obj.y + 0.9, r: 1.5 }, material: 'stone' });
  cell(col, { cyl: { x: p.x, z: p.z, y0: obj.y + 0.9, y1: obj.y + 3.9, r: 0.55 }, material: 'stone' });
  cell(top, { cyl: { x: p.x, z: p.z, y0: obj.y + 3.85, y1: obj.y + 4.45, r: 1.6 }, material: 'stone' });
  cell(cap, { material: 'metal' });
}

function fountain(S, p, rnd) {
  const R = 5, n = 16;
  const obj = S.obj('fountain', p, groundRange(S.physics, p.x, p.z, R, R, 0).min - 0.02), { part, cell } = helpers(S, rnd, obj);
  const ring = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, len = (2 * Math.PI * R) / n * 1.04;
    const q = part('cpanel', [Math.cos(a) * R, 0.38, -Math.sin(a) * R], [len, 0.76, 0.7], 420, 'concrete', [0.9, 0.9, 0.88], { rot: [0, a + Math.PI / 2, 0], frag: 3 });
    cell(q); ring.push(q);
  }
  part('drum', [0, 0.22, 0], [R * 2 - 0.9, 0.05, R * 2 - 0.9], 1e9, 'stone', [0.38, 0.55, 0.62], { frag: 0 });
  const ped = part('drum', [0, 1.3, 0], [1.0, 2.2, 1.0], 380, 'stone', [0.88, 0.88, 0.9], { frag: 3 });
  const bowl = part('drum', [0, 2.55, 0], [3.0, 0.45, 3.0], 320, 'stone', [0.9, 0.9, 0.92], { frag: 3 });
  S.link(bowl, [ped], 1);
  cell(ped, { cyl: { x: p.x, z: p.z, y0: obj.y + 0.2, y1: obj.y + 2.3, r: 0.5 }, material: 'stone' });
  cell(bowl, { cyl: { x: p.x, z: p.z, y0: obj.y + 2.3, y1: obj.y + 2.8, r: 1.5 }, material: 'stone' });
}

/** U-Bahn: sign pylon at the ramp head, a roofed station hall (3 walls + roof) over the sunken pad. */
function ubahn(S, p, rnd) {
  const dir = Math.cos(p.rot) >= 0 ? 1 : -1;
  const hall = { x: p.x, z: p.z + dir * 11.6, rot: 0 };
  const gp = groundRange(S.physics, hall.x, hall.z, 2.6, 3.4, 0);
  const obj = S.obj('ubahn', hall, gp.min - 0.02), { part, cell } = helpers(S, rnd, obj);
  const hH = 3.3, L = 7.0, Wd = 5.8;
  const walls = [];
  const wall = (at, size) => { const q = part('cpanel', at, size, 640, 'concrete', [0.8, 0.8, 0.78], { frag: 3 }); cell(q); walls.push(q); return q; };
  wall([-Wd / 2 + 0.2, hH / 2, 0], [0.4, hH, L]); wall([Wd / 2 - 0.2, hH / 2, 0], [0.4, hH, L]);
  wall([0, hH / 2, dir * (L / 2 + 0.2)], [Wd, hH, 0.4]);
  const roof = part('cpanel', [0, hH + 0.2, dir * 0.2], [Wd + 0.4, 0.4, L + 0.8], 700, 'concrete', [0.6, 0.6, 0.58], { frag: 3 });
  S.link(roof, walls, 2); cell(roof);
  // blue "U" sign + white bar on a pole at the ramp head
  const head = { x: p.x, z: p.z - dir * 1.2, rot: 0 };
  const o2 = S.obj('ubahn', head, groundRange(S.physics, head.x, head.z, 0.5, 0.5, 0).min - 0.02), h2 = helpers(S, rnd, o2);
  const pole = h2.part('cmetal', [0, 1.7, 0], [0.12, 3.4, 0.12], 140, 'metal', [0.2, 0.22, 0.25], { frag: 0 });
  h2.cell(pole, { material: 'metal' });
  const sg = h2.part('cmetal', [0, 3.6, 0], [0.9, 0.9, 0.12], 60, 'metal', rgb(0x0b4fa8), { frag: 0 });
  const bar = h2.part('cglow', [0, 3.6, 0.07], [0.5, 0.5, 0.03], 20, 'metal', { r: 0.9, g: 0.95, b: 1.0 }, { frag: 0 });
  S.link(sg, [pole], 1); S.link(bar, [pole], 1);
}

function scaffold(S, p, rnd) {
  const bays = p.w / 2, lifts = p.h;
  const g = groundRange(S.physics, p.x, p.z, p.w / 2, 0.7, p.rot);
  const obj = S.obj('scaffold', p, g.min - 0.02), { part, cell } = helpers(S, rnd, obj);
  const poles = [[], []];
  for (let r = 0; r < 2; r++) for (let i = 0; i <= bays; i++) {
    const q = part('cmetal', [-p.w / 2 + i * 2, lifts, -0.5 + r], [0.08, lifts * 2 + 0.4, 0.08], 130, 'metal', [0.55, 0.58, 0.6], { frag: 0, kind: 'pole' });
    cell(q, { material: 'metal' }); poles[r].push(q);
  }
  const all = [...poles[0], ...poles[1]];
  for (let l = 1; l <= lifts; l++) {
    const y = l * 2;
    for (let r = 0; r < 2; r++) {
      const led = part('cmetal', [0, y, -0.5 + r], [p.w, 0.07, 0.07], 80, 'metal', [0.6, 0.62, 0.64], { frag: 0 });
      S.link(led, poles[r], 2); cell(led, { material: 'metal' });
    }
    for (let i = 0; i < bays; i++) {
      const pl = part('wood', [-p.w / 2 + i * 2 + 1, y + 0.06, 0], [1.96, 0.05, 1.0], 60, 'wood', [0.78, 0.66, 0.5], { frag: 2 });
      S.link(pl, [poles[0][i], poles[0][i + 1], poles[1][i], poles[1][i + 1]], 2); cell(pl, { material: 'wood' });
    }
  }
  void all;
}

export function buildCityProp(S, p, rnd) {
  switch (p.type) {
    case 'car': buildCar(S, p, rnd); break;
    case 'lamp': lamp(S, p, rnd); break;
    case 'tlight': tlight(S, p, rnd); break;
    case 'bollard': bollard(S, p, rnd); break;
    case 'bench': bench(S, p, rnd); break;
    case 'planter': planter(S, p, rnd); break;
    case 'busstop': busstop(S, p, rnd); break;
    case 'kiosk': kiosk(S, p, rnd); break;
    case 'monument': monument(S, p, rnd); break;
    case 'fountain': fountain(S, p, rnd); break;
    case 'ubahn': ubahn(S, p, rnd); break;
    case 'scaffold': scaffold(S, p, rnd); break;
    default: return buildExtraProp(S, p, rnd);
  }
  return true;
}
export { GREY };
