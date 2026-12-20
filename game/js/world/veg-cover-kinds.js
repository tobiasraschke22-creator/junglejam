// Ground cover kinds of the streamed vegetation (Bauplan 19 E13, used through veg-stream-meshes.js): heather and grass tufts as crossed alpha cards
// (12 triangles each, painted textures), the young pine reuses the spruce model at a small scale (veg-kinds.js 'conifer').
// Textures are painted once on a canvas (no files); every card pair is one InstancedMesh draw call (veg-stream.js).
import * as THREE from 'three';

const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
/** DataTexture from the canvas: transparent texels get the plant colour `bleed` (otherwise linear filtering blends black into the blade edges). */
function texture(c, bleed) {
  const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, a = src[i + 3];
    for (let k = 0; k < 3; k++) out[o + k] = a < 200 ? bleed[k] : src[i + k];
    out[o + 3] = a;
  }
  const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2;
  t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

/** `cards` crossed vertical cards, `w` wide and `h` high (base at y = 0), normals up so they light like the ground. */
export function cardGeometry(w, h, cards = 3) {
  const pos = [], uv = [], nor = [], idx = [];
  for (let q = 0; q < cards; q++) {
    const a = (q * Math.PI) / cards, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, o = q * 4;
    pos.push(-c, 0, -s, c, 0, s, c, h, s, -c, h, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let i = 0; i < 4; i++) nor.push(0, 1, 0);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  // back side as own quads (same up normals): a DoubleSide Lambert material would flip the normal and light the back of the card black
  const n0 = pos.length / 3;
  for (let q = 0; q < cards; q++) {
    const o = q * 4;
    for (let i = 0; i < 4; i++) { pos.push(pos[(o + i) * 3], pos[(o + i) * 3 + 1], pos[(o + i) * 3 + 2]); uv.push(uv[(o + i) * 2], uv[(o + i) * 2 + 1]); nor.push(0, 1, 0); }
    idx.push(n0 + o, n0 + o + 2, n0 + o + 1, n0 + o, n0 + o + 3, n0 + o + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
export const heatherGeometry = () => cardGeometry(1.15, 0.6, 3);
export const tuftGeometry = () => cardGeometry(0.95, 0.85, 3);

/** Heather: dense olive-green twiggy cushion with wiry brown stems and muted lilac flower heads on top. */
export function heatherTexture() {
  const [c, g] = canvas(128, 64), rnd = rng(31);
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {                                           // green-olive body (light colours: unlit cards read dark otherwise)
    const x = 4 + rnd() * 120, h = 14 + rnd() * 30, lean = (rnd() - 0.5) * 26;
    g.strokeStyle = ['#8a9446', '#7c8a3e', '#9aa052', '#6f7f38', '#a89a56'][(rnd() * 5) | 0]; g.lineWidth = 1.6 + rnd() * 1.6;
    g.beginPath(); g.moveTo(x, 66); g.quadraticCurveTo(x + lean * 0.3, 64 - h * 0.5, x + lean, 64 - h); g.stroke();
  }
  for (let i = 0; i < 26; i++) {                                           // taller flowering stems
    const x = 8 + rnd() * 112, h = 30 + rnd() * 28, lean = (rnd() - 0.5) * 20;
    g.strokeStyle = '#9a8a52'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x, 66); g.quadraticCurveTo(x + lean * 0.3, 64 - h * 0.5, x + lean, 64 - h); g.stroke();
    for (let k = 0; k < 4; k++) {
      const t = 0.7 + rnd() * 0.3, fx = x + lean * t * t + (rnd() - 0.5) * 3, fy = 64 - h * t;
      g.fillStyle = ['#c08bb4', '#b57aa8', '#cc9cc0', '#a86c9e'][(rnd() * 4) | 0];
      g.beginPath(); g.arc(fx, fy, 1.7 + rnd() * 1.3, 0, 6.2832); g.fill();
    }
  }
  return texture(c, [124, 138, 62]);
}

/** Grass tuft: curved blades in green, straw and olive, a few thin seed stalks. */
export function tuftTexture() {
  const [c, g] = canvas(128, 96), rnd = rng(53);
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = 8 + rnd() * 112, h = 34 + rnd() * 52, lean = (rnd() - 0.5) * 30;
    g.strokeStyle = ['#6f8f3a', '#8aa044', '#a8a050', '#587a30', '#c0b468'][(rnd() * 5) | 0]; g.lineWidth = 1.6 + rnd() * 1.8;
    g.beginPath(); g.moveTo(x, 98); g.quadraticCurveTo(x + lean * 0.2, 96 - h * 0.6, x + lean, 96 - h); g.stroke();
  }
  for (let i = 0; i < 5; i++) {                                              // seed stalks
    const x = 14 + rnd() * 100, h = 60 + rnd() * 26, lean = (rnd() - 0.5) * 12;
    g.strokeStyle = '#b8a766'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 98); g.lineTo(x + lean, 96 - h); g.stroke();
    g.fillStyle = '#9c8a4a'; g.fillRect(x + lean - 1.5, 96 - h - 6, 3, 8);
  }
  return texture(c, [122, 144, 64]);
}
