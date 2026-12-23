// Vegetation placement: scatters trees, palms, undergrowth, rocks and logs with seeded RNG,
// respects lanes / props / bases / temple keep-outs, and bakes everything into per-tile meshes.
import * as THREE from 'three';
import { isHigh } from './qtier.js';
import { MAP } from '../config.js';
import { mulberry32, fbm2, smoothstep, clamp } from '../core/noise.js';
import { PROPS, BASES, TEMPLE, WEST_RUINS, RIVER, FEATURES, riverDist } from './layout.js';
import { MeshBuilder } from './meshbuild.js';
import * as P from './plants.js';

const BARK_TILE = 120;

export function buildVegetation(ctx, terrain, material, barkMat, keepOut, detailFn = null) {
  const q = ctx.quality;
  const V = q.vegetation;
  const detail = q.key === 'low' ? 0.5 : q.key === 'medium' ? 0.75 : 1;
  const rng = mulberry32(20261029);
  const TILE = q.key === 'low' ? 120 : 80; // coarser tiles = fewer draw calls on phones
  const half = MAP.size / 2, n = ctx.grid.n, NT = MAP.size / TILE;
  const phys = ctx.physics;
  const low = new Array(NT * NT), bark = new Array(NT * NT);
  // undergrowth gets its own 60 m tiles (medium/high) so it can be dropped beyond ~100 m without extra cost up close
  const UT = 60, NU = MAP.size / UT, split = q.key !== 'low';
  const under = split ? new Array(NU * NU) : low;
  const U = (x, z) => split ? (under[clamp(Math.floor((z + half) / UT), 0, NU - 1) * NU + clamp(Math.floor((x + half) / UT), 0, NU - 1)] ||= new MeshBuilder()) : B(low, x, z);
  const NB = MAP.size / BARK_TILE;
  const bIdx = (x, z) => clamp(Math.floor((z + half) / BARK_TILE), 0, NB - 1) * NB + clamp(Math.floor((x + half) / BARK_TILE), 0, NB - 1);
  const BB = (x, z) => (bark[bIdx(x, z)] ||= new MeshBuilder());
  const tall = q.shadows ? new Array(NT * NT) : low; // without shadows the casting list merges into the low list
  const blobs = [];
  const stats = { trees: 0, palms: 0, banana: 0, fern: 0, bush: 0, tuft: 0, rock: 0, log: 0 };

  const tileIdx = (x, z) => clamp(Math.floor((z + half) / TILE), 0, NT - 1) * NT + clamp(Math.floor((x + half) / TILE), 0, NT - 1);
  const B = (list, x, z) => (list[tileIdx(x, z)] ||= new MeshBuilder());
  const pdAt = (x, z) => {
    const ix = clamp(Math.round(x + half), 0, n - 1), iz = clamp(Math.round(z + half), 0, n - 1);
    return terrain.pathGrid[iz * n + ix];
  };

  // spatial hashes
  const hash = (cell) => ({ cell, m: new Map() });
  const hAdd = (H, x, z, r) => { const k = Math.floor(x / H.cell) + ',' + Math.floor(z / H.cell); (H.m.get(k) || H.m.set(k, []).get(k)).push([x, z, r]); };
  const hNear = (H, x, z, d) => {
    const cx = Math.floor(x / H.cell), cz = Math.floor(z / H.cell), k = Math.ceil(d / H.cell);
    for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) {
      const arr = H.m.get((cx + i) + ',' + (cz + j));
      if (!arr) continue;
      for (const [px, pz, r] of arr) if (Math.hypot(px - x, pz - z) < d + r) return true;
    }
    return false;
  };
  const propH = hash(6), treeH = hash(6), solidH = hash(6);
  for (const p of PROPS) hAdd(propH, p.x, p.z, (p.len ? p.len * 0.5 : p.w ? Math.max(p.w, p.d) * 0.55 : 0.8));
  for (const k of keepOut) hAdd(solidH, k.x, k.z, k.r);

  const plants = [], trees = [], palms = [];
  /** Run fn() and remember which vertex/index ranges it added to the given builders. */
  const track = (bs, fn) => {
    const c0 = bs.map((b) => [b.count, b.idx.length]);
    const out = fn();
    const parts = [];
    bs.forEach((b, i) => { if (b.count > c0[i][0]) parts.push({ b, v0: c0[i][0], v1: b.count, i0: c0[i][1], i1: b.idx.length }); });
    return { out, parts };
  };

  const nrm = new THREE.Vector3();
  const baseD = (x, z) => Math.min(Math.hypot(x - BASES.A.x, z - BASES.A.z), Math.hypot(x - BASES.B.x, z - BASES.B.z));
  const hAt = (x, z) => phys.heightAt(x, z);

  /** Generic clearance test. o: { pd, base, temple, ruins, prop, ny, water } */
  function clear(x, z, o) {
    if (Math.abs(x) > half - 3 || Math.abs(z) > half - 3) return false;
    if (pdAt(x, z) < o.pd) return false;
    if (!o.any && FEATURES.noVeg && FEATURES.noVeg(x, z)) return false;
    if (baseD(x, z) < o.base) return false;
    if (Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < o.temple) return false;
    if (Math.hypot(x - WEST_RUINS.x, z - WEST_RUINS.z) < o.ruins) return false;
    if (hNear(propH, x, z, o.prop)) return false;
    if (hNear(solidH, x, z, o.solid ?? 1.5)) return false;
    const h = hAt(x, z);
    if (h < MAP.waterLevel + (o.water ?? 0.5)) return false;
    phys.normalAt(x, z, nrm);
    if (nrm.y < o.ny) return false;
    return true;
  }

  const canopyN = (x, z) => smoothstep(-0.5, 0.2, fbm2(x * 0.028 + 3, z * 0.028 - 7, 3, 55) + 0.08);
  const underN = (x, z) => 0.3 + 0.7 * smoothstep(-0.55, 0.35, fbm2(x * 0.045 + 5, z * 0.045, 3, 77));
  const ramp = (d, a, b) => smoothstep(a, b, d);

  function scatter(cs, fn) {
    for (let gz = -half; gz < half; gz += cs) for (let gx = -half; gx < half; gx += cs) fn(gx + rng() * cs, gz + rng() * cs);
  }

  // ---- giant trees (colliders) -------------------------------------------------------------
  scatter(8.5, (x, z) => {
    if (rng() > 0.92 * canopyN(x, z)) return;
    if (!clear(x, z, { pd: 4.4, base: 18, temple: 25, ruins: 15, prop: 4.8, ny: 0.8, water: 0.8, solid: 3 })) return;
    if (hNear(treeH, x, z, 5.2)) return;
    const y = hAt(x, z);
    const bt = B(tall, x, z), bk = BB(x, z);
    const { out: t, parts } = track([bt, bk], () => P.bigTree(bt, bk, x, y, z, rng, detail));
    const col = phys.addCylinder(x, z, y - 1, y + t.H * 0.92, t.r, { static: true, material: 'wood' });
    trees.push({ x, y, z, r: t.r, H: t.H, hp: 380, collider: col, parts, alive: true });
    hAdd(treeH, x, z, t.r); stats.trees++;
  });

  // ---- palms (thin colliders) --------------------------------------------------------------
  scatter(6.5, (x, z) => {
    if (rng() > 0.5 * (0.35 + 0.65 * smoothstep(-0.3, 0.5, fbm2(x * 0.05 - 11, z * 0.05 + 4, 3, 91)))) return;
    if (!clear(x, z, { pd: 3.2, base: 14, temple: 18, ruins: 12, prop: 3.4, ny: 0.82, water: 0.6 })) return;
    if (hNear(treeH, x, z, 3.0)) return;
    const y = hAt(x, z);
    const pb = isHigh(q) ? B(tall, x, z) : B(low, x, z), pk = BB(x, z);
    const { out: pt, parts } = track([pb, pk], () => P.palm(pb, pk, x, y, z, rng, detail));
    const pcol = phys.addCylinder(x, z, y - 0.5, y + 8, 0.3, { static: true, material: 'wood' });
    palms.push({ kind: 'palm', x, y, z, r: 0.3, H: Math.max(4, pt.top - y), hp: 120, alive: true, collider: pcol, parts, t: -1 });
    hAdd(treeH, x, z, 0.3); stats.palms++;
  });

  // ---- banana plants (clusters, foliage blobs, no collider) --------------------------------
  scatter(12, (x, z) => {
    const moist = 1 - smoothstep(10, 70, riverDist(x, z));
    if (rng() > 0.1 + 0.55 * moist) return;
    const cnt = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < cnt; i++) {
      const px = x + (rng() - 0.5) * 3, pz = z + (rng() - 0.5) * 3;
      if (!clear(px, pz, { pd: 3.4, base: 13, temple: 17, ruins: 11, prop: 3.4, ny: 0.8, water: 0.4 })) continue;
      if (hNear(treeH, px, pz, 1.8)) continue;
      const y = hAt(px, pz);
      const lb = B(low, px, pz);
      const { out: b, parts } = track([lb], () => P.banana(lb, BB(px, pz), px, y, pz, rng, detail));
      const blob = { x: b.x, z: b.z, r: b.r * 0.7, h: b.h, y };
      blobs.push(blob); stats.banana++;
      plants.push({ type: 'banana', x: px, y, z: pz, r: 1.6, parts, blob, alive: true });
    }
  });

  // ---- rocks & boulders --------------------------------------------------------------------
  const addRock = (x, z, size, mossy) => {
    const y = hAt(x, z);
    const r = P.rock(B(low, x, z), THREE, x, y, z, rng, size, mossy);
    if (size >= 0.8) phys.addBox(x, r.cy, z, r.hx, r.hy, r.hz, r.yaw, { static: true, material: 'stone' });
    hAdd(solidH, x, z, size * 0.9); stats.rock++;
  };
  scatter(15, (x, z) => {
    if (rng() > 0.4) return;
    if (!clear(x, z, { pd: 4, base: 16, temple: 22, ruins: 8, prop: 3.6, ny: 0.55, water: 0.2, solid: 2.5 })) return;
    if (hNear(treeH, x, z, 2.5)) return;
    addRock(x, z, 0.7 + Math.pow(rng(), 2.2) * 1.8, 0.6);
  });
  for (let i = 0; i < (FEATURES.sea ? 0 : 46); i++) { // river boulders
    const z = (rng() - 0.5) * (MAP.size - 20), x = (RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period)) + (rng() - 0.5) * 17;
    if (!clear(x, z, { pd: 3.4, base: 16, temple: 22, ruins: 8, prop: 3.6, ny: 0.5, water: -3, solid: 2.5 })) continue;
    addRock(x, z, 0.5 + rng() * 1.1, 0.25);
  }

  // ---- fallen logs -------------------------------------------------------------------------
  for (let i = 0; i < 90 && stats.log < 22; i++) {
    const x = (rng() - 0.5) * (MAP.size - 30), z = (rng() - 0.5) * (MAP.size - 30);
    const len = 3.5 + rng() * 3.5, a = rng() * Math.PI, rad = 0.28 + rng() * 0.2;
    const x0 = x - Math.cos(a) * len / 2, z0 = z - Math.sin(a) * len / 2, x1 = x + Math.cos(a) * len / 2, z1 = z + Math.sin(a) * len / 2;
    const o = { pd: 5, base: 18, temple: 24, ruins: 14, prop: 4.2, ny: 0.9, water: 0.8, solid: 3 };
    if (!clear(x, z, o) || !clear(x0, z0, o) || !clear(x1, z1, o)) continue;
    if (hNear(treeH, x, z, len * 0.5 + 1.2)) continue;
    const y0 = hAt(x0, z0), y1 = hAt(x1, z1);
    P.log(BB(x, z), x0, y0 - 0.05, z0, x1, y1 - 0.05, z1, rad);
    phys.addBox(x, (y0 + y1) / 2 + rad * 0.55, z, len / 2 * 0.95, rad * 0.8, rad * 0.8, -a, { static: true, material: 'wood' });
    hAdd(solidH, x, z, len / 2); stats.log++;
  }

  // ---- understorey: bushes, ferns, broad leaves, flowers, grass tufts -----------------------
  scatter(q.key === 'low' ? 3.5 : 4.2 / Math.sqrt(Math.max(0.75, V)), (x, z) => { // bushes
    const pd = pdAt(x, z);
    if (rng() > 0.5 * underN(x, z) * ramp(pd, 2.8, 7)) return;
    if (!clear(x, z, { pd: 2.8, base: 12, temple: 15, ruins: 8, prop: 3.1, ny: 0.75, water: 0.3 })) return;
    if (hNear(treeH, x, z, 1.4)) return;
    const y = hAt(x, z), s = 0.8 + rng() * 0.7;
    const lb = U(x, z);
    const { parts } = track([lb], () => (q.key === 'low' ? P.bushLite : P.bush)(lb, x, y, z, rng, s));
    const blob = { x, z, r: 1.0 * s, h: 1.5 * s, y };
    blobs.push(blob); stats.bush++;
    plants.push({ type: 'bush', x, y, z, r: 1.0 * s, parts, blob, alive: true });
  });
  scatter((q.key === 'low' ? 3.1 : 2.6) / Math.sqrt(Math.max(0.5, V)), (x, z) => { // ferns
    const pd = pdAt(x, z);
    if (rng() > (q.key==='low'?0.62:0.74) * underN(x, z) * ramp(pd, 1.6, 6)) return;
    if (!clear(x, z, { pd: 1.8, base: 10, temple: 13.5, ruins: 7, prop: 3.0, ny: 0.7, water: 0.15 })) return;
    if (hNear(treeH, x, z, 0.9)) return;
    const lb = U(x, z), y = hAt(x, z);
    const { parts } = track([lb], () => P.fern(lb, x, y, z, rng, 0.8 + rng() * 0.6, detail)); stats.fern++;
    plants.push({ type: 'fern', x, y, z, r: 0.9, parts, alive: true });
  });
  scatter(9, (x, z) => { // broad-leaf plants
    if (rng() > 0.55 * V * underN(x, z)) return;
    if (!clear(x, z, { pd: 3, base: 12, temple: 15, ruins: 8, prop: 3.1, ny: 0.78, water: 0.3 })) return;
    const lb = U(x, z), y = hAt(x, z);
    const { parts } = track([lb], () => P.broadleaf(lb, x, y, z, rng));
    plants.push({ type: 'broad', x, y, z, r: 0.8, parts, alive: true });
  });
  scatter(16, (x, z) => { // flowers (colour accent)
    if (rng() > 0.45) return;
    if (!clear(x, z, { pd: 2.4, base: 12, temple: 15, ruins: 8, prop: 3.1, ny: 0.8, water: 0.3 })) return;
    const lb = U(x, z), y = hAt(x, z);
    const { parts } = track([lb], () => P.flowerPlant(lb, x, y, z, rng));
    plants.push({ type: 'flower', x, y, z, r: 0.6, parts, alive: true });
  });
  const tuftP = q.grassBlades ? 0.3 : 0.42;
  scatter(2.1, (x, z) => { // tufts of grass
    const pd = pdAt(x, z);
    if (rng() > tuftP * (0.35 + 0.65 * V) * ramp(pd, 0.8, 4)) return;
    if (!clear(x, z, { pd: 0.8, base: 5, temple: 12, ruins: 5, prop: 2.6, ny: 0.7, water: 0.2, solid: 1.0 })) return;
    const lb = U(x, z), y = hAt(x, z);
    const { parts } = track([lb], () => P.tuft(lb, x, y, z, rng, 0.9 + rng() * 0.5)); stats.tuft++;
    plants.push({ type: 'tuft', x, y, z, r: 0.5, parts, alive: true });
  });

  // map detail hook (maps/<id>/detail.js via world/detail-kit.js): extra decoration into the same tile meshes
  if (detailFn) detailFn({ q, detail, rng, scatter, clear, U, B, BB, low, hAt, pdAt, track, plants, canopyN, underN, riverDist, nearTree: (x, z, d) => hNear(treeH, x, z, d) });

  // ---- bake meshes -------------------------------------------------------------------------
  const group = new THREE.Group();
  group.name = 'vegetation';
  let tris = 0;
  const meshOf = new Map();
  const lists = [[bark, true, barkMat, false, 'bark'], [low, false, material, true, 'low']];
  if (split) lists.push([under, false, material, true, 'under']);
  if (tall !== low) lists.unshift([tall, true, material, true, 'tall']);
  for (const [list, casts, mat, sw, kind] of lists) {
    for (const b of list) {
      if (!b) continue;
      const geo = b.toGeometry(sw);
      if (!geo) continue;
      tris += b.triCount;
      const m = new THREE.Mesh(geo, mat);
      meshOf.set(b, m);
      m.userData.kind = kind;
      m.castShadow = casts && q.shadows;
      m.receiveShadow = q.shadows;
      group.add(m);
    }
  }
  ctx.scene.add(group);
  return { group, blobs, stats, tris, plants, trees, palms, meshOf };
}
