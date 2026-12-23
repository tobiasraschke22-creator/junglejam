// Leaf crowns of the baked vegetation: branch cards spread over an ellipsoid. Two of three cards lie on the surface (closed crown), the third stands
// out of it (ragged outline). Normals point away from the crown centre and the colour darkens towards the core and the underside: round shading.
import { cellUV } from './leafatlas.js';

const TAU = Math.PI * 2, GOLD = 2.39996;
const UVC = {};

/** o: { n cards, size half width of a card (m), tint [r, g, b], sway, flat 0..1 (cut away the underside), dark (light at the bottom, 0..1) } */
export function crown(b, cell, cx, cy, cz, rx, ry, rng, o) {
  const [u0, v0, u1, v1] = (UVC[cell] ??= cellUV(cell)), n = o.n, dark = o.dark ?? 0.5, spin = rng() * TAU, low = -1 + (o.flat ?? 0.25) * 1.2;
  for (let i = 0; i < n; i++) {
    const h = 1 - ((i + 0.5) / n) * (1 - low), a = spin + i * GOLD + rng() * 0.5, q = Math.sqrt(Math.max(0, 1 - h * h)), k = 0.62 + rng() * 0.3;
    const d = [Math.cos(a) * q, h, Math.sin(a) * q], p = [cx + d[0] * rx * k, cy + d[1] * ry * k, cz + d[2] * rx * k];
    // card axes: t = sideways tangent, s = the other one; every third card is turned out of the surface
    let t = [-Math.sin(a), 0, Math.cos(a)], s = [d[1] * t[2] - d[2] * t[1], d[2] * t[0] - d[0] * t[2], d[0] * t[1] - d[1] * t[0]];
    if (i % 3 === 2) s = d;
    const roll = rng() * TAU, cr = Math.cos(roll), sr = Math.sin(roll), tilt = (rng() - 0.5) * 0.55, z = o.size * (0.8 + rng() * 0.45), ids = [];
    const ax = [0, 1, 2].map((j) => t[j] * cr + s[j] * sr + d[j] * tilt), ay = [0, 1, 2].map((j) => s[j] * cr - t[j] * sr - d[j] * tilt * 0.6);
    const shade = 0.9 + rng() * 0.2;
    for (const [e, f, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) {
      const x = p[0] + (ax[0] * e + ay[0] * f) * z, y = p[1] + (ax[1] * e + ay[1] * f) * z, w = p[2] + (ax[2] * e + ay[2] * f) * z;
      const nx = (x - cx) / rx, ny = (y - cy) / ry + 0.25, nz = (w - cz) / rx, l = Math.hypot(nx, ny, nz) || 1;
      const c = shade * (dark + (1.12 - dark) * Math.min(1, Math.max(0, (y - cy) / ry * 0.42 + 0.3 + l * 0.28)));
      ids.push(b.v(x, y, w, nx / l, ny / l, nz / l, u, v, o.tint[0] * c, o.tint[1] * c, o.tint[2] * c, o.sway * (0.5 + 0.5 * Math.min(1, l))));
    }
    b.quad(ids[0], ids[1], ids[2], ids[3]);
  }
}
