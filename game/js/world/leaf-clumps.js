// Painters of the clump cells of the vegetation atlas (leafatlas.js): many small leaves in depth order, dark ones first, sunlit ones on top, so a
// single card reads as a leafy branch instead of a handful of big leaf shapes. c = 2D context, S = cell size in pixels, rng = seeded random.
const TAU = Math.PI * 2;
const at = (cols, t) => cols[Math.max(0, Math.min(cols.length - 1, Math.floor(t * cols.length)))];

function twigs(c, S, rng, n, col, reach) {
  c.lineCap = 'round'; c.strokeStyle = col;
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, r = S * reach * (0.6 + rng() * 0.4), x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r;
    c.lineWidth = S * (0.006 + rng() * 0.008); c.beginPath(); c.moveTo(S / 2, S / 2);
    c.quadraticCurveTo(S / 2 + Math.cos(a + 0.4) * r * 0.5, S / 2 + Math.sin(a + 0.4) * r * 0.5, x, y); c.stroke();
  }
}
/** Rounded, lumpy branch: `knots` leaf bunches, `n` leaves of length `len` (part of S), width ratio `wid`. */
function clump(c, S, rng, { n, len, wid, cols, knots = 15, reach = 0.34, spread = 0.17 }) {
  twigs(c, S, rng, 16, '#3d3020', reach + 0.05);
  const K = Array.from({ length: knots }, () => { const a = rng() * TAU, r = Math.sqrt(rng()) * reach; return [Math.cos(a) * r, Math.sin(a) * r, spread * (0.6 + rng() * 0.6)]; });
  for (let i = 0; i < n; i++) {
    const t = i / n, k = K[(rng() * knots) | 0], a = rng() * TAU, r = Math.sqrt(rng()) * k[2], ox = Math.cos(a) * r, oy = Math.sin(a) * r;
    const x = S * (0.5 + k[0] + ox), y = S * (0.5 + k[1] + oy), l = S * len * (0.75 + rng() * 0.5);
    if (x < l || y < l || x > S - l || y > S - l) continue;                            // never cut a leaf at the cell border
    c.save(); c.translate(x, y); c.rotate(rng() * TAU);
    c.fillStyle = at(cols, t * 0.72 + rng() * 0.22 - oy * 0.9);                        // upper side of every bunch is brighter
    c.beginPath(); c.moveTo(-l / 2, 0); c.quadraticCurveTo(-l * 0.08, -l * wid, l / 2, 0); c.quadraticCurveTo(-l * 0.08, l * wid, -l / 2, 0); c.fill();
    c.restore();
  }
}
const OLIVE = ['#1f3417', '#2b461d', '#3a5a24', '#4d702c', '#648837', '#86a44a'];
const LIGHT = ['#2c4220', '#3d5629', '#516d32', '#67843d', '#80994c', '#9db062'];

export const CLUMPS = {
  canopy: (c, S, rng) => clump(c, S, rng, { n: 1150, len: 0.075, wid: 0.36, cols: OLIVE, knots: 20, reach: 0.36 }),
  bush: (c, S, rng) => clump(c, S, rng, { n: 950, len: 0.078, wid: 0.38, cols: OLIVE, knots: 18, reach: 0.35 }),
  spray: (c, S, rng) => clump(c, S, rng, { n: 1700, len: 0.055, wid: 0.42, cols: LIGHT, knots: 24, reach: 0.37, spread: 0.15 }),
  fern(c, S, rng) {                                                                    // frond: every side leaf is a row of small leaflets
    const X = (t) => S * (0.5 + 0.05 * Math.sin(t * 2.4)), Y = (t) => S * (1 - t * 0.97), N = 19;
    c.strokeStyle = '#5d6b33'; c.lineWidth = S * 0.014; c.beginPath(); for (let i = 0; i <= 20; i++) c.lineTo(X(i / 20), Y(i / 20)); c.stroke();
    for (let i = 0; i < N; i++) for (const side of [-1, 1]) {
      const t = 0.08 + 0.9 * (i / N), L = S * 0.47 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.87)), 0.8), a = side * (1.2 - t * 0.35), dx = Math.sin(a), dy = -Math.cos(a) + 0.12;
      const M = Math.max(4, Math.round(L / S * 30));
      for (let k = 0; k < M; k++) for (const q of [-1, 1]) {
        const u = (k + 0.6) / M, l = S * 0.032 * (1.1 - u * 0.8), b = Math.atan2(dy, dx) + q * 1.05;
        c.save(); c.translate(X(t) + dx * L * u, Y(t) + dy * L * u); c.rotate(b); c.fillStyle = at(OLIVE, 0.2 + t * 0.4 + rng() * 0.35);
        c.beginPath(); c.ellipse(l * 0.5, 0, l * 0.62, S * 0.0065, 0, 0, TAU); c.fill(); c.restore();
      }
    }
  },
  grass(c, S, rng) {
    for (let i = 0; i < 74; i++) {
      const x = S * (0.12 + rng() * 0.76), mid = 1 - Math.abs(x / S - 0.5) * 1.1, h = S * (0.3 + rng() * 0.66) * mid, lean = (rng() - 0.5) * S * 0.3, w = S * (0.006 + rng() * 0.011);
      const g = c.createLinearGradient(0, S, 0, S - h), t = i / 74;
      g.addColorStop(0, '#2d4219'); g.addColorStop(1, t < 0.5 ? '#557531' : rng() < 0.28 ? '#b5ae62' : '#8ba348');
      c.fillStyle = g; c.beginPath(); c.moveTo(x - w, S);
      c.quadraticCurveTo(x - w + lean * 0.2, S - h * 0.6, x + lean, S - h); c.quadraticCurveTo(x + w + lean * 0.2, S - h * 0.6, x + w, S); c.fill();
    }
  },
  rock(c, S, rng) {                                                                    // weathered stone: soft light / dark patches, grain, hairline cracks, lichen
    c.fillStyle = '#85806f'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) {
      const x = rng() * S, y = rng() * S, r = S * (0.05 + rng() * 0.16), g = c.createRadialGradient(x, y, 0, x, y, r), k = rng() < 0.5 ? '52,48,42' : '176,168,150';
      g.addColorStop(0, `rgba(${k},0.2)`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 9000; i++) { c.fillStyle = rng() < 0.5 ? 'rgba(38,35,30,0.22)' : 'rgba(214,206,186,0.2)'; const q = S * (0.002 + rng() * 0.005); c.fillRect(rng() * S, rng() * S, q, q); }
    for (let i = 0; i < 16; i++) {
      let x = rng() * S, y = rng() * S, a = rng() * TAU; c.strokeStyle = `rgba(30,26,22,${0.25 + rng() * 0.35})`; c.lineWidth = S * (0.002 + rng() * 0.003); c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 9; k++) { a += (rng() - 0.5) * 1.1; x += Math.cos(a) * S * 0.035; y += Math.sin(a) * S * 0.035; c.lineTo(x, y); } c.stroke();
    }
    for (let i = 0; i < 40; i++) { c.fillStyle = rng() < 0.6 ? 'rgba(104,116,68,0.2)' : 'rgba(190,186,160,0.22)'; c.beginPath(); c.ellipse(rng() * S, rng() * S, S * (0.01 + rng() * 0.035), S * (0.01 + rng() * 0.03), rng() * 3, 0, TAU); c.fill(); }
  },
};
