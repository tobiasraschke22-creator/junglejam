// Shared PBR materials for the first-person weapon models.
import * as THREE from 'three';
import { woodTexture, camoTexture, gloveTexture } from './textures.js';

export function makeMaterials(env) {
  const std = (o) => new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1.0, ...o });
  const wood = woodTexture(), camo = camoTexture(), glove = gloveTexture();
  camo.repeat.set(2, 3);
  return {
    metal: std({ color: 0x474d54, metalness: 0.95, roughness: 0.36, envMapIntensity: 1.35 }),
    dark: std({ color: 0x25282c, metalness: 0.85, roughness: 0.42, envMapIntensity: 1.2 }),
    steel: std({ color: 0x8c939a, metalness: 0.95, roughness: 0.3, envMapIntensity: 1.2 }),
    brass: std({ color: 0xc9a24a, metalness: 1.0, roughness: 0.3 }),
    polymer: std({ color: 0x3a3e42, metalness: 0.1, roughness: 0.55, envMapIntensity: 1.2 }),
    rubber: std({ color: 0x131415, metalness: 0.0, roughness: 0.92, envMapIntensity: 0.3 }),
    wood: std({ color: 0xb5a590, map: wood, metalness: 0.0, roughness: 0.62, envMapIntensity: 0.5 }),
    olive: std({ color: 0x4d5a33, metalness: 0.45, roughness: 0.5 }),
    glass: std({ color: 0x2b5766, metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.55, envMapIntensity: 1.6 }),
    dot: new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false }),
    sleeve: std({ color: 0xffffff, map: camo, metalness: 0, roughness: 0.95, envMapIntensity: 0.2 }),
    glove: std({ color: 0xffffff, map: glove, metalness: 0, roughness: 0.8, envMapIntensity: 0.3 }),
    cuff: std({ color: 0x1d2118, metalness: 0, roughness: 0.9, envMapIntensity: 0.2 }),
  };
}
