// Far picture of a card tree: the close model is photographed once from the side while loading and read back into a normal texture (survives a lost
// graphics context, own mip chain). So a tree keeps its shape and colour when it turns from a model into two crossed cards.
import * as THREE from 'three';
import { bleedTexture } from './veg-trees.js';

export function bakeFar(renderer, geo, map, W = 128, H = 256) {
  geo.computeBoundingBox();
  const b = geo.boundingBox, r = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 0.96, h = b.max.y;
  const S = 2, rt = new THREE.WebGLRenderTarget(W * S, H * S), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-r, r, h, 0, 0.1, r * 4 + 1);
  const mat = new THREE.MeshBasicMaterial({ map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor = sRGBTransferOETF(gl_FragColor);').replace('#include <tonemapping_fragment>', ''); };
  scene.add(new THREE.Mesh(geo, mat)); cam.position.set(0, 0, r * 2 + 0.5);
  const old = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(), sh = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam);
  const px = new Uint8Array(W * S * H * S * 4); renderer.readRenderTargetPixels(rt, 0, 0, W * S, H * S, px);
  renderer.setRenderTarget(old); renderer.setClearColor(col, al); renderer.shadowMap.enabled = sh;
  rt.dispose(); mat.dispose();
  const out = new Uint8ClampedArray(W * H * 4), mean = [0, 0, 0]; let n = 0;                 // 2 x 2 box filter, alpha = share of covered samples
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let a = 0; const c = [0, 0, 0];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = ((y * S + j) * W * S + x * S + i) * 4; if (px[o + 3] > 60) { a++; for (let k = 0; k < 3; k++) c[k] += px[o + k]; } }
    const o = (y * W + x) * 4;
    if (a) { for (let k = 0; k < 3; k++) { out[o + k] = c[k] / a; mean[k] += c[k] / a; } n++; }
    out[o + 3] = (a / (S * S)) * 255;
  }
  return { tex: bleedTexture(out, W, H, n ? mean.map((v) => v / n) : [60, 90, 50], false), unitR: r, unitH: h };
}
