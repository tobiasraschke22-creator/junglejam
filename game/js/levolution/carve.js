// The square tears open: animated height-grid carve (crater + station trench), colliders of the station (roofs, walls,
// pillars) and the navigation / terrain-mesh notifications. Terrain collision, bots and the ground mesh all follow
// ctx.physics.grid, so lowering the grid is all it takes.
import { BREACH as B, TUNNEL as U } from './consts.js';
import { fbm2 } from '../core/noise.js';
import { pillarSpots } from './tunnel-mesh.js';

const REG = { x0: -41, x1: 25, z0: -78, z1: -52 };
const CEIL = -0.47;
const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Target ground height of one cell after the collapse (rubble crater + station trench), given the old height. */
export function targetHeight(x, z, ground) {
  let h = ground;
  const e = Math.hypot(x - B.x, (z - B.z) / B.zScale);
  if (e < B.rc) {
    const s = e <= B.rf ? 0 : (e - B.rf) / (B.rc - B.rf);
    const f = 0.5 * s + 0.5 * sm(0, 1, s);
    const rub = fbm2(x * 0.4, z * 0.4, 3, 77) * (0.1 + 0.2 * (1 - Math.abs(0.5 - f) * 2));
    h = B.floorY + (ground - B.floorY) * f + (f < 0.99 ? rub : 0);
  }
  const across = 1 - sm(U.half, U.half + 1, Math.abs(z - U.zc));
  const along = sm(U.west[0] - 1, U.west[0], x) * (1 - sm(U.east[1], U.east[1] + 1, x));   // the slopes lie behind the end walls
  const ht = ground + (U.floorY - ground) * across * along;
  return Math.min(h, ht);
}
const inStub = (x, z) => ((x >= U.west[0] && x <= U.west[1]) || (x >= U.east[0] && x <= U.east[1])) && Math.abs(z - U.zc) < U.half + 1.2;

export function createCarve(ctx, topY) {
  const ph = ctx.physics, g = ph.grid, n = g.n, half = g.half;
  const ix0 = Math.floor(REG.x0 + half), ix1 = Math.ceil(REG.x1 + half), iz0 = Math.floor(REG.z0 + half), iz1 = Math.ceil(REG.z1 + half);
  const W = ix1 - ix0 + 1, Hh = iz1 - iz0 + 1;
  const orig = new Float32Array(W * Hh), target = new Float32Array(W * Hh), delay = new Float32Array(W * Hh), last = new Float32Array(W * Hh).fill(-1);
  const bounds = { minX: REG.x0 - 1, minZ: REG.z0 - 1, maxX: REG.x1 + 1, maxZ: REG.z1 + 1 };
  let maxDelay = 0, t = -1, finished = false;
  const colliders = [];
  if (!ph._base) ph._base = g.data.slice();          // keeps later craters from lifting the tunnel floor (see deformTerrain)

  function snapshot() {
    for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = ix0 + i - half, z = iz0 + j - half, gr = g.data[(iz0 + j) * n + ix0 + i];
      orig[k] = gr; target[k] = targetHeight(x, z, gr);
      delay[k] = 0.05 * Math.hypot(x - B.x, z - B.z);
      if (target[k] < gr - 0.02 && delay[k] > maxDelay) maxDelay = delay[k];
    }
  }

  function addColliders() {
    const data = () => ({ static: true, material: 'stone', levoTunnel: true });
    const add = (c) => { colliders.push(c); return c; };
    for (const [xa, xb] of [U.west, U.east]) {
      const m = Math.ceil((xb - xa) / 6), top = topY, bot = CEIL + 0.04;
      for (let i = 0; i < m; i++) {
        const x0 = xa + ((xb - xa) * i) / m, x1 = xa + ((xb - xa) * (i + 1)) / m;
        add(ph.addBox((x0 + x1) / 2, (top + bot) / 2, U.zc, (x1 - x0) / 2, (top - bot) / 2, U.half + 0.8, 0, data()));
      }
      for (const s of [-1, 1]) add(ph.addBox((xa + xb) / 2, (U.floorY - 0.3 + CEIL) / 2, U.zc + s * (U.half + 0.27), (xb - xa) / 2, (CEIL - U.floorY + 0.3) / 2, 0.25, 0, data()));
      const ex = xa === U.west[0] ? xa - 0.2 : xb + 0.2;
      add(ph.addBox(ex, (U.floorY - 0.3 + CEIL) / 2, U.zc, 0.2, (CEIL - U.floorY + 0.3) / 2, U.half + 0.8, 0, data()));
    }
    for (const [x, z] of pillarSpots()) add(ph.addCylinder(x, z, U.floorY - 0.1, CEIL, 0.4, data()));
  }

  const emitTerrain = (extra) => ctx.events.emit('terrainChanged', { ...bounds, ...(extra || {}) });
  const emitNav = () => ctx.events.emit('navChanged', { ...bounds });

  return {
    colliders, bounds,
    get started() { return t >= 0; },
    get finished() { return finished; },
    begin() {
      if (t >= 0) return;
      snapshot(); addColliders();
      t = 0;
      emitTerrain({ x: B.x, z: B.z, radius: 11 });     // scorch around the breach
      emitNav();
    },
    update(dt) {
      if (t < 0 || finished) return;
      t += dt;
      let changed = false;
      for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i;
        if (target[k] >= orig[k] - 0.02) continue;
        const u = Math.min(1, Math.max(0, (t - delay[k]) / 0.9));
        if (u === last[k]) continue;
        last[k] = u;
        g.data[(iz0 + j) * n + ix0 + i] = orig[k] + (target[k] - orig[k]) * u * u * (3 - 2 * u);
        changed = true;
      }
      if (changed) emitTerrain();
      if (t > maxDelay + 1.0) {
        finished = true;
        for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {          // later craters may dig, but never below the station floor
          const k = j * W + i, x = ix0 + i - half, z = iz0 + j - half;
          g.data[(iz0 + j) * n + ix0 + i] = target[k];
          if (target[k] < orig[k] - 0.02) ph._base[(iz0 + j) * n + ix0 + i] = target[k] + (inStub(x, z) ? 3 : 0);
        }
        emitTerrain(); emitNav();
      }
    },
  };
}
