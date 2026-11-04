// Procedural wall textures for the Berlin pools (plaster, brick, prefab panel, leaf). 256 px, tileable.
// Worn-in on purpose: chipped paint that shows the darker layer underneath, hairline + map cracks, patched repairs,
// efflorescence, rain streaks. The wall colour itself comes from the per-instance tint, so everything stays neutral here.
import * as THREE from 'three';
import { fbm, clamp01, mix, hash2 } from './noise.js';

export function tex(w, h, fn, aniso) {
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

/** Stucco: fine grain, drips, hairline cracks, flaked paint (darker brick-grey layer shows through), lighter patched repairs. */
export function plasterTex(a) {
  return tex(256, 256, (u, v, o) => {
    const n = fbm(u, v, 8, 8, 4, 3), f = fbm(u, v, 64, 64, 2, 9), s = fbm(u, v, 3, 3, 3, 21), g = fbm(u, v, 128, 128, 1, 61);
    const drip = Math.max(0, fbm(u, v, 20, 2, 3, 33) - 0.58) * 0.5;
    const cr = Math.abs(fbm(u, v, 4, 4, 3, 71) - 0.5), cr2 = Math.abs(fbm(u, v, 7, 5, 3, 83) - 0.5);
    const crack = cr < 0.007 || cr2 < 0.005 ? 0.74 : cr < 0.014 ? 0.92 : 1;
    let t = clamp01(0.77 + (n - 0.5) * 0.1 + (f - 0.5) * 0.18 + (g - 0.5) * 0.12 - Math.max(0, s - 0.62) * 0.45 - drip) * crack;
    let r = 236 * t, gg = 233 * t, b = 226 * t;
    const chip = fbm(u, v, 5, 5, 4, 101) + (g - 0.5) * 0.18;           // flaked-off paint
    if (chip > 0.7) {
      const k = clamp01((chip - 0.7) * 9), under = 0.52 + f * 0.3;     // reddish-grey old render beneath
      r = mix(r, 168 * under, k); gg = mix(gg, 140 * under, k); b = mix(b, 120 * under, k);
    } else if (chip < 0.2 && fbm(u, v, 3, 3, 2, 113) > 0.55) {        // patched repair: smoother, slightly lighter
      r = r * 1.05 + 4; gg = gg * 1.05 + 4; b = b * 1.04 + 3;
    }
    o[0] = r; o[1] = gg; o[2] = b;
  }, a);
}

/** Brick running bond with per-brick hue, soot, efflorescence, a few spalled bricks. */
export function brickTex(a) {
  return tex(256, 256, (u, v, o) => {
    const row = Math.floor(v * 16), off = row % 2 ? 0.5 : 0;
    const bu = (u * 8 + off) % 1, bv = (v * 16) % 1;
    const id = hash2(Math.floor(u * 8 + off), row, 5), id2 = hash2(Math.floor(u * 8 + off), row, 8);
    const n = fbm(u, v, 32, 32, 2, 13), big = fbm(u, v, 4, 4, 3, 17);
    const mortar = bu < 0.07 || bv < 0.12;
    if (mortar) { const k = 138 + n * 44 - (bv < 0.05 ? 18 : 0); o[0] = k; o[1] = k * 0.97; o[2] = k * 0.92; return; }
    const edge = Math.min(bu - 0.07, 0.99 - bu, (bv - 0.12) * 0.5, 0.99 - bv);
    const k = (0.7 + id * 0.3 + (n - 0.5) * 0.3 - Math.max(0, 0.04 - edge) * 3) * (0.9 + big * 0.2);
    const warm = 0.9 + id2 * 0.2;
    o[0] = 148 * k * warm; o[1] = 78 * k; o[2] = (58 + (id2 - 0.5) * 16) * k;
    if (id > 0.96) { o[0] *= 0.62; o[1] *= 0.7; o[2] *= 0.75; }                  // dark clinker brick
    else if (id2 > 0.95) { o[0] = o[0] * 0.55 + 90; o[1] = o[1] * 0.55 + 70; o[2] = o[2] * 0.55 + 60; }   // spalled / pale
    const soot = Math.max(0, fbm(u, v, 3, 3, 3, 41) - 0.6) * 1.1;
    o[0] *= 1 - soot * 0.5; o[1] *= 1 - soot * 0.35; o[2] *= 1 - soot * 0.2;
    const salt = Math.max(0, fbm(u, v, 6, 3, 3, 47) - 0.66) * 3;                // white efflorescence blooms
    o[0] += salt * 60; o[1] += salt * 64; o[2] += salt * 62;
  }, a);
}

/** Weathered prefab concrete: grain, pits, tie holes, rain streaks, stained joints, a few exposed-rebar rust marks. */
export function panelTex(a) {
  return tex(256, 256, (u, v, o) => {
    const n = fbm(u, v, 6, 6, 4, 31), f = fbm(u, v, 48, 48, 2, 7), g = fbm(u, v, 128, 128, 1, 91);
    const streak = fbm(u, v, 28, 2, 3, 77), streak2 = fbm(u, v, 9, 1, 2, 97);
    const pit = Math.max(0, fbm(u, v, 60, 60, 2, 53) - 0.7) * 2.2;
    const hairline = Math.abs(fbm(u, v, 5, 5, 3, 59) - 0.5) < 0.006 ? 0.8 : 1;
    let t = 0.66 + (n - 0.5) * 0.07 + (f - 0.5) * 0.12 + (g - 0.5) * 0.16 - pit * 0.2 - Math.max(0, streak - 0.55) * 0.5 - Math.max(0, streak2 - 0.6) * 0.3;
    const hx = (u * 4) % 1 - 0.5, hy = (v * 4) % 1 - 0.5;
    if (hx * hx + hy * hy < 0.0011) t *= 0.62;
    if (v < 0.02 || v > 0.985) t *= 0.78;                                        // panel joint, stained
    t = clamp01(t) * hairline;
    o[0] = 186 * t; o[1] = 189 * t; o[2] = 190 * t;
    const rust = Math.max(0, fbm(u, v, 9, 9, 3, 107) - 0.7) * 3;
    if (rust > 0) { o[0] += rust * 34; o[1] -= rust * 4; o[2] -= rust * 18; }
  }, a);
}

export function leafTex(a) {
  return tex(128, 128, (u, v, o) => {
    const n = fbm(u, v, 12, 12, 3, 5), f = fbm(u, v, 40, 40, 2, 15);
    const t = clamp01(0.55 + (n - 0.5) * 0.8 + (f - 0.5) * 0.5);
    o[0] = mix(34, 88, t); o[1] = mix(78, 140, t); o[2] = mix(24, 50, t);
  }, a);
}
