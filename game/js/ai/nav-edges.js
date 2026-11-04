// Edge building of the navigation grid: simulated walks between the surfaces of neighbouring cells (see nav-grid.js).
// pairs() only walks the candidate pairs that can still change the result: every surface keeps the single partner with the
// smallest height difference, so candidates are tried in ascending order of |dh| and skipped once both ends have their partner
// (identical edges to trying all of them, about 5x fewer walks in the stacked storeys / stairs of Berlin).
import { K, NB, STEP, LOW, HEAD, cTop, cBot, footDist } from './nav-base.js';

/** Simulated walk from (x0,z0,h0) to (x1,z1,h1): step limits + clearance. */
export function walk(g, x0, z0, h0, x1, z1, h1, all) {
  const ph = g.ph, len = Math.hypot(x1 - x0, z1 - z0);
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, reachR = len / 2 + 0.9;
  const list = g._rel || (g._rel = []);
  list.length = 0;
  for (let q = 0; q < all.length; q++) {
    const c = all[q];
    if (!c.active) continue;
    if (footDist(c, mx, mz) <= reachR) list.push(c);   // every test below needs a collider within 0.42 m of a sample point (<= len/2 + 0.84 of the middle)
  }
  const steps = Math.max(2, Math.ceil(len / 0.5));
  let cur = h0;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    let sup = ph.heightAt(x, z);
    if (sup > cur + STEP) return false;
    for (let q = 0; q < list.length; q++) {
      const c = list[q];
      if (!c.active) continue;
      const tp = cTop(c);
      if (tp > sup && tp <= cur + STEP && footDist(c, x, z) <= 0.3) sup = tp;
    }
    if (cur - sup > 0.7) return false;                     // would drop off a ledge
    if (sup - ph.heightAt(x, z) > 1.0 && len > 0.01) {     // elevated: no ledge within one body radius beside the line
      const nx = -(z1 - z0) / len * 0.42, nz = (x1 - x0) / len * 0.42;
      for (let sd = -1; sd <= 1; sd += 2) {
        const sx2 = x + nx * sd, sz2 = z + nz * sd;
        let ss = ph.heightAt(sx2, sz2);
        for (let q = 0; q < list.length; q++) { const c = list[q]; const tp = cTop(c); if (c.active && tp > ss && tp <= cur + STEP && footDist(c, sx2, sz2) <= 0.3) ss = tp; }
        if (sup - ss > 0.9) return false;
      }
    }
    for (let q = 0; q < list.length; q++) {
      const c = list[q];
      if (!c.active || cTop(c) <= sup + LOW || cBot(c) >= sup + HEAD) continue;
      if (footDist(c, x, z) < 0.42) return false;
    }
    cur = sup;
  }
  return Math.abs(cur - h1) < 0.3;
}

const bestAB = new Int16Array(K), bestBA = new Int16Array(K);   // partner per surface (-1 none)
const dArr = new Float64Array(K * K);
const byD = (i, j) => dArr[i] - dArr[j] || i - j;                // |dh|, then scan order (k, then m)

/** Colliders near cell (ix,iz) for the walks; cached for consecutive calls on the same cell (reset by g._plc = -1). */
function cellList(g, ix, iz, a) {
  if (g._plc === a) return g._pll;
  const l = g._nearList(g.centerX(ix), g.centerX(iz), 3.8), out = g._pll || (g._pll = []);
  out.length = 0;
  for (let i = 0; i < l.length; i++) out.push(l[i]);
  g._plc = a;
  return out;
}

/**
 * Edges between cell A and its neighbours E, S, SE, NE (the opposite directions are mirrored).
 * only = 0, 2, 4 or 6 (the direction index in NB) rebuilds just that neighbour, -1 all four.
 */
export function pairs(g, ix, iz, only = -1) {
  const n = g.n, a = iz * n + ix, na = g.sn[a], e = g.edge, sh = g.sh;
  for (let dI = 0; dI < 8; dI += 2) {
    if (only >= 0 && only !== dI) continue;
    const jx = ix + NB[dI][0], jz = iz + NB[dI][1];
    if (jx < 0 || jz < 0 || jx >= n || jz >= n) continue;
    const b = jz * n + jx, nb = g.sn[b];
    for (let k = 0; k < K; k++) e[(a * K + k) * 8 + dI] = 255;
    for (let m = 0; m < K; m++) e[(b * K + m) * 8 + (dI ^ 1)] = 255;
    if (!nb || !na) continue;
    const list = cellList(g, ix, iz, a);
    let cnt = 0;
    const ord = g._ord || (g._ord = []);
    ord.length = 0;
    for (let k = 0; k < na; k++) {
      for (let m = 0; m < nb; m++) {
        const ad = Math.abs(sh[b * K + m] - sh[a * K + k]);
        if (ad > 2.2) continue;
        dArr[k * K + m] = ad; ord.push(k * K + m); cnt++;
      }
    }
    if (!cnt) continue;
    ord.sort(byD);
    bestAB.fill(-1); bestBA.fill(-1);
    for (let i = 0; i < ord.length; i++) {
      const k = (ord[i] / K) | 0, m = ord[i] - k * K;
      if (bestAB[k] >= 0 && bestBA[m] >= 0) continue;
      const A = a * K + k, B = b * K + m;
      const lo = sh[B] - sh[A] >= 0 ? A : B, hi = lo === A ? B : A;       // walk from the lower to the higher node (symmetric rule)
      if (!walk(g, g.sx[lo], g.sz[lo], sh[lo], g.sx[hi], g.sz[hi], sh[hi], list)) continue;
      if (bestAB[k] < 0) bestAB[k] = m;
      if (bestBA[m] < 0) bestBA[m] = k;
    }
    for (let k = 0; k < na; k++) if (bestAB[k] >= 0) e[(a * K + k) * 8 + dI] = bestAB[k];
    for (let m = 0; m < nb; m++) if (bestBA[m] >= 0) e[(b * K + m) * 8 + (dI ^ 1)] = bestBA[m];
  }
}
