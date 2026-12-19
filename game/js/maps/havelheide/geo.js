// Havelheide geometry helpers (pure functions, no state): the river as x(z) (Hermite through control points), smooth polylines
// (Catmull-Rom), nearest point / distance on a polyline, rotated-ellipse distance.

/** x(z) of a river that is single-valued in z: cubic Hermite through pts [[x, z], ...] (z strictly increasing), flat extension at the ends. */
export function riverFn(pts) {
  const n = pts.length, zs = pts.map((p) => p[1]), xs = pts.map((p) => p[0]);
  const m = xs.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return (xs[b] - xs[a]) / (zs[b] - zs[a]); });
  let last = 0;
  return (z) => {
    if (z <= zs[0]) return xs[0];
    if (z >= zs[n - 1]) return xs[n - 1];
    let i = last;
    if (z < zs[i] || z >= zs[i + 1]) { i = 0; while (zs[i + 1] <= z) i++; last = i; }
    const h = zs[i + 1] - zs[i], t = (z - zs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * xs[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * xs[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/** Smooth dense polyline through pts [[x, z], ...] (Catmull-Rom, `n` points per segment). */
export function smoothLine(pts, n = 8) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Nearest point of a polyline to (x, z): { d, x, z, t (arc length fraction 0..1), i (segment) }; `cum` = cumulative lengths from lineLengths(). */
export function nearestOn(line, cum, x, z, out = {}) {
  let best = Infinity, bi = 0, bt = 0;
  for (let i = 0; i < line.length - 1; i++) {
    const ax = line[i][0], az = line[i][1], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const qx = ax + dx * t - x, qz = az + dz * t - z, d = qx * qx + qz * qz;
    if (d < best) { best = d; bi = i; bt = t; }
  }
  const a = line[bi], b = line[bi + 1], len = cum[cum.length - 1];
  out.d = Math.sqrt(best); out.i = bi;
  out.x = a[0] + (b[0] - a[0]) * bt; out.z = a[1] + (b[1] - a[1]) * bt;
  out.t = (cum[bi] + (cum[bi + 1] - cum[bi]) * bt) / len;
  return out;
}

/** Cumulative arc lengths of a polyline. */
export function lineLengths(line) {
  const c = [0];
  for (let i = 1; i < line.length; i++) c.push(c[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return c;
}

/** Normalised distance of (x, z) to the rotated ellipse L = { x, z, rx, ry, rot }: < 1 inside, 1 on the shore. */
export function ellipseE(L, x, z) {
  const dx = x - L.x, dz = z - L.z, c = L.cos, s = L.sin;
  const ex = (dx * c + dz * s) / L.rx, ey = (-dx * s + dz * c) / L.ry;
  return Math.sqrt(ex * ex + ey * ey);
}
