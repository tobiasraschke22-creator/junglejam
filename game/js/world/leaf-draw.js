// Painters of the vegetation atlas cells (one canvas-2D function per cell, see leafatlas.js CELL). Leaf clumps and grass: leaf-clumps.js.
import { CLUMPS } from './leaf-clumps.js';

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
const GREENS_D = ['#29401b', '#324d20', '#3b5a25', '#446629', '#2f471e'];
const GREENS_L = ['#547630', '#658839', '#769844', '#5d7f34', '#89a850'];

export const DRAW = {
  ...CLUMPS,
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
