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
import { addWear } from './mat-wear.js';
import { chamferBox } from './mat-bevel.js';
import { addGlassLife } from './mat-glass.js';
import { applyWorldEnv } from '../render/envmap.js';
import { plasterTex, brickTex, panelTex, leafTex } from './city-mat-tex.js';
import { addGrime } from './city-grime.js';
import { greenGeometry, greenMaterial } from './city-green.js';
import { litGlass } from './city-glass.js';
import { addRain } from './city-rain.js';
import { graffitiAtlas, addGraffiti } from './city-graffiti.js';

export const CITY_REGION_POOLS = ['cplaster', 'cbrick', 'cpanel', 'cglass', 'cmetal', 'ccar', 'cleaf'];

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
  mats.cgreen = greenMaterial(aniso, m.uTime, !low);
  if (bump) {   // medium/high: clear-coated car paint, edge wear + patina on walls / paint, glass fresnel + curtains / rooms behind the panes
    const paint = () => new THREE.MeshPhysicalMaterial({ color: mats.cmetal.color, roughness: 0.38, metalness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.18 });
    mats.cmetal = paint();
    mats.ccar = paint();   // car body + cabin + wheels: own pool with the rounded chamfer box (medium+), everything else metal keeps the plain box
    lumaRough(mats.cplaster, 0.85, 1.06); lumaRough(mats.cbrick, 0.8, 1.08); lumaRough(mats.cpanel, 0.74, 1.08);
    addWear(mats.cplaster, 'plaster'); addWear(mats.cbrick, 'brick'); addWear(mats.cpanel, 'concrete'); addWear(mats.cmetal, 'metal'); addWear(mats.ccar, 'metal', { chamfer: 0.06 });
  }
  for (const k of ['cplaster', 'cbrick', 'cpanel']) addGrime(mats[k], { cheap: low, strength: k === 'cpanel' ? 0.9 : 1 });   // soot / rain runs / damp patches from world position
  for (const k of ['cmetal', 'ccar']) if (mats[k]) addGrime(mats[k], { cheap: low, strength: 0.8, band: 0.8, runs: false });   // road dirt on the lower body of cars (and pole feet)
  if (!low) { const gt = graffitiAtlas(aniso); for (const k of ['cbrick', 'cpanel']) addGraffiti(mats[k], gt); }   // tags + drips on street-level brick / concrete (not the plaster interiors)
  applyWorldEnv(bump ? m.env : null, [[mats.cmetal, 1.0], [mats.ccar, 1.0], [mats.cglass, 1.3]].filter((e) => e[0])); // car paint / glass catch the sky probe
  const tod = ctx.settings?.timeOfDay;
  if (tod === 'night') mats.cglass.emissive = new THREE.Color(0x223344), mats.cglass.emissiveIntensity = 0.5;
  if (tod === 'night' || tod === 'dusk') litGlass(mats.cglass, tod === 'night' ? 1.7 : 1.1);   // warm lit windows (tinted panes only)
  if (bump) addGlassLife(mats.cglass, tod === 'night' ? 0.18 : tod === 'dusk' ? 0.55 : 1);
  if (!low) { addRain(mats.cglass, 'glass', m.uTime); addRain(mats.cmetal, 'roof', m.uTime); addRain(mats.ccar, 'roof', m.uTime); }   // beads / runs on panes, splash rings + sheen on car roofs (only while FX.uWet > 0)

  // surface sounds / dust for the new materials (core.js MATS is shared + mutable)
  Object.assign(MATS, {
    plaster: { snd: 'stone_break', dust: [0.8, 0.77, 0.7], frag: 2 },
    brick: { snd: 'stone_break', dust: [0.62, 0.42, 0.34], frag: 3 },
    glass: { snd: 'glass_break', dust: [0.82, 0.9, 0.95], frag: 2 },
    cmetal: MATS.metal,
    ccar: MATS.metal,
  });
  for (const k of CITY_REGION_POOLS) if (!REGION_POOLS.includes(k)) REGION_POOLS.push(k);

  const pools = {};
  const box = () => G.unitBox();
  const SPARE = { cplaster: 60, cbrick: 40, cpanel: 50, cglass: 40, cmetal: 40, ccar: 12, cleaf: 6 };
  const leafGeo = () => { const g = new THREE.IcosahedronGeometry(0.5, low ? 1 : 2); return g; };
  for (let r = 0; r < REGION_N * REGION_N; r++) {
    for (const k of ['cplaster', 'cbrick', 'cpanel', 'cglass', 'cmetal']) pools[`${k}@${r}`] = new Pool(`${k}@${r}`, box(), mats[k], SPARE[k]);
    if (bump) pools[`ccar@${r}`] = new Pool(`ccar@${r}`, chamferBox(), mats.ccar, SPARE.ccar);
    pools[`cleaf@${r}`] = new Pool(`cleaf@${r}`, leafGeo(), mats.cleaf, SPARE.cleaf);
  }
  pools.cglow = new Pool('cglow', box(), mats.cglow, 4);
  pools.cgreen = new Pool('cgreen', greenGeometry(), mats.cgreen, 8);   // grass / shrubs / ivy: one draw call for the whole city
  pools.cgreen.noShadow = true;
  for (const k in pools) if (k.startsWith('cglass')) pools[k].noShadow = true;
  pools.cglow.noShadow = true;
  return { pools, mats };
}
