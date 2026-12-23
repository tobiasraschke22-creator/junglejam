// Undergrowth of the pine forest: young spruces and shrubs. One instanced unit geometry per kind (origin on the ground, 1 m high,
// normals turned outwards and up for soft light) and one painted alpha texture each. Used by kit.js (batch kinds `jung`, `busch`).
import * as T from 'three';
import { mulberry32 } from '../../core/noise.js';
import { CLUMPS } from '../../world/leaf-clumps.js';

export const UNDER = ['jung', 'busch'];

function geometry(quads) {        // quads: [4 corners [x, y, z], 4 uvs, shade bottom, shade top]
  const pos = [], uv = [], nrm = [], col = [], idx = [];
  for (const [p, t, lo, hi] of quads) {
    const b = pos.length / 3;
    for (let i = 0; i < 4; i++) {
      const [x, y, z] = p[i], l = Math.hypot(x, y * 0.5 + 0.35, z), s = i < 2 ? lo : hi;
      pos.push(x, y, z); uv.push(...t[i]); nrm.push(x / l, (y * 0.5 + 0.35) / l, z / l); col.push(s, s, s);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new T.BufferGeometry();
  for (const [k, a, n] of [['position', pos, 3], ['normal', nrm, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
  g.setIndex(idx);
  return g;
}
const UV = [[0, 0], [1, 0], [1, 1], [0, 1]];

export function underGeometry(kind) {
  const q = [];
  const bush = kind === 'busch', w = 0.5, tilt = bush ? 0.16 : 0, d = bush ? -0.12 : 0;
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI / 3, c = Math.cos(a) * w, s = Math.sin(a) * w, tx = -Math.sin(a) * tilt, tz = Math.cos(a) * tilt;
    q.push([[[-c - tx, d, -s - tz], [c - tx, d, s - tz], [c + tx, 1, s + tz], [-c + tx, 1, -s + tz]], UV, 0.5, 1.1]);
  }
  return geometry(q);
}

function spruce(c, S, rand) {     // young spruce: loose whorls, tips bent up, light green shoots at the ends
  const line = (x, y, u, v, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke(); };
  c.lineCap = 'round';
  line(S / 2, S, S / 2, S * 0.04, '#5a4631', S * 0.014);
  for (let i = 0; i < 11; i++) {
    const k = i / 10, y = S * (0.93 - 0.86 * k);
    for (const dir of [-1, 1]) for (let twin = 0; twin < (k > 0.6 ? 1 : 2); twin++) {
      const len = S * 0.47 * (1 - k * 0.9) * (0.45 + rand() * 0.6), drop = S * (0.03 + 0.05 * (1 - k)) * (0.4 + rand()), y0 = y + rand() * S * 0.03;
      const P = (t) => [S / 2 + dir * len * t, y0 + drop * Math.sin(t * 2.4) - S * 0.035 * t * t];
      line(S / 2, y0, ...P(0.6), '#4b3f2c', 2.5);
      const m = Math.max(5, Math.round(len / S * 95));
      for (let j = 0; j < m; j++) {
        const t = (j + 0.4) / m, [x, v] = P(t), r = S * (0.017 + 0.022 * (1 - t)) * (0.7 + rand() * 0.6);
        const col = t > 0.82 ? ['#a9ab5c', '#bdb96c'][j % 2] : ['#4f5c2e', '#5f6d36', '#6e7a3f', '#434f2a', '#7f8a48'][Math.floor(rand() * 5)];
        for (const side of [-1, 1]) line(x, v, x + dir * r * (0.7 + rand() * 0.5), v + side * r * (0.5 + rand() * 0.6), col, 2 + rand() * 1.8);
      }
    }
  }
}

export function underTexture(kind) {
  const S = 256, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d'), rand = mulberry32(kind === 'jung' ? 77 : 41);
  c.fillStyle = 'rgba(72,96,48,0.004)'; c.fillRect(0, 0, S, S);         // leaf colour behind the cut-out: no dark fringe in the mip levels
  if (kind === 'jung') spruce(c, S, rand); else CLUMPS.bush(c, S, rand);
  return cv;
}
