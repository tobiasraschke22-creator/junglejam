// Drawn textures of the vehicles: camouflage (land / air) and one sheet with lamps and cockpit instruments (one material, one draw call).
import * as THREE from 'three';

/** Sheet cells as UV rectangles [u, v, w, h]. */
const cell = (i, j) => [i / 4 + 0.004, 1 - (j + 1) / 2 + 0.008, 0.242, 0.484];
export const CELL = { head: cell(0, 0), tail: cell(1, 0), dial: cell(2, 0), rpm: cell(3, 0), map: cell(0, 1), horizon: cell(1, 1), keys: cell(2, 1), warn: cell(3, 1) };

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Tileable soft camouflage; one tile covers `size` metres. */
export function camoTexture(base, spots, size = 2.6) {
  const S = 256;
  const t = canvas(S, S, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    const blob = (x, y, r, a) => {
      g.beginPath();
      for (let i = 0; i <= 14; i++) { const w = (i / 14) * Math.PI * 2, q = r * (0.72 + 0.28 * Math.sin(w * 3 + a) + 0.16 * Math.sin(w * 5 + a * 2)); const px = x + Math.cos(w + a) * q * 1.7, py = y + Math.sin(w + a) * q; i ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.fill();
    };
    spots.forEach((col, k) => {
      g.fillStyle = col;
      for (let i = 0; i < 5; i++) { const x = Math.random() * S, y = Math.random() * S, r = 20 + Math.random() * 20, a = Math.random() * 6 + k; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) blob(x + ox, y + oy, r, a); }
    });
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,250,220'},${Math.random() * 0.05})`; g.fillRect(Math.random() * S, Math.random() * S, 3, 1.5); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size);
  return t;
}

export function lampTexture() {
  const C = 128;
  return canvas(C * 4, C * 2, (g) => {
    g.fillStyle = '#0c0f10'; g.fillRect(0, 0, C * 4, C * 2);
    const at = (i, j, f) => { g.save(); g.beginPath(); g.rect(i * C, j * C, C, C); g.clip(); g.translate(i * C + C / 2, j * C + C / 2); f(); g.restore(); };
    const glow = (stops) => { const r = g.createRadialGradient(0, 0, 4, 0, 0, 74); stops.forEach((s, i) => r.addColorStop(i / (stops.length - 1), s)); g.fillStyle = r; g.fillRect(-C / 2, -C / 2, C, C); };
    at(0, 0, () => { glow(['#ffffff', '#fff3cf', '#e2cd9a', '#8d8268']); g.strokeStyle = 'rgba(80,70,50,.35)'; g.lineWidth = 2; for (let x = -50; x <= 50; x += 12) { g.beginPath(); g.moveTo(x, -64); g.lineTo(x, 64); g.stroke(); } });
    at(1, 0, () => { glow(['#ff6a4a', '#d62a18', '#7d140c']); g.strokeStyle = 'rgba(40,0,0,.35)'; g.lineWidth = 3; for (let x = -60; x <= 60; x += 10) { g.beginPath(); g.moveTo(-64, x); g.lineTo(64, x); g.stroke(); } });
    const dial = (n, from, needle, red) => {
      g.fillStyle = '#15191a'; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill(); g.strokeStyle = '#5b625f'; g.lineWidth = 5; g.stroke();
      for (let i = 0; i <= n; i++) { const a = from + (i / n) * 4.7, l = i % 2 ? 8 : 15; g.strokeStyle = i > n * red ? '#ff5a3c' : '#d9e3cf'; g.lineWidth = i % 2 ? 2 : 4; g.beginPath(); g.moveTo(Math.cos(a) * 52, Math.sin(a) * 52); g.lineTo(Math.cos(a) * (52 - l), Math.sin(a) * (52 - l)); g.stroke(); }
      g.strokeStyle = '#ffb02e'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(needle) * 42, Math.sin(needle) * 42); g.stroke();
      g.fillStyle = '#7c8480'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill();
    };
    at(2, 0, () => dial(12, 2.36, 4.1, 2)); at(3, 0, () => dial(10, 2.36, 3.3, 0.75));
    at(0, 1, () => {                                                        // moving map screen
      g.fillStyle = '#0d2a1c'; g.fillRect(-60, -60, 120, 120); g.strokeStyle = '#1f6b43'; g.lineWidth = 1.5;
      for (let i = -60; i <= 60; i += 20) { g.beginPath(); g.moveTo(i, -60); g.lineTo(i, 60); g.moveTo(-60, i); g.lineTo(60, i); g.stroke(); }
      g.strokeStyle = '#46d07f'; g.lineWidth = 3; g.beginPath(); g.moveTo(-60, 30); g.quadraticCurveTo(-10, 5, 5, -20); g.quadraticCurveTo(20, -45, 60, -40); g.stroke();
      g.beginPath(); g.arc(0, 0, 34, 0, 7); g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#ff6045'; g.fillRect(22, -24, 8, 8); g.fillRect(-38, -36, 8, 8); g.fillStyle = '#8fe3ff'; g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 8); g.lineTo(-7, 8); g.fill();
    });
    at(1, 1, () => {                                                        // artificial horizon
      g.save(); g.rotate(-0.08); g.fillStyle = '#2f78b5'; g.fillRect(-90, -90, 180, 90); g.fillStyle = '#7a532c'; g.fillRect(-90, 0, 180, 90); g.fillStyle = '#eef3ea'; g.fillRect(-90, -1.5, 180, 3);
      for (const y of [-36, -24, -12, 12, 24, 36]) g.fillRect(y % 24 ? -10 : -20, y, y % 24 ? 20 : 40, 2); g.restore();
      g.fillStyle = '#ffb02e'; g.fillRect(-42, -2, 26, 5); g.fillRect(16, -2, 26, 5); g.fillRect(-3, -3, 6, 6);
    });
    at(2, 1, () => { g.fillStyle = '#23282a'; g.fillRect(-64, -64, 128, 128); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { g.fillStyle = ['#59615f', '#3b4242', '#7d8580', '#46d07f', '#c9a13a'][(i * 3 + j * 2) % 7] || '#4a5150'; g.fillRect(-57 + i * 24, -57 + j * 24, 17, 12); } });
    at(3, 1, () => { g.fillStyle = '#1a1e1f'; g.fillRect(-64, -64, 128, 128); ['#ffb02e', '#6b2018', '#46d07f', '#2c3a2f', '#ffb02e', '#27405a', '#57120c', '#46d07f', '#3a3a2c'].forEach((c, i) => { g.fillStyle = c; g.fillRect(-56 + (i % 3) * 40, -50 + Math.floor(i / 3) * 36, 32, 24); }); });
  });
}
