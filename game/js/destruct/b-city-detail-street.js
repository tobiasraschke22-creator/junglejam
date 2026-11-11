// Street-level extras of the Berlin variants, part of b-city-detail.js (visual only, no colliders, existing instanced pools).
// detail keys: manholes (spacing m along every road), doorpots (0..1 chance of a plant pot beside a door), slush (winter: grey
// slush strips along the kerbs), lampsnow (snow caps on the lamp heads), tracks [[x0,z0,x1,z1]] (footprints in the snow),
// pbins [[x,z,rot]] (orange litter bins), bags [[x,z]] (rubbish bags), chalk [[x,z,rot]] (hopscotch), cafe [[x,z,rot]] (table,
// stools, sun umbrella).
import { CITY, PROPS } from '../world/layout.js';

const SNOW = [1.6, 1.65, 1.7], POT = [0.7, 0.38, 0.25], UMB = [[0.85, 0.2, 0.18], [0.95, 0.8, 0.25], [0.2, 0.45, 0.75], [0.92, 0.92, 0.88], [0.25, 0.6, 0.35]];

export function addStreetDetail(K) {
  const { H, D, R, free, c, S, low, pick } = K, LIM = (CITY.LIMIT || 114) - 4, snow = CITY.snow > 0;
  const roads = (CITY.ROADS || []).map((r) => ({ ...r, alongZ: r.x1 - r.x0 < r.z1 - r.z0 }));

  if (D.manholes && !snow) for (const r of roads) {                        // cast-iron covers: dark disc + lighter ring, every ~D.manholes m
    const L = r.alongZ ? r.z1 - r.z0 : r.x1 - r.x0, n = Math.floor(L / D.manholes), half = (r.alongZ ? r.x1 - r.x0 : r.z1 - r.z0) / 2;
    for (let i = 0; i < n; i++) {
      const t = -L / 2 + (i + 0.5) * (L / n), off = (i % 2 ? 1 : -1) * Math.min(1.9, half - 1.8);
      const x = r.alongZ ? (r.x0 + r.x1) / 2 + off : (r.x0 + r.x1) / 2 + t, z = r.alongZ ? (r.z0 + r.z1) / 2 + t : (r.z0 + r.z1) / 2 + off;
      if (Math.abs(x) > LIM || Math.abs(z) > LIM || !free(x, z) || !free(x + 0.5, z) || !free(x - 0.5, z)) continue;
      const o = H.here('manhole', x, z, 0);
      H.part(o, 'drum', 'metal', [0, 0.02, 0], [0.86, 0.02, 0.86], c([0.1, 0.1, 0.11]), { hp: 1e9 });
      H.part(o, 'drum', 'metal', [0, 0.03, 0], [0.6, 0.02, 0.6], c([0.2, 0.2, 0.21]), { hp: 1e9 });
    }
  }

  if (D.doorpots && !low) for (const o of S.objs.filter((b) => b.type === 'apt')) {   // plant pots beside the doors
    const { d } = o.p, { fc, bc } = o.info;
    for (const [cs, s] of [[fc, 1], [bc, -1]]) for (const dc of cs) for (const side of [-1, 1]) {
      if (R() > D.doorpots) continue;
      const wp = o.toWorld(dc + side * 1.25, 0, s * (d / 2 + 0.4));
      if (!free(wp.x, wp.z)) continue;
      const p = H.here('pot', wp.x, wp.z, o.yaw), big = R() < 0.4, h = big ? 0.5 : 0.34;
      H.part(p, 'cpanel', 'concrete', [0, h / 2, 0], [h * 0.9, h, h * 0.9], c(POT, 0.85 + R() * 0.3), { hp: 1e9 });
      H.part(p, 'cgreen', 'leaf', [0, h, 0], [big ? 0.7 : 0.5, big ? 0.9 : 0.5, big ? 0.7 : 0.5], c([0.8 + R() * 0.3, 1.0, 0.7]), { hp: 1e9 });
    }
  }

  if (D.slush) for (const r of roads) {                                       // grey slush ridges where the snow ploughs pushed it
    const L = r.alongZ ? r.z1 - r.z0 : r.x1 - r.x0;
    for (const s of [-1, 1]) for (let t = -L / 2 + 2; t < L / 2 - 6;) {
      const len = 3 + R() * 4, gap = 1 + R() * 5;
      const mid = t + len / 2, ex = (r.alongZ ? r.x1 - r.x0 : r.z1 - r.z0) / 2 - 0.9 - R() * 0.4;
      const x = r.alongZ ? (r.x0 + r.x1) / 2 + s * ex : (r.x0 + r.x1) / 2 + mid, z = r.alongZ ? (r.z0 + r.z1) / 2 + mid : (r.z0 + r.z1) / 2 + s * ex;
      t += len + gap;
      if (R() > D.slush || Math.abs(x) > LIM || Math.abs(z) > LIM || !free(x, z)) continue;
      const o = H.here('slush', x, z, r.alongZ ? 0 : Math.PI / 2), g = 0.95 + R() * 0.2;
      H.part(o, 'cplaster', 'plaster', [0, 0.03, 0], [0.7 + R() * 0.4, 0.06, len], c([g, g * 0.98, g * 0.95]), { hp: 1e9 });
    }
  }

  if (D.lampsnow) for (const p of PROPS.filter((q) => q.type === 'lamp')) {   // snow cap on the lamp head (head sits 1.05 m out on the arm)
    const o = H.here('lampcap', p.x, p.z, p.rot);
    H.part(o, 'cplaster', 'plaster', [1.05, 5.42, 0], [0.62, 0.07, 0.36], c(SNOW), { hp: 1e9 });
  }

  if (D.tracks) for (const [x0, z0, x1, z1] of D.tracks) {                   // two rows of footprints: dark, slightly sunken grey ovals
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 0.75), yaw = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, side = i % 2 ? 1 : -1, x = x0 + (x1 - x0) * t + Math.cos(yaw) * 0.12 * side, z = z0 + (z1 - z0) * t - Math.sin(yaw) * 0.12 * side;
      if (!free(x, z)) continue;
      const o = H.here('print', x, z, yaw + (R() - 0.5) * 0.3);
      H.part(o, 'cplaster', 'plaster', [0, 0.012, 0], [0.12, 0.012, 0.3], c([0.78, 0.8, 0.85]), { hp: 1e9 });
    }
  }

  if (D.pbins) for (const [x, z, rot] of D.pbins) {
    if (!free(x, z)) continue;
    const o = H.here('pbin2', x, z, rot);
    H.part(o, 'cmetal', 'metal', [0, 0.4, 0], [0.4, 0.8, 0.4], c([0.95, 0.38, 0.04]), { hp: 1e9 });
    H.part(o, 'cmetal', 'metal', [0, 0.82, 0], [0.44, 0.06, 0.44], c([0.15, 0.15, 0.16]), { hp: 1e9 });
    if (snow) H.part(o, 'cplaster', 'plaster', [0, 0.88, 0], [0.46, 0.06, 0.46], c(SNOW), { hp: 1e9 });
  }

  if (D.bags && !low) for (const [x, z] of D.bags) for (let i = 0; i < 4; i++) {
    const bx = x + (R() - 0.5) * 1.3, bz = z + (R() - 0.5) * 1.0;
    if (!free(bx, bz)) continue;
    const o = H.here('bag', bx, bz, R() * 6.28), w = 0.32 + R() * 0.16;
    H.part(o, 'cplaster', 'plaster', [0, w * 0.4, 0], [w, w * 0.8, w * 0.85], c([0.07, 0.07, 0.08], 0.8 + R() * 0.5), { hp: 1e9 });
    H.part(o, 'cplaster', 'plaster', [0, w * 0.85, 0], [w * 0.3, w * 0.25, w * 0.3], c([0.07, 0.07, 0.08]), { hp: 1e9 });
  }

  if (D.chalk && !low) for (const [x, z, rot] of D.chalk) {                  // hopscotch: 8 pale squares (1,2,1,2,1,2,1,2 wide) painted on the cobbles
    if (!free(x, z)) continue;
    const o = H.here('chalk', x, z, rot);
    for (let i = 0; i < 8; i++) {
      const wide = i % 3 === 1, w = wide ? 0.34 : 0.17;
      H.part(o, 'cplaster', 'plaster', [0, 0.012, i * 0.38], [w + 0.04, 0.008, 0.34], c([1.5, 1.5, 1.4]), { hp: 1e9 });
      H.part(o, 'cplaster', 'plaster', [0, 0.016, i * 0.38], [w, 0.008, 0.28], c([0.62, 0.6, 0.58]), { hp: 1e9 });
    }
  }

  if (D.cafe && !low) for (const [x, z, rot] of D.cafe) {                    // café set: round table, 4 stools, sun umbrella (no collider)
    if (!free(x, z) || !free(x + 1, z) || !free(x - 1, z) || !free(x, z + 1) || !free(x, z - 1)) continue;
    const o = H.here('cafe', x, z, rot), col = pick(UMB);
    H.part(o, 'cmetal', 'metal', [0, 0.38, 0], [0.06, 0.76, 0.06], c([0.12, 0.12, 0.13]), { hp: 1e9 });
    H.part(o, 'drum', 'metal', [0, 0.77, 0], [0.8, 0.04, 0.8], c([0.85, 0.85, 0.82]), { hp: 1e9 });
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + R() * 0.4;
      H.part(o, 'cmetal', 'metal', [Math.cos(a) * 0.62, 0.23, Math.sin(a) * 0.62], [0.34, 0.46, 0.34], c([0.15, 0.17, 0.2]), { hp: 1e9 });
    }
    H.part(o, 'cmetal', 'metal', [0.5, 1.15, 0], [0.04, 2.3, 0.04], c([0.4, 0.4, 0.42]), { hp: 1e9 });
    H.part(o, 'drum', 'plaster', [0.5, 2.3, 0], [2.1, 0.06, 2.1], c(col, 0.9 + R() * 0.2), { hp: 1e9 });
    H.part(o, 'drum', 'plaster', [0.5, 2.36, 0], [0.9, 0.12, 0.9], c(col, 1.1), { hp: 1e9 });
  }
}
