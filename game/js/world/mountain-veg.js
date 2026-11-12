// Vegetation of the Gebirge (replaces the jungle scatter, FEATURES.vegetation of the map): dry grass tufts, thorn shrubs, boulders and
// scree, a few broadleaf trees on slopes, orchards around villages, poplar rows along the river. Baked per map tile into instanced-free
// merged meshes (same tile / bark / under lists as the jungle, so culling, wind, leaf bursts and tree felling work unchanged).
import * as THREE from 'three';
import { MAP } from '../config.js';
import { mulberry32, fbm2, smoothstep, clamp } from '../core/noise.js';
import { PROPS, RIVER, FEATURES, riverX } from './layout.js';
import { MeshBuilder } from './meshbuild.js';
import * as P from './plants.js';
import * as M from './mountain-plants.js';
import { addDetail, tone as toneDry, warm } from './mountain-detail.js';

const BARK_TILE = 120;
const tone = (x, z) => (FEATURES.vegTone ? FEATURES.vegTone(x, z) : toneDry(x, z));   // map hook: plant tint (Gebirge: dry steppe)

export function buildVegetation(ctx, terrain, material, barkMat, keepOut) {
  const q = ctx.quality, V = q.vegetation, low = q.key === 'low';
  const rng = mulberry32(20261105);
  const TILE = low ? 120 : 80, UT = 60, SIZE = MAP.size, half = SIZE / 2, n = ctx.grid.n;
  const NT = Math.ceil(SIZE / TILE), NU = Math.ceil(SIZE / UT), NB = Math.ceil(SIZE / BARK_TILE);
  const phys = ctx.physics, split = !low;
  const lowT = new Array(NT * NT), bark = new Array(NB * NB), tall = q.shadows ? new Array(NT * NT) : lowT;
  const under = split ? new Array(NU * NU) : lowT;
  const idx = (x, z, T, N) => clamp(Math.floor((z + half) / T), 0, N - 1) * N + clamp(Math.floor((x + half) / T), 0, N - 1);
  const B = (list, x, z) => (list[idx(x, z, TILE, NT)] ||= new MeshBuilder());
  const U = (x, z) => (split ? (under[idx(x, z, UT, NU)] ||= new MeshBuilder()) : B(lowT, x, z));
  const BB = (x, z) => (bark[idx(x, z, BARK_TILE, NB)] ||= new MeshBuilder());
  const blobs = [], plants = [], trees = [];
  const stats = { trees: 0, palms: 0, banana: 0, fern: 0, bush: 0, tuft: 0, rock: 0, log: 0 };
  const nrm = new THREE.Vector3(), hAt = (x, z) => phys.heightAt(x, z);
  const pdAt = (x, z) => terrain.pathGrid[clamp(Math.round(z + half), 0, n - 1) * n + clamp(Math.round(x + half), 0, n - 1)];

  const hash = () => ({ m: new Map() });
  const hAdd = (H, x, z, r) => { const k = (x >> 3) + ',' + (z >> 3); (H.m.get(k) || H.m.set(k, []).get(k)).push([x, z, r]); };
  const hNear = (H, x, z, d) => {
    const cx = x >> 3, cz = z >> 3, k = Math.ceil(d / 8);
    for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) {
      const arr = H.m.get((cx + i) + ',' + (cz + j));
      if (arr) for (const [px, pz, r] of arr) if (Math.hypot(px - x, pz - z) < d + r) return true;
    }
    return false;
  };
  const propH = hash(), treeH = hash(), solidH = hash();
  for (const p of PROPS) hAdd(propH, p.x, p.z, p.len ? p.len * 0.5 : p.w ? Math.max(p.w, p.d) * 0.6 : 1.2);
  for (const k of keepOut) hAdd(solidH, k.x, k.z, k.r);
  const track = (bs, fn) => {
    const c0 = bs.map((b) => [b.count, b.idx.length]), out = fn(), parts = [];
    bs.forEach((b, i) => { if (b.count > c0[i][0]) parts.push({ b, v0: c0[i][0], v1: b.count, i0: c0[i][1], i1: b.idx.length }); });
    return { out, parts };
  };

  /** Ground test: on the map, off roads / terraces / props, above the water, not too steep. */
  function clear(x, z, o) {
    if (Math.abs(x) > half - 4 || Math.abs(z) > half - 4) return false;
    if (pdAt(x, z) < o.pd || (!o.pads && FEATURES.noVeg(x, z))) return false;
    if (hNear(propH, x, z, o.prop) || hNear(solidH, x, z, o.solid ?? 1.5)) return false;
    const h = hAt(x, z);
    if (h < MAP.waterLevel + (o.water ?? 0.5) || h > (o.maxH ?? 60)) return false;
    phys.normalAt(x, z, nrm);
    return nrm.y >= o.ny;
  }
  const scatter = (cs, fn) => { for (let gz = -half; gz < half; gz += cs) for (let gx = -half; gx < half; gx += cs) fn(gx + rng() * cs, gz + rng() * cs); };
  const grassN = (x, z) => 0.3 + 0.7 * smoothstep(-0.5, 0.35, fbm2(x * 0.03 + 3, z * 0.03, 3, 311));      // patchy cover
  const shrubN = (x, z) => smoothstep(-0.2, 0.45, fbm2(x * 0.022 - 5, z * 0.022 + 9, 3, 331));
  const treeN = (x, z) => (FEATURES.treeDensity ? FEATURES.treeDensity(x, z) : smoothstep(0.0, 0.5, fbm2(x * 0.018 + 7, z * 0.018 - 3, 3, 351)));   // map hook: forest cover

  const addTree = (kind, x, z) => {
    const y = hAt(x, z), bt = B(tall, x, z), bk = BB(x, z);
    const { out: t, parts } = track([bt, bk], () => (kind === 'poplar' ? M.poplar(bt, bk, x, y, z, rng) : M.broadTree(bt, bk, x, y, z, rng)));
    const col = phys.addCylinder(x, z, y - 1, y + t.H * 0.85, Math.max(0.28, t.r), { static: true, material: 'wood' });
    trees.push({ x, y, z, r: t.r, H: t.H, hp: kind === 'poplar' ? 220 : 300, collider: col, parts, alive: true });
    hAdd(treeH, x, z, t.r); stats.trees++;
  };

  // ---- trees: slopes (noise clusters), village orchards, poplar rows along the river -------------
  scatter(FEATURES.treeCell || 11, (x, z) => {
    if (rng() > 0.42 * treeN(x, z) * V) return;
    const h = hAt(x, z);
    if (h < 4 || h > 30 || !clear(x, z, { pd: 5, prop: 5, ny: 0.84, solid: 3, water: 1.5 }) || hNear(treeH, x, z, 6)) return;
    addTree('broad', x, z);
  });
  for (const p of PROPS) {                                    // orchards: a few trees beside the houses
    if (p.type !== 'adobe' || rng() > 0.55) continue;
    const a = rng() * 6.283, x = p.x + Math.cos(a) * (p.w + 3), z = p.z + Math.sin(a) * (p.w + 3);
    if (clear(x, z, { pd: 4, prop: 3.4, ny: 0.88, solid: 2.5, pads: true }) && !hNear(treeH, x, z, 4)) addTree('broad', x, z);
  }
  for (let z = -half + 12; z < half - 12; z += 7 + rng() * 5) {   // poplars on both banks
    for (const side of [-1, 1]) {
      if (rng() > 0.62) continue;
      const x = riverX(z) + side * (RIVER.halfWidth + RIVER.bankWidth + 3 + rng() * 5);
      if (clear(x, z, { pd: 5.5, prop: 4, ny: 0.88, solid: 3, water: 1.0 }) && !hNear(treeH, x, z, 4)) addTree('poplar', x, z);
    }
  }

  // ---- boulders and scree ----------------------------------------------------------------------
  const addRock = (x, z, size) => {
    const rb = B(lowT, x, z), v0 = rb.count, y = hAt(x, z), r = P.rock(rb, THREE, x, y, z, rng, size, 0);
    warm(rb, v0);
    if (size >= 0.8) phys.addBox(x, r.cy, z, r.hx, r.hy, r.hz, r.yaw, { static: true, material: 'stone' });
    hAdd(solidH, x, z, size * 0.9); stats.rock++;
  };
  scatter(low ? 9 : 7, (x, z) => {
    const h = hAt(x, z), steep = (phys.normalAt(x, z, nrm), 1 - nrm.y);
    const p = 0.09 + 0.35 * smoothstep(14, 36, h) + steep * 1.0;
    if (rng() > p * Math.min(1, V + 0.3) || !clear(x, z, { pd: 3.5, prop: 3.4, ny: 0.6, solid: 2.4, water: 0.4 })) return;
    addRock(x, z, 0.6 + Math.pow(rng(), 2.2) * (nrm.y > 0.85 ? 2.2 : 0.9));      // big boulders only on flat ground (no hovering on cliffs)
  });

  // ---- shrubs and grass ------------------------------------------------------------------------
  scatter(low ? 4.2 : 3.4 / Math.sqrt(Math.max(0.7, V)), (x, z) => {
    const h = hAt(x, z);
    if (rng() > 0.55 * shrubN(x, z) * (1 - smoothstep(26, 40, h))) return;
    if (!clear(x, z, { pd: 3, prop: 3, ny: 0.74, water: 0.4, maxH: 42 }) || hNear(treeH, x, z, 1.4)) return;
    const s = 0.8 + rng() * 0.7, lb = U(x, z);
    const { out, parts } = track([lb], () => M.thornBush(lb, x, h, z, rng, s, tone(x, z)));
    const blob = { x, z, r: out.r, h: out.h, y: h };
    blobs.push(blob); stats.bush++;
    plants.push({ type: 'bush', x, y: h, z, r: out.r, parts, blob, alive: true });
  });
  const tuftP = q.grassBlades ? 0.34 : 0.46;
  scatter(low ? 3.0 : 2.3, (x, z) => {
    const h = hAt(x, z);
    if (rng() > tuftP * (0.35 + 0.65 * V) * grassN(x, z) * (1 - smoothstep(30, 44, h)) * smoothstep(0.5, 2.5, pdAt(x, z))) return;
    if (!clear(x, z, { pd: 0.9, prop: 2.4, ny: 0.68, water: 0.3, solid: 1.0, maxH: 46 })) return;
    const lb = U(x, z);
    const { parts } = track([lb], () => M.dryTuft(lb, x, h, z, rng, 0.9 + rng() * 0.5, tone(x, z))); stats.tuft++;
    plants.push({ type: 'tuft', x, y: h, z, r: 0.5, parts, alive: true });
  });

  const E = { low, V, rng, hAt, phys, clear, scatter, U, B, lowT, hNear, hAdd, treeH, solidH, plants, blobs, stats, track, addTree, pdAt };
  if (!FEATURES.noDetail) addDetail(E);
  if (FEATURES.vegDetail) FEATURES.vegDetail(E);                 // map hook: extra plants / cloth (Frontlinie Nord: maps/frontline-nord/veg-detail.js)

  // ---- bake meshes -----------------------------------------------------------------------------
  const group = new THREE.Group();
  group.name = 'vegetation';
  let tris = 0;
  const meshOf = new Map();
  const lists = [[bark, true, barkMat, false, 'bark'], [lowT, false, material, true, 'low']];
  if (split) lists.push([under, false, material, true, 'under']);
  if (tall !== lowT) lists.unshift([tall, true, material, true, 'tall']);
  for (const [list, casts, mat, sw, kind] of lists) {
    for (const b of list) {
      const geo = b && b.toGeometry(sw);
      if (!geo) continue;
      tris += b.triCount;
      const m = new THREE.Mesh(geo, mat);
      meshOf.set(b, m);
      m.userData.kind = kind;
      m.castShadow = casts && q.shadows; m.receiveShadow = q.shadows;
      group.add(m);
    }
  }
  ctx.scene.add(group);
  return { group, blobs, stats, tris, plants, trees, palms: [], meshOf };
}
