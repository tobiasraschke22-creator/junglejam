// Construction-site props (map berlin-site): half-built block (columns, slabs, stairs), shipping container stack,
// site fence, concrete pipes, portable toilet, crane (b-city-crane.js).
import { kit } from './b-city-kit.js';
import { crane } from './b-city-crane.js';

const CON = [[0.8, 0.2, 0.15], [0.15, 0.35, 0.65], [0.85, 0.65, 0.1], [0.2, 0.5, 0.3], [0.6, 0.6, 0.62]];
const CONC = [0.74, 0.74, 0.72];

/** Shell construction: columns + floor slabs for p.n storeys, partial brick walls, an outside stair on the +x side. */
function rohbau(S, p, rnd) {
  const w = p.w || 16, d = p.d || 10, n = p.n || 2, H = 3.2, T = 0.28, Y0 = 0.25;
  const { obj, part, cell, solid, link } = kit(S, p, rnd, 'rohbau', w / 2 + 2, d / 2);
  solid('cpanel', [0, (Y0 - 0.3) / 2, 0], [w, Y0 + 0.3, d], 1e9, 'concrete', [0.6, 0.6, 0.58], { frag: 0, kind: 'foundation' });
  const nx = Math.max(3, Math.round(w / 4.5) + 1), nz = 3, xs = [], zs = [];
  for (let i = 0; i < nx; i++) xs.push(-w / 2 + 0.4 + ((w - 0.8) * i) / (nx - 1));
  for (let j = 0; j < nz; j++) zs.push(-d / 2 + 0.4 + ((d - 0.8) * j) / (nz - 1));
  const cols = [];                                                   // cols[k][i][j]
  const slabs = [];
  for (let k = 0; k < n; k++) {
    cols[k] = xs.map((x, i) => zs.map((z, j) => {
      const c = solid('cpanel', [x, Y0 + k * H + (H - T) / 2, z], [0.5, H - T, 0.5], 420, 'concrete', CONC, { frag: 3 });
      return c;
    }));
    const L = Y0 + (k + 1) * H;
    slabs[k] = [];
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < nz - 1; j++) {
      const x0 = xs[i] - 0.25, x1 = xs[i + 1] + 0.25, z0 = zs[j] - 0.25, z1 = zs[j + 1] + 0.25;
      const s = solid('cpanel', [(x0 + x1) / 2, L - T / 2, (z0 + z1) / 2], [x1 - x0 - 0.02, T, z1 - z0 - 0.02], 360, 'concrete', [0.8, 0.8, 0.78], { frag: 3, kind: 'floor' });
      link(s, [cols[k][i][j], cols[k][i + 1][j], cols[k][i][j + 1], cols[k][i + 1][j + 1]], 2);
      slabs[k].push(s);
    }
  }
  for (let k = 0; k < n; k++) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {   // each storey's columns carry the slab above them
    if (k + 1 < n) link(cols[k + 1][i][j], [slabs[k][Math.min(i, nx - 2) * (nz - 1) + Math.min(j, nz - 2)], cols[k][i][j]], 1);
  }
  for (let i = 0; i < nx - 1; i += 1) {                              // half-high brick wall on the back (-z) side + two door-high panels
    const x = (xs[i] + xs[i + 1]) / 2, len = xs[i + 1] - xs[i] - 0.5;
    if (i % 3 !== 1) link(solid('cbrick', [x, Y0 + 0.6, -d / 2 + 0.2], [len, 1.2, 0.25], 200, 'brick', [1, 0.95, 0.9], { frag: 3 }), [cols[0][i][0]], 1);
  }
  for (const j of [1]) link(solid('cpanel', [xs[nx - 1] - 0.4, Y0 + 1.3, (zs[j] + zs[j + 1]) / 2], [0.2, 2.6, zs[j + 1] - zs[j] - 0.5], 260, 'concrete', CONC, { frag: 3 }), [cols[0][nx - 1][j]], 1);
  // outside stair on the +x side: flight 1 (+z) to storey 1, landing, flight 2 (+z) to storey 2
  if (n >= 1) {
    const sw = 1.5, sx = w / 2 + sw / 2 + 0.02, rise = 0.2, run = 0.28, cnt = Math.round(H / rise);
    for (let f = 0; f < Math.min(n, 2); f++) {
      const zStart = -d / 2 - 1 + f * (cnt * run + 1.6);
      for (let i = 0; i < cnt; i++) {
        const top = Y0 + f * H + (i + 1) * rise;
        solid('cpanel', [sx, top - 0.125, zStart + (i + 0.5) * run], [sw, 0.25, run + 0.02], 300, 'concrete', [0.85, 0.85, 0.83], { frag: 2, kind: 'step' });
      }
      const zl = zStart + cnt * run;
      solid('cpanel', [sx, Y0 + (f + 1) * H - T / 2, zl + 0.8], [sw, T, 1.6], 400, 'concrete', [0.85, 0.85, 0.83], { frag: 3 });
    }
  }
  void obj; void part; void cell;
}

function container(S, p, rnd) {
  const stack = p.stack || 1, { solid, link } = kit(S, p, rnd, 'container', 3.2, 1.4);
  let below = null;
  for (let i = 0; i < stack; i++) {
    const c = CON[Math.floor(rnd() * CON.length)], q = solid('cmetal', [0, 1.3 + i * 2.6, 0], [6.0, 2.55, 2.4], 450, 'metal', c, { frag: 1 });
    if (below) link(q, [below], 1);
    below = q;
  }
}

/** Site fence: p.len along local x in ~5 m panels (frame + translucent mesh panel). */
function sitefence(S, p, rnd) {
  const len = p.len || 10, m = Math.max(1, Math.round(len / 5)), sl = len / m, { part, solid, link } = kit(S, p, rnd, 'sitefence', len / 2, 0.4);
  for (let i = 0; i <= m; i++) {
    const x = -len / 2 + i * sl;
    part('cpanel', [x, 0.1, 0], [0.5, 0.2, 0.6], 400, 'concrete', CONC, { frag: 2 });
    part('cmetal', [x, 1.0, 0], [0.07, 2.0, 0.07], 60, 'metal', [0.55, 0.57, 0.6], { frag: 0 });
  }
  for (let i = 0; i < m; i++) {
    const x = -len / 2 + (i + 0.5) * sl, pane = solid('cglass', [x, 1.05, 0], [sl - 0.1, 1.7, 0.04], 25, 'glass', [0.55, 0.62, 0.6], { frag: 1, cellMat: 'wood' });
    link(part('cmetal', [x, 1.95, 0], [sl, 0.06, 0.06], 40, 'metal', [0.55, 0.57, 0.6], { frag: 0 }), [pane], 1);
  }
}

function pipes(S, p, rnd) {
  const { part, solid } = kit(S, p, rnd, 'pipes', 2.2, 1.2), D = 0.9, L = 4.0;
  for (const [x, y, z] of [[0, D / 2, -0.55], [0, D / 2, 0.55], [0, D / 2 + 0.78, 0]]) solid('drum', [x, y, z], [D, L, D], 260, 'concrete', [0.7, 0.7, 0.68], { frag: 3, rot: [0, 0, Math.PI / 2] });
  void part;
}

function toilet(S, p, rnd) {
  const { part, solid } = kit(S, p, rnd, 'toilet', 0.7, 0.7);
  solid('cmetal', [0, 1.1, 0], [1.2, 2.2, 1.2], 160, 'metal', [0.2, 0.45, 0.8], { frag: 1 });
  part('cmetal', [0, 2.25, 0], [1.3, 0.1, 1.3], 60, 'metal', [0.9, 0.9, 0.92], { frag: 0 });
  part('cmetal', [0, 1.0, 0.61], [0.8, 1.7, 0.03], 40, 'metal', [0.9, 0.9, 0.92], { frag: 0 });
}

export const SITE_PROPS = { rohbau, container, sitefence, pipes, toilet, crane };
