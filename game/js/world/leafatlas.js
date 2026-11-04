// Procedural vegetation atlas (4x4 cells) drawn with the 2D canvas API: bark, fern, palm frond,
// canopy leaves, banana leaf, bush, liana, grass tuft, rock, broad leaf, flowers.
// RGB is filled with a leaf-like background under the alpha mask so mip-mapping does not
// produce dark halos around cut-out leaves.
import * as THREE from 'three';
import { mulberry32 } from '../core/noise.js';

export const CELL = { bark: 0, fern: 1, palm: 2, canopy: 3, banana: 4, bush: 5, liana: 6, grass: 7, rock: 8, broad: 9, flower: 10 };
const BG = {
  bark: '#5b4a39', fern: '#35601f', palm: '#34601f', canopy: '#26461a', banana: '#4d8328', bush: '#2f5a20',
  liana: '#2b4a1c', grass: '#4c7326', rock: '#7a7468', broad: '#2f5f22', flower: '#35601f',
};

/** UV rectangle of a cell (inset to avoid bleeding): returns [u0, v0, u1, v1], v up. */
export function cellUV(name) {
  const i = CELL[name], col = i % 4, row = Math.floor(i / 4);
  const e = 0.004;
  return [col / 4 + e, 1 - (row + 1) / 4 + e, (col + 1) / 4 - e, 1 - row / 4 - e];
}

function leaf(c, x, y, len, wid, rot, fill, vein, veinW = 0.1) {
  c.save();
  c.translate(x, y); c.rotate(rot);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(-len / 2, 0);
  c.quadraticCurveTo(-len * 0.1, -wid, len / 2, 0);
  c.quadraticCurveTo(-len * 0.1, wid, -len / 2, 0);
  c.fill();
  if (vein) { c.strokeStyle = vein; c.lineWidth = Math.max(0.7, wid * veinW); c.beginPath(); c.moveTo(-len / 2, 0); c.lineTo(len / 2, 0); c.stroke(); }
  c.restore();
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const GREENS_D = ['#244417', '#2c5219', '#33601f', '#3b6c23', '#2a4c1a'];
const GREENS_L = ['#4b8128', '#5c9430', '#6aa337', '#548a2a', '#79ad3e'];

const DRAW = {
  bark(c, S, rng) {
    c.fillStyle = '#6b5b4b'; c.fillRect(0, 0, S, S);
    const wob = (x, y, k, a, ph) => x + Math.sin((y / S) * Math.PI * 2 * k + ph) * a * S;
    const line = (x, k, a, ph, style, w) => {
      c.strokeStyle = style; c.lineWidth = w;
      for (const ox of [-S, 0, S]) {
        c.beginPath();
        for (let y = 0; y <= S; y += S / 24) { const px = wob(x, y, k, a, ph) + ox; y ? c.lineTo(px, y) : c.moveTo(px, y); }
        c.stroke();
      }
    };
    for (let i = 0; i < 140; i++) { // soft ridges
      const light = rng() < 0.5;
      line(rng() * S, 1 + Math.floor(rng() * 2), 0.006 + rng() * 0.012, rng() * 6.28,
        light ? `rgba(160,140,115,${0.10 + rng() * 0.16})` : `rgba(40,30,22,${0.10 + rng() * 0.2})`, (0.008 + rng() * 0.03) * S);
    }
    for (let i = 0; i < 34; i++) line(rng() * S, 1 + Math.floor(rng() * 3), 0.01 + rng() * 0.02, rng() * 6.28, 'rgba(18,12,8,0.62)', (0.003 + rng() * 0.006) * S); // deep fissures
    for (let i = 0; i < 40; i++) line(rng() * S, 1 + Math.floor(rng() * 2), 0.008 + rng() * 0.02, rng() * 6.28, `rgba(175,150,120,${0.10 + rng() * 0.14})`, (0.003 + rng() * 0.006) * S); // lit ridge crests
    for (let i = 0; i < 26; i++) { // short horizontal growth checks across the ridges
      const x = rng() * S, y = rng() * S, w = (0.02 + rng() * 0.05) * S;
      c.fillStyle = 'rgba(22,15,10,0.35)';
      for (const ox of [-S, 0, S]) c.fillRect(x + ox, y, w, (0.002 + rng() * 0.004) * S);
    }
    for (let i = 0; i < 90; i++) { // mottled lichen / moss, very faint
      const x = rng() * S, y = rng() * S, r = (0.02 + rng() * 0.05) * S;
      c.fillStyle = rng() < 0.6 ? 'rgba(85,110,55,0.10)' : 'rgba(170,170,150,0.09)';
      for (const ox of [-S, 0, S]) { c.beginPath(); c.ellipse(x + ox, y, r * 0.7, r * 1.5, 0, 0, 6.28); c.fill(); }
    }
  },

  fern(c, S, rng) {
    const pt = (t) => [S * (0.5 + 0.05 * Math.sin(t * 2.4)), S * (1 - t * 0.97)];
    c.strokeStyle = '#4c7a2a'; c.lineWidth = S * 0.018; c.beginPath();
    for (let i = 0; i <= 20; i++) { const [x, y] = pt(i / 20); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
    const N = 34;
    for (let i = 0; i < N; i++) {
      const t = 0.07 + 0.9 * (i / N);
      const [x, y] = pt(t);
      const L = S * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)), 0.75) * (1 - 0.18 * t);
      for (const side of [-1, 1]) {
        const a = 1.12 - t * 0.28 + (rng() - 0.5) * 0.12;
        const dx = side * Math.sin(a), dy = -Math.cos(a);
        const col = t > 0.6 ? pick(rng, GREENS_L) : pick(rng, GREENS_D);
        leaf(c, x + dx * L / 2, y + dy * L / 2, L, L * 0.17, Math.atan2(dy, dx), col, 'rgba(120,170,70,0.35)', 0.08);
      }
    }
    leaf(c, ...pt(0.99), S * 0.1, S * 0.03, -Math.PI / 2, '#5c9430', null);
  },

  palm(c, S, rng) {
    const pt = (t) => [S * (0.5 + 0.1 * Math.sin(t * 1.6)), S * (1 - t * 0.98)];
    c.strokeStyle = '#5d8a33'; c.lineWidth = S * 0.02; c.beginPath();
    for (let i = 0; i <= 20; i++) { const [x, y] = pt(i / 20); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
    const N = 46;
    for (let i = 0; i < N; i++) {
      const t = 0.1 + 0.88 * (i / N);
      const [x, y] = pt(t);
      const L = S * 0.34 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)), 0.6);
      for (const side of [-1, 1]) {
        const a = 0.75 + (rng() - 0.5) * 0.12;
        const dx = side * Math.sin(a), dy = -Math.cos(a) + 0.28;
        const m = Math.hypot(dx, dy);
        const col = pick(rng, rng() < 0.5 ? GREENS_D : GREENS_L);
        leaf(c, x + (dx / m) * L / 2, y + (dy / m) * L / 2, L, L * 0.06, Math.atan2(dy, dx), col, null);
      }
    }
  },

  canopy(c, S, rng) {
    c.strokeStyle = '#3a2d1c'; c.lineWidth = S * 0.012;
    for (let i = 0; i < 7; i++) { const a = rng() * 6.28, l = S * (0.15 + rng() * 0.25); c.beginPath(); c.moveTo(S / 2, S / 2); c.lineTo(S / 2 + Math.cos(a) * l, S / 2 + Math.sin(a) * l); c.stroke(); }
    for (let i = 0; i < 150; i++) {
      const a = rng() * 6.28, r = Math.pow(rng(), 0.7) * S * 0.44;
      const x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r * 0.92;
      const len = S * (0.12 + rng() * 0.16);
      const lightness = Math.cos(a - 4.2) * 0.5 + 0.5; // brighter on one side
      const col = rng() < 0.25 + lightness * 0.35 ? pick(rng, GREENS_L) : pick(rng, GREENS_D);
      leaf(c, x, y, len, len * 0.3, a + (rng() - 0.5) * 1.6, col, 'rgba(140,190,90,0.3)', 0.07);
    }
  },

  banana(c, S, rng) {
    const w = (t) => S * 0.47 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.8);
    const g = c.createLinearGradient(S * 0.05, 0, S * 0.95, 0);
    g.addColorStop(0, '#3f7222'); g.addColorStop(0.5, '#5f9a30'); g.addColorStop(1, '#3d6e21');
    c.fillStyle = g; c.beginPath();
    const n = 40;
    for (let i = 0; i <= n; i++) { const t = i / n; const x = S * 0.5 - w(t), y = S * (0.99 - t * 0.97); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    for (let i = n; i >= 0; i--) { const t = i / n; c.lineTo(S * 0.5 + w(t), S * (0.99 - t * 0.97)); }
    c.fill();
    c.strokeStyle = 'rgba(190,220,120,0.55)'; c.lineWidth = S * 0.018;
    c.beginPath(); c.moveTo(S / 2, S * 0.99); c.lineTo(S / 2, S * 0.03); c.stroke();
    c.lineWidth = 1; c.strokeStyle = 'rgba(170,215,110,0.25)';
    for (let i = 0; i < 46; i++) {
      const t = 0.03 + i * 0.02, y = S * (0.99 - t * 0.97);
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(S / 2, y); c.lineTo(S / 2 + s * w(t + 0.04) * 0.97, y - S * 0.07); c.stroke(); }
    }
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7; i++) { // torn edges
      const t = 0.2 + rng() * 0.7, s = rng() < 0.5 ? -1 : 1, y = S * (0.99 - t * 0.97), x = S / 2 + s * w(t);
      c.beginPath(); c.moveTo(x + s * 4, y - S * 0.02); c.lineTo(x - s * S * (0.12 + rng() * 0.14), y + S * 0.03); c.lineTo(x + s * 4, y + S * 0.03); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  },

  bush(c, S, rng) {
    for (let i = 0; i < 70; i++) {
      const a = rng() * 6.28, r = Math.sqrt(rng()) * S * 0.38;
      const x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r;
      const len = S * (0.14 + rng() * 0.1);
      const col = rng() < 0.35 ? pick(rng, GREENS_L) : pick(rng, GREENS_D);
      leaf(c, x, y, len, len * 0.36, rng() * 6.28, col, 'rgba(150,200,100,0.3)', 0.08);
    }
  },

  liana(c, S, rng) {
    const sx = (y) => S * (0.5 + 0.09 * Math.sin((y / S) * Math.PI * 2));
    c.strokeStyle = '#3b2c1a'; c.lineWidth = S * 0.03; c.beginPath();
    for (let y = 0; y <= S; y += S / 30) { y ? c.lineTo(sx(y), y) : c.moveTo(sx(y), y); }
    c.stroke();
    c.strokeStyle = '#4e3a22'; c.lineWidth = S * 0.012; c.beginPath();
    for (let y = 0; y <= S; y += S / 30) { const x = sx(y) + S * 0.025; y ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.stroke();
    for (let i = 0; i < 16; i++) {
      const y = (i + 0.5) / 16 * S, side = i % 2 ? 1 : -1, len = S * (0.14 + rng() * 0.08);
      const x = sx(y) + side * len * 0.45;
      leaf(c, x, y, len, len * 0.42, side > 0 ? -0.5 + rng() * 0.5 : Math.PI + 0.5 - rng() * 0.5, pick(rng, rng() < 0.5 ? GREENS_D : GREENS_L), 'rgba(160,210,110,0.3)', 0.08);
    }
  },

  grass(c, S, rng) {
    for (let i = 0; i < 26; i++) {
      const x0 = S * (0.18 + rng() * 0.64), top = S * (0.08 + rng() * 0.5), lean = (rng() - 0.5) * S * 0.34, w = S * (0.02 + rng() * 0.02);
      const g = c.createLinearGradient(0, S, 0, top);
      g.addColorStop(0, '#2f5319'); g.addColorStop(1, rng() < 0.3 ? '#9bbd4a' : '#6f9a35');
      c.fillStyle = g; c.beginPath();
      c.moveTo(x0 - w, S);
      c.quadraticCurveTo(x0 - w * 0.8 + lean * 0.2, (S + top) / 2, x0 + lean, top);
      c.quadraticCurveTo(x0 + w * 0.8 + lean * 0.2, (S + top) / 2, x0 + w, S);
      c.fill();
    }
  },

  rock(c, S, rng) {
    c.fillStyle = '#7b7569'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 46; i++) {
      c.fillStyle = rng() < 0.5 ? `rgba(40,38,34,${0.12 + rng() * 0.2})` : `rgba(190,182,164,${0.1 + rng() * 0.2})`;
      c.beginPath();
      const cx = rng() * S, cy = rng() * S;
      for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.28 + rng(), r = S * (0.05 + rng() * 0.18); k ? c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      c.fill();
    }
    c.strokeStyle = 'rgba(24,22,20,0.7)';
    for (let i = 0; i < 12; i++) {
      c.lineWidth = 0.5 + rng() * 1.5; c.beginPath();
      let x = rng() * S, y = rng() * S; c.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (rng() - 0.5) * S * 0.2; y += (rng() - 0.5) * S * 0.2; c.lineTo(x, y); }
      c.stroke();
    }
    for (let i = 0; i < 2600; i++) { c.fillStyle = rng() < 0.5 ? 'rgba(30,28,24,0.35)' : 'rgba(210,200,180,0.3)'; c.fillRect(rng() * S, rng() * S, 1.4, 1.4); }
    for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(85,115,52,0.3)'; c.beginPath(); c.ellipse(rng() * S, rng() * S * 0.6, S * (0.04 + rng() * 0.1), S * 0.05, 0, 0, 6.28); c.fill(); }
  },

  broad(c, S, rng) {
    // long stalk + big arrow-shaped leaf with strong veins
    c.strokeStyle = '#5a7f2c'; c.lineWidth = S * 0.025; c.beginPath(); c.moveTo(S / 2, S); c.lineTo(S / 2, S * 0.5); c.stroke();
    const g = c.createLinearGradient(0, S * 0.1, 0, S * 0.6);
    g.addColorStop(0, '#5fa032'); g.addColorStop(1, '#2f6a22');
    c.fillStyle = g; c.beginPath();
    c.moveTo(S / 2, S * 0.62);
    c.bezierCurveTo(S * 0.05, S * 0.62, S * 0.02, S * 0.22, S / 2, S * 0.03);
    c.bezierCurveTo(S * 0.98, S * 0.22, S * 0.95, S * 0.62, S / 2, S * 0.62);
    c.fill();
    c.strokeStyle = 'rgba(190,225,130,0.55)'; c.lineWidth = S * 0.012;
    c.beginPath(); c.moveTo(S / 2, S * 0.62); c.lineTo(S / 2, S * 0.06); c.stroke();
    c.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      const y = S * (0.56 - i * 0.052), wv = S * 0.36 * Math.sin(Math.PI * (0.1 + i * 0.1));
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(S / 2, y); c.quadraticCurveTo(S / 2 + s * wv * 0.5, y - S * 0.06, S / 2 + s * wv, y - S * 0.02); c.stroke(); }
    }
  },

  flower(c, S, rng) {
    c.strokeStyle = '#4c7a2a'; c.lineWidth = S * 0.025; c.beginPath(); c.moveTo(S / 2, S); c.quadraticCurveTo(S * 0.45, S * 0.6, S / 2, S * 0.25); c.stroke();
    for (let i = 0; i < 4; i++) leaf(c, S * (0.5 + (i % 2 ? 0.2 : -0.2)), S * (0.85 - i * 0.07), S * 0.38, S * 0.1, i % 2 ? -0.7 : Math.PI + 0.7, pick(rng, GREENS_D), 'rgba(150,200,100,0.3)');
    for (let i = 0; i < 8; i++) { // heliconia-style bracts
      const y = S * (0.5 - i * 0.045), x = S * 0.5 + (i % 2 ? 1 : -1) * S * 0.07;
      c.save(); c.translate(x, y); c.rotate(i % 2 ? 0.7 : -0.7);
      c.fillStyle = i % 3 ? '#d4321f' : '#e8661f';
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(S * 0.1, -S * 0.04, S * 0.2, 0); c.quadraticCurveTo(S * 0.1, S * 0.05, 0, 0); c.fill();
      c.strokeStyle = '#f2c230'; c.lineWidth = 1.5; c.stroke();
      c.restore();
    }
  },
};

export function buildLeafAtlas(size, aniso) {
  const A = size, S = A / 4;
  const alphaCv = document.createElement('canvas'); alphaCv.width = alphaCv.height = A;
  const colCv = document.createElement('canvas'); colCv.width = colCv.height = A;
  const ac = alphaCv.getContext('2d', { willReadFrequently: true });
  const cc = colCv.getContext('2d', { willReadFrequently: true });
  for (const [name, i] of Object.entries(CELL)) {
    const col = i % 4, row = Math.floor(i / 4);
    const rng = mulberry32(100 + i * 7);
    ac.save(); ac.translate(col * S, row * S);
    ac.beginPath(); ac.rect(0, 0, S, S); ac.clip();
    DRAW[name](ac, S, rng);
    ac.restore();
    // colour canvas: background fill, then the (transparent) drawing on top
    cc.fillStyle = BG[name]; cc.fillRect(col * S, row * S, S, S);
  }
  cc.drawImage(alphaCv, 0, 0);
  const a = ac.getImageData(0, 0, A, A).data;
  const rgb = cc.getImageData(0, 0, A, A).data;
  const out = new Uint8Array(A * A * 4);
  for (let y = 0; y < A; y++) { // flip rows: canvas top -> v = 1
    const src = y * A * 4, dst = (A - 1 - y) * A * 4;
    for (let x = 0; x < A; x++) {
      const s = src + x * 4, d = dst + x * 4;
      out[d] = rgb[s]; out[d + 1] = rgb[s + 1]; out[d + 2] = rgb[s + 2];
      out[d + 3] = a[s + 3];
    }
  }
  // opaque cells: force alpha 255
  for (const name of ['bark', 'rock']) {
    const i = CELL[name], col = i % 4, row = Math.floor(i / 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) out[(((3 - row) * S + y) * A + col * S + x) * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(out, A, A, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.anisotropy = aniso; tex.needsUpdate = true;
  return tex;
}

/** Tiling bark texture (RepeatWrapping) for trunks and logs. */
export function buildBarkTexture(size, aniso) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d');
  c.scale(size / 256, size / 256);
  DRAW.bark(c, 256, mulberry32(4711));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
