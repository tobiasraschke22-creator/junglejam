// Runtime terrain changes: crater mesh update (only the touched vertices), scorch splat that
// fades slowly, and the grass height/mask texture. Driven by 'terrainChanged' and 'explosion'.
import { MAP } from '../config.js';
import { smoothstep } from '../core/noise.js';

const FADE_TIME = 160;   // seconds until a scorch mark has faded to its floor
const FADE_FLOOR = 0.45;

export function createTerrainFx(ctx, terrain) {
  const g = ctx.grid, n = g.n, half = g.half, gs = g.step || 1;   // gs: grid spacing (2 m on 3-km maps)
  const { chunks, mask, dataTex } = terrain;
  let now = 0, fadeClock = 0, texDirty = false;

  const normalAtGrid = (ix, iz, out, o) => {
    const hl = g.data[iz * n + Math.max(0, ix - 1)], hr = g.data[iz * n + Math.min(n - 1, ix + 1)];
    const hd = g.data[Math.max(0, iz - 1) * n + ix], hu = g.data[Math.min(n - 1, iz + 1) * n + ix];
    const x = hl - hr, y = 2 * gs, z = hd - hu, il = 1 / Math.hypot(x, y, z);
    out[o] = x * il; out[o + 1] = y * il; out[o + 2] = z * il;
  };

  /** Update mesh / grass data for the changed rectangle; crater {x,z,radius} adds scorch. */
  function onTerrainChanged(e) {
    const minX = e.minX ?? e.x - e.radius * 1.3, maxX = e.maxX ?? e.x + e.radius * 1.3;
    const minZ = e.minZ ?? e.z - e.radius * 1.3, maxZ = e.maxZ ?? e.z + e.radius * 1.3;
    const R = (e.radius ?? 3) * 1.2;
    for (const c of chunks) {
      if (maxX < c.x0 || minX > c.x0 + c.per || maxZ < c.z0 || minZ > c.z0 + c.per) continue;
      c.base ||= new Float32Array(c.m * c.m); c.born ||= new Float32Array(c.m * c.m);
      const i0 = Math.max(0, Math.floor((minX - c.x0) / c.step) - 1), i1 = Math.min(c.m - 1, Math.ceil((maxX - c.x0) / c.step) + 1);
      const j0 = Math.max(0, Math.floor((minZ - c.z0) / c.step) - 1), j1 = Math.min(c.m - 1, Math.ceil((maxZ - c.z0) / c.step) + 1);
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const v = j * c.m + i, x = c.x0 + i * c.step, z = c.z0 + j * c.step;
          const ix = Math.min(n - 1, Math.round((x + half) / gs)), iz = Math.min(n - 1, Math.round((z + half) / gs));
          c.pos[v * 3 + 1] = g.data[iz * n + ix];
          normalAtGrid(ix, iz, c.nor, v * 3);
          if (e.radius !== undefined) {
            const d = Math.hypot(x - e.x, z - e.z) / R;
            if (d < 1) {
              const k = 1 - smoothstep(0.35, 1.0, d);
              if (k > c.scorch[v]) { c.scorch[v] = k; c.base[v] = k; c.born[v] = now; c.active.add(v); }
            }
          }
        }
      }
      c.geo.attributes.position.needsUpdate = true;
      c.geo.attributes.normal.needsUpdate = true;
      c.geo.attributes.aScorch.needsUpdate = true;
    }
    // grass height + mask (1 m grid)
    const gx0 = Math.max(0, Math.floor((minX + half) / gs)), gx1 = Math.min(n - 1, Math.ceil((maxX + half) / gs));
    const gz0 = Math.max(0, Math.floor((minZ + half) / gs)), gz1 = Math.min(n - 1, Math.ceil((maxZ + half) / gs));
    for (let iz = gz0; iz <= gz1; iz++) {
      for (let ix = gx0; ix <= gx1; ix++) {
        const o = (iz * n + ix) * 2;
        mask[o] = g.data[iz * n + ix];
        if (e.radius !== undefined) {
          const d = Math.hypot(ix * gs - half - e.x, iz * gs - half - e.z) / R;
          if (d < 1) mask[o + 1] *= smoothstep(0.1, 0.7, d);
        }
      }
    }
    texDirty = true;
  }

  /** Blast: grass and ground cover vanish inside the radius. */
  function onExplosion(e) {
    const p = e.position, r = (e.radius ?? 5) * 0.9;
    const gx0 = Math.max(0, Math.floor((p.x - r + half) / gs)), gx1 = Math.min(n - 1, Math.ceil((p.x + r + half) / gs));
    const gz0 = Math.max(0, Math.floor((p.z - r + half) / gs)), gz1 = Math.min(n - 1, Math.ceil((p.z + r + half) / gs));
    for (let iz = gz0; iz <= gz1; iz++) {
      for (let ix = gx0; ix <= gx1; ix++) {
        const d = Math.hypot(ix * gs - half - p.x, iz * gs - half - p.z) / r;
        if (d < 1) mask[(iz * n + ix) * 2 + 1] *= smoothstep(0.35, 1.0, d);
      }
    }
    texDirty = true;
  }

  function fade() {
    for (const c of chunks) {
      if (!c.active.size) continue;
      for (const v of c.active) {
        const age = now - c.born[v];
        const f = 1 - (1 - FADE_FLOOR) * Math.min(1, age / FADE_TIME);
        c.scorch[v] = c.base[v] * f;
        if (age > FADE_TIME) c.active.delete(v);
      }
      c.geo.attributes.aScorch.needsUpdate = true;
    }
  }

  ctx.events.on('terrainChanged', onTerrainChanged);
  ctx.events.on('explosion', onExplosion);

  return {
    update(dt) {
      now += dt;
      if (texDirty) { dataTex.needsUpdate = true; texDirty = false; }
      fadeClock += dt;
      if (fadeClock > 4) { fadeClock = 0; fade(); }
    },
  };
}
