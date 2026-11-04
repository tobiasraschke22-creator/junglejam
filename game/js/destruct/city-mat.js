// Berlin city: extra instanced pools + materials for the destructible buildings and street props.
//   cplaster (Altbau facades, interior walls) | cbrick (shop fronts, plinths) | cpanel (concrete panels, slabs, steps)
//   cglass (window panes, transparent) | cmetal (cars, poles, frames; painted per instance) | cleaf (tree crowns) | cglow (lamps)
// Heavy pools are split into the 3 x 3 map regions of core.js (frustum culling + near-only shadows).
import * as THREE from 'three';
import { Pool } from './pool.js';
import * as G from './geoms.js';
import { MATS, REGION_POOLS, REGION_N } from './core.js';
import { patch, BOX_UV } from './materials.js';
import { lumaRough } from './rough.js';
import { applyWorldEnv } from '../render/envmap.js';
import { fbm, clamp01, mix, hash2 } from './noise.js';

export const CITY_REGION_POOLS = ['cplaster', 'cbrick', 'cpanel', 'cglass', 'cmetal', 'cleaf'];

function tex(w, h, fn, aniso) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h), d = img.data, px = [0, 0, 0];
  let i = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { fn(x / w, y / h, px); d[i++] = px[0]; d[i++] = px[1]; d[i++] = px[2]; d[i++] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  return t;
}

function plasterTex(a) {   // stucco: fine grain, faint stains, soot above the plinth, hairline cracks
  return tex(256, 256, (u, v, o) => {
    const n = fbm(u, v, 8, 8, 4, 3), f = fbm(u, v, 64, 64, 2, 9), s = fbm(u, v, 3, 3, 3, 21), g = fbm(u, v, 128, 128, 1, 61);
    const drip = Math.max(0, fbm(u, v, 20, 2, 3, 33) - 0.58) * 0.5;
    const crack = Math.abs(fbm(u, v, 4, 4, 3, 71) - 0.5) < 0.008 ? 0.82 : 1;
    const t = clamp01(0.77 + (n - 0.5) * 0.1 + (f - 0.5) * 0.18 + (g - 0.5) * 0.12 - Math.max(0, s - 0.62) * 0.45 - drip) * crack;
    o[0] = 236 * t; o[1] = 233 * t; o[2] = 226 * t;
  }, a);
}
function brickTex(a) {     // running bond, 8 courses over the tile; per-brick hue, soot and efflorescence, recessed mortar
  return tex(256, 256, (u, v, o) => {
    const row = Math.floor(v * 16), off = row % 2 ? 0.5 : 0;
    const bu = (u * 8 + off) % 1, bv = (v * 16) % 1;
    const id = hash2(Math.floor(u * 8 + off), row, 5), id2 = hash2(Math.floor(u * 8 + off), row, 8);
    const n = fbm(u, v, 32, 32, 2, 13), big = fbm(u, v, 4, 4, 3, 17);
    const mortar = bu < 0.07 || bv < 0.12;
    if (mortar) { const k = 138 + n * 44 - (bv < 0.05 ? 18 : 0); o[0] = k; o[1] = k * 0.97; o[2] = k * 0.92; return; }
    const edge = Math.min(bu - 0.07, 0.99 - bu, (bv - 0.12) * 0.5, 0.99 - bv);   // darker at the rim: baked brick edge shading
    const k = (0.7 + id * 0.3 + (n - 0.5) * 0.3 - Math.max(0, 0.04 - edge) * 3) * (0.9 + big * 0.2);
    const warm = 0.9 + id2 * 0.2;                                                  // some bricks redder, some browner
    o[0] = 148 * k * warm; o[1] = 78 * k; o[2] = (58 + (id2 - 0.5) * 16) * k;
    const soot = Math.max(0, fbm(u, v, 3, 3, 3, 41) - 0.6) * 1.1;                  // soot / efflorescence patches
    o[0] *= 1 - soot * 0.5; o[1] *= 1 - soot * 0.35; o[2] *= 1 - soot * 0.2;
  }, a);
}
function panelTex(a) {     // weathered prefab concrete: fine grain + pits, rain streaks, tie holes, cool grey
  return tex(256, 256, (u, v, o) => {
    const n = fbm(u, v, 6, 6, 4, 31), f = fbm(u, v, 48, 48, 2, 7), g = fbm(u, v, 128, 128, 1, 91);
    const streak = fbm(u, v, 28, 2, 3, 77), streak2 = fbm(u, v, 9, 1, 2, 97);
    const pit = Math.max(0, fbm(u, v, 60, 60, 2, 53) - 0.7) * 2.2;
    const hairline = Math.abs(fbm(u, v, 5, 5, 3, 59) - 0.5) < 0.006 ? 0.8 : 1;
    let t = 0.66 + (n - 0.5) * 0.07 + (f - 0.5) * 0.12 + (g - 0.5) * 0.16 - pit * 0.2 - Math.max(0, streak - 0.55) * 0.5 - Math.max(0, streak2 - 0.6) * 0.3;
    // formwork tie holes on a 0.5 grid
    const hx = (u * 4) % 1 - 0.5, hy = (v * 4) % 1 - 0.5;
    if (hx * hx + hy * hy < 0.0011) t *= 0.62;
    t = clamp01(t) * hairline;
    o[0] = 186 * t; o[1] = 189 * t; o[2] = 190 * t;
  }, a);
}
function leafTex(a) {
  return tex(128, 128, (u, v, o) => {
    const n = fbm(u, v, 12, 12, 3, 5), f = fbm(u, v, 40, 40, 2, 15);
    const t = clamp01(0.55 + (n - 0.5) * 0.8 + (f - 0.5) * 0.5);
    o[0] = mix(34, 88, t); o[1] = mix(78, 140, t); o[2] = mix(24, 50, t);
  }, a);
}

/** Create the city pools + materials. `m` = the jungle material set from createMaterials(). */
export function createCity(ctx, m) {
  const aniso = Math.min(4, ctx.renderer.capabilities.getMaxAnisotropy?.() || 1);
  const low = ctx.quality?.key === 'low';
  const bump = !low;
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, ...o });
  const plasterT = plasterTex(aniso), brickT = brickTex(aniso), panelT = panelTex(aniso);
  const mats = {
    cplaster: patch(std({ map: plasterT, ...(bump ? { bumpMap: plasterT, bumpScale: 1.0 } : {}) }), BOX_UV, 0.5),
    cbrick: patch(std({ map: brickT, roughness: 0.95, ...(bump ? { bumpMap: brickT, bumpScale: 2.2 } : {}) }), BOX_UV, 0.5),
    cpanel: patch(std({ map: panelT, roughness: 0.96, ...(bump ? { bumpMap: panelT, bumpScale: 1.0 } : {}) }), BOX_UV, 0.4),
    cglass: new THREE.MeshStandardMaterial({ color: 0x9db8c4, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.38, depthWrite: false }),
    cmetal: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.55 }),
    cleaf: new THREE.MeshLambertMaterial({ map: leafTex(aniso), emissive: 0x0a1204 }),
    cglow: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
  };
  if (bump) { lumaRough(mats.cplaster, 0.85, 1.06); lumaRough(mats.cbrick, 0.8, 1.08); lumaRough(mats.cpanel, 0.74, 1.08); }
  applyWorldEnv(bump ? m.env : null, [[mats.cmetal, 1.0], [mats.cglass, 1.3]]); // car paint / glass catch the sky probe
  const tod = ctx.settings?.timeOfDay;
  if (tod === 'night') mats.cglass.emissive = new THREE.Color(0x223344), mats.cglass.emissiveIntensity = 0.5;

  // surface sounds / dust for the new materials (core.js MATS is shared + mutable)
  Object.assign(MATS, {
    plaster: { snd: 'stone_break', dust: [0.8, 0.77, 0.7], frag: 2 },
    brick: { snd: 'stone_break', dust: [0.62, 0.42, 0.34], frag: 3 },
    glass: { snd: 'metal_hit', dust: [0.82, 0.9, 0.95], frag: 2 },
    cmetal: MATS.metal,
  });
  for (const k of CITY_REGION_POOLS) if (!REGION_POOLS.includes(k)) REGION_POOLS.push(k);

  const pools = {};
  const box = () => G.unitBox();
  const SPARE = { cplaster: 60, cbrick: 40, cpanel: 50, cglass: 40, cmetal: 40, cleaf: 6 };
  const leafGeo = () => { const g = new THREE.IcosahedronGeometry(0.5, low ? 1 : 2); return g; };
  for (let r = 0; r < REGION_N * REGION_N; r++) {
    for (const k of ['cplaster', 'cbrick', 'cpanel', 'cglass', 'cmetal']) pools[`${k}@${r}`] = new Pool(`${k}@${r}`, box(), mats[k], SPARE[k]);
    pools[`cleaf@${r}`] = new Pool(`cleaf@${r}`, leafGeo(), mats.cleaf, SPARE.cleaf);
  }
  pools.cglow = new Pool('cglow', box(), mats.cglow, 4);
  for (const k in pools) if (k.startsWith('cglass')) pools[k].noShadow = true;
  pools.cglow.noShadow = true;
  return { pools, mats };
}
