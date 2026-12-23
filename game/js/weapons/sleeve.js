// First-person uniform sleeve: forearm with a soft elbow, cloth folds that bunch up at the cuff and the elbow, hem and buckle tab.
// Same camouflage cloth as the soldiers (ai/body-geo.js). Runs along +Z, wrist at the origin.
import * as THREE from 'three';
import { makeCamoTexture } from '../ai/body-geo.js';

const RINGS = 34, SIDES = 18, LEN = 1.12, ELBOW = 0.36;
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));

export function sleeveTexture() {
  const src = makeCamoTexture(), S = src.image.width, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.drawImage(src.image, 0, 0);
  g.drawImage(src.image, 20, S - 12, 12, 12, 0, S - 12, 12, 12);        // cover the plain corner used by other body parts
  g.globalAlpha = 0.1; g.fillStyle = '#000';
  for (let i = 0; i < S; i += 2) g.fillRect(0, i, S, 1);                 // weave
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  src.dispose();
  return t;
}

/** side: +1 right arm, -1 left arm (elbow turns outwards). k = thickness. */
export function sleeveGeometry(side, k = 1) {
  const pos = [], uv = [], col = [], idx = [], dir = new THREE.Vector3(), c = new THREE.Vector3(0, 0, 0.05);
  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS, s = LEN * (0.45 * t + 0.55 * t * t), z = 0.05 + s;                           // rings close together at the wrist
    const bend = step(ELBOW - 0.09, ELBOW + 0.09, s);
    dir.set(side * 0.3 * bend, 0.16 * bend, 1).normalize();
    if (i) c.addScaledVector(dir, s - LEN * (0.45 * (t - 1 / RINGS) + 0.55 * (t - 1 / RINGS) ** 2));
    const hem = i < 3 ? [0.0375, 0.0405, 0.04][i] : 0;
    const r = hem || 0.036 + 0.019 * step(0.02, 0.2, s) - 0.004 * step(0.22, 0.34, s) + 0.016 * step(0.36, 0.6, s);
    const fold = hem ? 0 : 0.0018 + 0.0032 * bump(s, 0.075, 0.05) + 0.0052 * bump(s, ELBOW, 0.1) + 0.002 * step(0.5, 0.7, s);
    for (let j = 0; j <= SIDES; j++) {
      const a = (j / SIDES) * Math.PI * 2, w = Math.sin(s * 118 + Math.sin(a + side) * 2.1) * 0.7 + Math.sin(s * 61 - Math.cos(a * 2) * 1.6 + 1) * 0.6;
      const R = (r + fold * w) * k, x = Math.cos(a) * R * 1.03, y = Math.sin(a) * R * (1.02 - 0.06 * step(0.05, 0.2, s));
      pos.push(c.x + x, c.y + y, c.z);
      uv.push((j / SIDES) * 0.5, z * 1.45);
      const shade = (hem ? 0.72 : 0.84 + 0.17 * w) * (0.86 + 0.14 * Math.sin(a));                     // darker in the folds and underneath
      col.push(shade, shade, shade);
    }
  }
  const N = SIDES + 1;
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const p = i * N + j; idx.push(p, p + 1, p + N, p + 1, p + N + 1, p + N); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal;                                        // closed seam: same normal on the first and last column
  for (let i = 0; i <= RINGS; i++) { const p = i * N, q = p + SIDES; const x = n.getX(p) + n.getX(q), y = n.getY(p) + n.getY(q), z = n.getZ(p) + n.getZ(q), l = Math.hypot(x, y, z) || 1; n.setXYZ(p, x / l, y / l, z / l); n.setXYZ(q, x / l, y / l, z / l); }
  return g;
}
