// Geteiltes Kartenbild für Kommandokarte (ui/cmd-map.js) und Mörser-Taktikkarte (ui/mortar-map.js): schattiertes Gelände aus der Höhenkarte
// (Wasser blau, Hang -> Licht von Nordwesten), Raster alle 100 m, Wege und Gebäude der aktiven Karte. Einmal pro Karte zeichnen.
import { MAP } from '../config.js';
import { ALL_PATHS, PROPS } from '../world/layout.js';

const HOUSES = { townhouse: 9, barn: 11, house: 7, hut: 6, bunker: 6, tower: 5, adobe: 7 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Schattiertes Geländebild (Höhe -> Farbe, Hang -> Licht von Nordwesten), Wege, Raster und Gebäude. Einmal pro Karte. */
export function renderTerrain(ctx) {
  const S = MAP.size, half = S / 2, N = Math.min(512, Math.round(S * 2)), st = S / N, ph = ctx.physics;
  const hs = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) hs[j * (N + 1) + i] = ph.heightAt(-half + i * st, -half + j * st);
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data, W = N + 1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = hs[j * W + i];
    const dx = hs[j * W + Math.min(N, i + 1)] - hs[j * W + Math.max(0, i - 1)], dz = hs[Math.min(N, j + 1) * W + i] - hs[Math.max(0, j - 1) * W + i];
    const sh = clamp(1 + 1.4 * (dx + dz) / (2 * st), 0.55, 1.4), o = (j * N + i) * 4;
    let r, gg, b;
    if (h < MAP.waterLevel) { const k = clamp((MAP.waterLevel - h) / 2, 0, 1); r = 58 - 22 * k; gg = 118 - 36 * k; b = 160 - 30 * k; }
    else { const t = clamp(h / 45, 0, 1); r = 78 + 80 * t; gg = 112 + 24 * t; b = 66 + 54 * t; }
    d[o] = clamp(r * sh, 0, 255); d[o + 1] = clamp(gg * sh, 0, 255); d[o + 2] = clamp(b * sh, 0, 255); d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const k = N / S, X = (x) => (x + half) * k;
  g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1;                       // Raster alle 100 m
  for (let m = Math.ceil(-half / 100) * 100; m < half; m += 100) {
    g.beginPath(); g.moveTo(X(m), 0); g.lineTo(X(m), N); g.moveTo(0, X(m)); g.lineTo(N, X(m)); g.stroke();
  }
  g.strokeStyle = 'rgba(226,205,150,.8)'; g.lineWidth = Math.max(1.2, 3 * k); g.lineCap = g.lineJoin = 'round';
  for (const path of ALL_PATHS) { g.beginPath(); path.forEach(([x, z], i) => (i ? g.lineTo(X(x), X(z)) : g.moveTo(X(x), X(z)))); g.stroke(); }
  g.fillStyle = '#2a2622';
  for (const p of PROPS) {
    const s = HOUSES[p.type];
    if (s) g.fillRect(X(p.x) - s * k / 2, X(p.z) - s * k / 2, Math.max(2, s * k), Math.max(2, s * k));
    else if (p.w > 0 && p.d > 0) {                                                  // footprint with size and yaw (city blocks, scaffolds)
      g.save(); g.translate(X(p.x), X(p.z)); g.rotate(-(p.rot || 0));
      g.fillRect(-p.w * k / 2, -p.d * k / 2, Math.max(2, p.w * k), Math.max(2, p.d * k)); g.restore();
    }
  }
  return c;
}
