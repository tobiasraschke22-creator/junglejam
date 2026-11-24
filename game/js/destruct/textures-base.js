// Canvas helpers shared by the procedural prop textures.
import * as THREE from 'three';

export function canvasTex(w, h, draw, aniso, repeat = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

/** Fill a canvas per pixel: fn(u, v, px[r,g,b,a]) with u,v in [0,1). */
export function paint(g, w, h, fn) {
  const img = g.createImageData(w, h);
  const d = img.data, px = [0, 0, 0, 255];
  let i = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      px[3] = 255;
      fn(x / w, y / h, px);
      d[i++] = px[0]; d[i++] = px[1]; d[i++] = px[2]; d[i++] = px[3];
    }
  }
  g.putImageData(img, 0, 0);
}
