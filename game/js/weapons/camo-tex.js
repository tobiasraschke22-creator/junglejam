// Procedural camo textures (one small canvas each, cached). Used by viewmodel-camo.js as the material map: no extra draw calls.
import * as THREE from 'three';

const cache = {};
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const PAL = {
  woodland: ['#4a5a2e', '#2f3b1f', '#6b5434', '#1c2216'],
  desert: ['#c9ab76', '#a98852', '#8a6c40', '#dcc594'],
  urban: ['#8b9096', '#5f656b', '#3c4146', '#aab0b5'],
};

function blobs(g, cols, n, rmin, rmax) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[1 + Math.floor(rnd() * (cols.length - 1))];
    const x = rnd() * 128, y = rnd() * 128, r = rmin + rnd() * (rmax - rmin);
    for (const dx of [-128, 0, 128]) for (const dy of [-128, 0, 128]) {   // wrap so the tile has no seam
      g.beginPath(); g.ellipse(x + dx, y + dy, r, r * (0.5 + rnd() * 0.6), rnd() * 3, 0, 6.3); g.fill();
    }
  }
}
function tiger(g) {
  g.fillStyle = '#b8782c'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#17120c'; g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    g.lineWidth = 3 + rnd() * 5;
    const x = rnd() * 128, y = rnd() * 128;
    for (const d of [-128, 0, 128]) { g.beginPath(); g.moveTo(x + d, y - 30); g.bezierCurveTo(x + 14 + d, y - 12, x - 14 + d, y + 12, x + d, y + 34); g.stroke(); }
  }
  g.fillStyle = 'rgba(240,200,120,0.35)';
  for (let i = 0; i < 20; i++) g.fillRect(rnd() * 128, rnd() * 128, 14, 3);
}
function digital(g) {
  const cols = ['#5d6b44', '#3b4630', '#8d8566', '#1f261b'];
  for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) { g.fillStyle = cols[Math.floor(rnd() * 4)]; g.fillRect(x, y, 8, 8); }
}
function gold(g) {
  const gr = g.createLinearGradient(0, 0, 128, 128);
  gr.addColorStop(0, '#8a6a1c'); gr.addColorStop(0.35, '#ffe08a'); gr.addColorStop(0.6, '#c9971f'); gr.addColorStop(1, '#f2cf6a');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,240,180,0.25)';
  for (let i = -128; i < 256; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); }
}

/** Texture for a pattern name ('woodland' | 'desert' | 'urban' | 'tiger' | 'digital' | 'gold'). */
export function camoTexture(pat) {
  if (cache[pat]) return cache[pat];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  seed = 7919 + pat.length * 31;
  if (PAL[pat]) { g.fillStyle = PAL[pat][0]; g.fillRect(0, 0, 128, 128); blobs(g, PAL[pat], 26, 8, 22); }
  else if (pat === 'tiger') tiger(g);
  else if (pat === 'digital') digital(g);
  else gold(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return (cache[pat] = t);
}
