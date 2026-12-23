// Shared PBR materials for the first-person weapon models.
import * as THREE from 'three';
import { sleeveTexture } from './sleeve.js';
import { noSnow } from '../world/snow-cover.js';
import { wear } from './materials-wear.js';
import { woodTexture, metalDetail, polymerDetail, tacGloveTexture } from './textures.js';

export function makeMaterials(env, rich = false) {
  const std = (o) => noSnow(new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1.0, ...o }));
  const wood = woodTexture(), glove = tacGloveTexture();
  const [metalMap, metalBump] = metalDetail();
  const [polyMap, polyBump] = polymerDetail();
  const M = {
    // parkerized receiver / barrel metal with grain + edge-wear flecks
    metal: std({ color: 0x59626a, map: metalMap, bumpMap: metalBump, bumpScale: 0.6, roughnessMap: metalBump, metalness: 0.9, roughness: 0.62, envMapIntensity: 1.3 }),
    dark: std({ color: 0x26373e, map: metalMap, bumpMap: metalBump, bumpScale: 0.5, roughnessMap: metalBump, metalness: 0.85, roughness: 0.6, envMapIntensity: 1.1 }),
    steel: std({ color: 0xb6c4c5, map: metalMap, bumpMap: metalBump, bumpScale: 0.3, metalness: 0.95, roughness: 0.34, envMapIntensity: 1.3 }),
    brass: std({ color: 0xe6a24e, metalness: 1.0, roughness: 0.3 }),
    polymer: std({ color: 0x475550, map: polyMap, bumpMap: polyBump, bumpScale: 0.9, metalness: 0.05, roughness: 0.7, envMapIntensity: 0.9 }),
    tan: std({ color: 0x9c8762, map: polyMap, bumpMap: polyBump, bumpScale: 0.9, metalness: 0.03, roughness: 0.74, envMapIntensity: 0.8 }),
    rubber: std({ color: 0x151617, map: polyMap, bumpMap: polyBump, bumpScale: 1.2, metalness: 0.0, roughness: 0.95, envMapIntensity: 0.25 }),
    wood: std({ color: 0xb5a590, map: wood, metalness: 0.0, roughness: 0.55, envMapIntensity: 0.55 }),
    olive: std({ color: 0x59603f, map: polyMap, bumpMap: polyBump, bumpScale: 0.5, metalness: 0.15, roughness: 0.66, envMapIntensity: 0.8 }),
    red: std({ color: 0x9c1f16, map: polyMap, metalness: 0.0, roughness: 0.55, envMapIntensity: 0.7 }),
    glass: std({ color: 0x2b5766, metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.55, envMapIntensity: 1.6 }),
    dot: new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false }),
    sleeve: std({ color: 0xb2b68e, map: sleeveTexture(), vertexColors: true, metalness: 0, roughness: 0.98, envMapIntensity: 0.15 }),
    glove: std({ color: 0xffffff, map: glove, bumpMap: polyBump, bumpScale: 0.5, metalness: 0, roughness: 0.85, envMapIntensity: 0.25 }),
    cuff: std({ color: 0x1b1d1a, map: glove, metalness: 0, roughness: 0.92, envMapIntensity: 0.15 }),
    pad: std({ color: 0x45483f, metalness: 0.0, roughness: 0.8, envMapIntensity: 0.2 }),
    strap: std({ color: 0x15171a, metalness: 0.3, roughness: 0.5, envMapIntensity: 0.6 }),
  };
  M.wood.userData.uv = 5;   // texture repeats per metre for gunparts.js (the other maps repeat on their own)
  if (rich) {   // Mittel+: worn edges, scratches, gloss where bare metal shows (materials-wear.js)
    wear(M.metal, 'metal', { col: [0.62, 0.64, 0.66], amt: 0.45, rough: 0.3, metal: 1.0, scr: 0.2, cells: 5 });
    wear(M.dark, 'dark', { col: [0.5, 0.52, 0.54], amt: 0.45, rough: 0.32, metal: 1.0, scr: 0.17, cells: 5 });
    wear(M.steel, 'steel', { col: [0.8, 0.82, 0.84], amt: 0.4, rough: 0.2, metal: 1.0, scr: 0.12, cells: 6 });
    wear(M.polymer, 'poly', { col: [0.3, 0.31, 0.32], amt: 0.5, rough: 0.5, metal: 0.05, scr: 0.1, cells: 4, lo: 0.5 });
    wear(M.tan, 'tan', { col: [0.42, 0.37, 0.28], amt: 0.45, rough: 0.55, metal: 0.03, scr: 0.1, cells: 4, lo: 0.5 });
    wear(M.wood, 'wood', { col: [0.55, 0.42, 0.28], amt: 0.45, rough: 0.35, metal: 0.0, scr: 0.1, cells: 3 });
  }
  return M;
}
