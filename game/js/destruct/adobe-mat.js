// Mud-brick ('adobe') texture for the Gebirge houses and walls: warm sandy earth with straw flecks, hairline cracks and dust streaks.
import * as THREE from 'three';
import { fbm, clamp01, mix } from './noise.js';

export function adobeTexture(aniso = 4) {
  const w = 256, c = document.createElement('canvas');
  c.width = c.height = w;
  const g = c.getContext('2d'), img = g.createImageData(w, w), d = img.data;
  let i = 0;
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const u = x / w, v = y / w;
      const n1 = fbm(u, v, 4, 4, 5, 171), n2 = fbm(u, v, 22, 22, 3, 173), fleck = clamp01((fbm(u, v, 90, 90, 1, 175) - 0.7) * 6);
      const crack = Math.abs(fbm(u, v, 6, 6, 3, 177) - 0.5) < 0.007 ? 0.7 : 1, streak = clamp01((fbm(u, v, 14, 1.6, 3, 179) - 0.55) * 2.5);
      const t = clamp01(0.6 + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.3 - streak * 0.1) * crack;
      d[i++] = mix(122, 204, t) * (1 - fleck * 0.25);
      d[i++] = mix(98, 166, t) * (1 - fleck * 0.2);
      d[i++] = mix(66, 120, t) * (1 - fleck * 0.3);
      d[i++] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}
