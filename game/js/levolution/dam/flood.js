// The flood of the dam event. The water surface of row j (every ~4 m along the valley path) rises from the valley floor
// ("thalweg") T[j] to T[j] + rise; the wave runs downstream (front delay). Everything is derived from the rows:
//   surfaceAt(x, z) -> water height (or -Infinity outside the valley) via a 1 m lookup raster of the ribbon
//   blockAt(x, z, feetY) -> depth in m if the water is DEEP there (>= flood.deep) and the feet are not above it, else 0
// physics hooks (core/physics*.js): ph.flood = this api -> inWater, deep water refuses movement, nav sees deep water as steep.
import { createFloodMesh } from './flood-mesh.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Points every `step` m along the polyline: position, arc length s and the unit normal (nx, nz). */
function resample(path, step) {
  const cum = [0];
  for (let k = 1; k < path.length; k++) cum.push(cum[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));
  const total = cum[cum.length - 1], out = [];
  let k = 1;
  for (let d = 0; d <= total + 1e-6; d += step) {
    while (k < path.length - 1 && cum[k] < d) k++;
    const t = clamp((d - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1), 0, 1);
    out.push({ x: path[k - 1][0] + (path[k][0] - path[k - 1][0]) * t, z: path[k - 1][1] + (path[k][1] - path[k - 1][1]) * t, s: d });
  }
  for (let j = 0; j < out.length; j++) {
    const a = out[Math.max(0, j - 1)], b = out[Math.min(out.length - 1, j + 1)];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
    out[j].nx = -tz / l; out[j].nz = tx / l;
  }
  return out;
}

export function createFlood(ctx, cfg) {
  const ph = ctx.physics, F = cfg.flood, W = cfg.valley.halfWidth;
  const rows = resample(cfg.valley.path, F.rowStep), n = rows.length, total = rows[n - 1].s || 1;
  const nc = Math.round(W / F.crossStep) * 2 + 1, mid = (nc - 1) / 2;
  const mesh = createFloodMesh(ctx, rows, nc, F.crossStep);

  // valley floor of every row (lowest ground across the valley), smoothed
  const T = new Float32Array(n), Y = new Float32Array(n);
  for (let j = 0; j < n; j++) {
    let m = Infinity;
    for (let i = 0; i < nc; i++) { const o = (i - mid) * F.crossStep; m = Math.min(m, ph.heightAt(rows[j].x + rows[j].nx * o, rows[j].z + rows[j].nz * o)); }
    T[j] = m;
  }
  for (let pass = 0; pass < 2; pass++) { const c = T.slice(); for (let j = 1; j < n - 1; j++) T[j] = (c[j - 1] + 2 * c[j] + c[j + 1]) / 4; }
  Y.set(T);
  const Ylast = Y.slice();                        // surface the navigation grid was last told about

  // 1 m lookup raster: cell -> fractional row index (or -1 outside the valley ribbon)
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const r of rows) { minX = Math.min(minX, r.x - W); maxX = Math.max(maxX, r.x + W); minZ = Math.min(minZ, r.z - W); maxZ = Math.max(maxZ, r.z + W); }
  minX = Math.floor(minX) - 1; minZ = Math.floor(minZ) - 1;
  const gw = Math.ceil(maxX - minX) + 2, gh = Math.ceil(maxZ - minZ) + 2, grid = new Float32Array(gw * gh).fill(-1);
  for (let j = 0; j < n - 1; j++) {
    const a = rows[j], b = rows[j + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
    for (let u = 0; u < 1; u += 0.5 / Math.max(1, len)) {
      const cx = a.x + (b.x - a.x) * u, cz = a.z + (b.z - a.z) * u;
      const nx = a.nx + (b.nx - a.nx) * u, nz = a.nz + (b.nz - a.nz) * u;
      for (let o = -W; o <= W; o += 0.5) {
        const ix = Math.floor(cx + nx * o - minX), iz = Math.floor(cz + nz * o - minZ);
        if (ix >= 0 && iz >= 0 && ix < gw && iz < gh) { const c = iz * gw + ix; if (grid[c] < 0) grid[c] = j + u; }
      }
    }
  }
  const bounds = { minX, minZ, maxX: minX + gw, maxZ: minZ + gh };

  let started = false, active = false, time = 0, done = false, meshT = 0, navT = -1e9, level = 0;

  const surfaceAt = (x, z) => {
    const ix = Math.floor(x - minX), iz = Math.floor(z - minZ);
    if (ix < 0 || iz < 0 || ix >= gw || iz >= gh) return -Infinity;
    const f = grid[iz * gw + ix];
    if (f < 0) return -Infinity;
    const j = Math.min(n - 2, f | 0);
    return Y[j] + (Y[j + 1] - Y[j]) * (f - j);
  };
  const depthAt = (x, z) => { const s = surfaceAt(x, z); return s === -Infinity ? 0 : Math.max(0, s - ph.heightAt(x, z)); };
  const api = {
    get active() { return active; },
    surfaceAt, depthAt,
    deepAt: (x, z) => depthAt(x, z) >= F.deep,
    blockAt(x, z, feetY) {
      const s = surfaceAt(x, z);
      if (s === -Infinity || feetY > s + 0.3) return 0;
      const d = s - ph.heightAt(x, z);
      return d >= F.deep ? d : 0;
    },
  };

  /** navChanged for the band of rows that rose since the last request (the nav grid sees deep water as a wall). */
  function navRequest(final) {
    let a = n, b = -1;
    for (let j = 0; j < n; j++) if (Y[j] - Ylast[j] >= (final ? 0.01 : F.navStep)) { a = Math.min(a, j); b = Math.max(b, j); }
    if (b < 0) return false;
    let r = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
    for (let j = Math.max(0, a - 1); j <= Math.min(n - 1, b + 1); j++) {
      const q = rows[j];
      r = { minX: Math.min(r.minX, q.x - W - 2), maxX: Math.max(r.maxX, q.x + W + 2), minZ: Math.min(r.minZ, q.z - W - 2), maxZ: Math.max(r.maxZ, q.z + W + 2) };
    }
    for (let j = a; j <= b; j++) Ylast[j] = Y[j];
    ctx.events.emit('navChanged', r);
    return true;
  }

  function step(dt) {
    if (!started || done) return;
    time += dt;
    if (time <= 0) return;
    let allDone = true;
    for (let j = 0; j < n; j++) {
      const u = clamp((time - F.front * F.secs * rows[j].s / total) / ((1 - F.front) * F.secs), 0, 1);
      if (u < 1) allDone = false;
      Y[j] = T[j] + ((F.top ?? T[j] + F.rise) - T[j]) * u * (2 - u);   // target: absolute `top`, else rise above the floor
    }
    level = Math.min(1, time / F.secs);                  // 0..1 progress (navigation requests, tests)
    if (!active) { active = true; mesh.mesh.visible = true; meshT = 0; }
    if ((meshT -= dt) <= 0 || allDone) { meshT = 0.15; mesh.refresh(Y); }
    // navigation: one rebuild request per navPeriod, only for the rows whose water rose by navStep (or at the end)
    if ((time - navT >= F.navPeriod || allDone) && navRequest(allDone)) navT = time;
    if (allDone) { done = true; ctx.events.emit('levolution', { type: 'dam', phase: 'flooded' }); }
  }

  return {
    api, cfg, rows, T, Y, bounds, mesh,
    start() { if (started) return; started = true; time = -F.delay; ph.flood = api; },
    update: step,
    get time() { return time; }, get level() { return level; }, get done() { return done; }, get started() { return started; },
  };
}
