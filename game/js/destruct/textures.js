// Procedural canvas textures for all destructible props (no external images).
import * as THREE from 'three';
import { fbm, clamp01, mix, smooth, TAU } from './noise.js';

function canvasTex(w, h, draw, aniso, repeat = true) {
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
function paint(g, w, h, fn) {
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

// ---------------------------------------------------------------- wood
function woodPx(u, v, o, k = 0) {
  const warp = fbm(u, v, 2, 6, 3, 11 + k);
  const ring = 0.5 + 0.5 * Math.sin((v * 9 + warp * 1.7) * TAU);
  const fine = fbm(u, v, 4, 90, 3, 23 + k);
  const broad = fbm(u, v, 2, 14, 2, 5 + k);
  const t = clamp01(0.3 + ring * 0.2 + (fine - 0.5) * 0.6 + (broad - 0.5) * 0.45);
  o[0] = mix(92, 206, t); o[1] = mix(62, 152, t); o[2] = mix(38, 98, t);
}

function woodTex(aniso) {
  return canvasTex(256, 256, (g, w, h) => paint(g, w, h, (u, v, o) => woodPx(u, v, o)), aniso);
}

function crateTex(aniso) {
  return canvasTex(256, 256, (g, w, h) => {
    paint(g, w, h, (u, v, o) => woodPx(u, v, o, 7));
    // boards
    for (let i = 0; i < 5; i++) {
      const y = (i * h) / 5;
      g.fillStyle = `rgba(${i % 2 ? '0,0,0,0.10' : '255,220,170,0.07'})`;
      g.fillRect(0, y, w, h / 5);
      g.fillStyle = 'rgba(20,12,6,0.75)'; g.fillRect(0, y, w, 2);
      g.fillStyle = 'rgba(255,230,190,0.18)'; g.fillRect(0, y + 2, w, 1);
    }
    // frame
    const f = 26;
    g.fillStyle = 'rgba(70,45,24,0.55)';
    g.fillRect(0, 0, w, f); g.fillRect(0, h - f, w, f); g.fillRect(0, 0, f, h); g.fillRect(w - f, 0, f, h);
    g.strokeStyle = 'rgba(15,9,4,0.85)'; g.lineWidth = 2;
    g.strokeRect(f, f, w - 2 * f, h - 2 * f);
    g.strokeRect(1, 1, w - 2, h - 2);
    // diagonal brace
    g.save();
    g.translate(w / 2, h / 2); g.rotate(Math.atan2(h - 2 * f, w - 2 * f));
    const L = Math.hypot(w - 2 * f, h - 2 * f);
    g.fillStyle = 'rgba(95,62,34,0.7)'; g.fillRect(-L / 2, -13, L, 26);
    g.strokeStyle = 'rgba(15,9,4,0.8)'; g.strokeRect(-L / 2, -13, L, 26);
    g.restore();
    // nails
    for (const [x, y] of [[13, 13], [w - 13, 13], [13, h - 13], [w - 13, h - 13], [f + 8, f + 8], [w - f - 8, h - f - 8]]) {
      g.fillStyle = '#1a1612'; g.beginPath(); g.arc(x, y, 3.2, 0, TAU); g.fill();
      g.fillStyle = 'rgba(200,190,170,0.5)'; g.fillRect(x - 1, y - 2, 1.5, 1.5);
    }
    // grime in corners
    const gr = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(10,8,4,0.28)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, aniso, false);
}

// ---------------------------------------------------------------- stone / sand / thatch
function stoneTex(aniso) {
  return canvasTex(256, 256, (g, w, h) => paint(g, w, h, (u, v, o) => {
    const n1 = fbm(u, v, 4, 4, 5, 31), n2 = fbm(u, v, 16, 16, 3, 37);
    const crack = Math.abs(fbm(u, v, 5, 5, 3, 41) - 0.5) * 2;
    let t = 0.5 + (n1 - 0.5) * 0.75 + (n2 - 0.5) * 0.35;
    if (crack < 0.07) t *= 0.55 + crack * 6;
    let r = mix(86, 182, clamp01(t)), gg = r * 0.985, b = r * 0.9;
    const moss = clamp01((fbm(u, v, 3, 3, 4, 53) - 0.5) * 5) * clamp01(0.55 + n2 * 0.7);
    r = mix(r, 56, moss * 0.85); gg = mix(gg, 92, moss * 0.85); b = mix(b, 34, moss * 0.85);
    o[0] = r; o[1] = gg; o[2] = b;
  }), aniso);
}

function concreteTex(aniso) {
  return canvasTex(256, 256, (g, w, h) => paint(g, w, h, (u, v, o) => {
    const n1 = fbm(u, v, 4, 4, 5, 131), n2 = fbm(u, v, 24, 24, 3, 137), pit = clamp01((fbm(u, v, 40, 40, 2, 139) - 0.72) * 9);
    const stain = clamp01((fbm(u, v, 3, 6, 4, 141) - 0.5) * 3);
    const agg = fbm(u, v, 110, 110, 1, 143), streak = clamp01((fbm(u, v, 18, 1.5, 3, 147) - 0.55) * 3);   // aggregate speckle, vertical rain streaks
    const crack = Math.abs(fbm(u, v, 5, 5, 3, 151) - 0.5) < 0.006 ? 0.72 : 1;                              // hairline crack
    let t = 0.62 + (n1 - 0.5) * 0.45 + (n2 - 0.5) * 0.2 + (agg - 0.5) * 0.16 - pit * 0.25 - stain * 0.12 - streak * 0.1;
    t = clamp01(t) * crack;
    o[0] = mix(96, 176, t) * (1 - stain * 0.05) * (1 - streak * 0.04); o[1] = mix(98, 176, t); o[2] = mix(92, 168, t) * (1 - stain * 0.08) * (1 + streak * 0.03);
    const e = Math.min(u, 1 - u, v, 1 - v);
    if (e < 0.012) { o[0] *= 0.7; o[1] *= 0.7; o[2] *= 0.7; }
    const hx = (u * 4) % 1 - 0.5, hy = (v * 4) % 1 - 0.5;                                                    // formwork tie holes
    if (hx * hx + hy * hy < 0.0009) { o[0] *= 0.6; o[1] *= 0.6; o[2] *= 0.6; }
  }), aniso);
}

function sandbagTex(aniso) {
  return canvasTex(256, 256, (g, w, h) => paint(g, w, h, (u, v, o) => {
    const wu = Math.sin(u * TAU * 34), wv = Math.sin(v * TAU * 34);
    const weave = wu * wv * 0.5 + (wu + wv) * 0.15;
    const n = fbm(u, v, 3, 3, 4, 61), n2 = fbm(u, v, 40, 40, 2, 67);
    const dirt = clamp01((fbm(u, v, 2, 5, 3, 71) - 0.45) * 2.2);
    let t = 0.62 + weave * 0.1 + (n - 0.5) * 0.45 + (n2 - 0.5) * 0.15;
    t = clamp01(t) * (1 - dirt * 0.35);
    o[0] = 188 * t * 1.1; o[1] = 168 * t * 1.1; o[2] = 120 * t * 1.1;
    // stitched seam lines near the borders
    const e = Math.min(u, 1 - u, v, 1 - v);
    if (e < 0.03) { const s = 1 - (0.03 - e) * 8; o[0] *= s; o[1] *= s; o[2] *= s; }
  }), aniso);
}

function thatchTex(aniso) {
  return canvasTex(256, 256, (g, w, h) => paint(g, w, h, (u, v, o) => {
    const s = fbm(u, v, 3, 120, 2, 79);
    const s2 = fbm(u, v, 5, 40, 2, 83);
    const band = (v * 7 + fbm(u, v, 2, 4, 2, 89) * 0.6) % 1;
    const layer = 0.72 + 0.28 * smooth(0, 0.35, band);
    const t = clamp01((0.35 + (s - 0.5) * 1.1 + (s2 - 0.5) * 0.5) * layer);
    o[0] = mix(58, 202, t); o[1] = mix(44, 168, t); o[2] = mix(24, 98, t);
  }), aniso);
}

// ---------------------------------------------------------------- bamboo / bark (u = around, v = along 1 m)
function bambooTex(aniso) {
  return canvasTex(128, 256, (g, w, h) => paint(g, w, h, (u, v, o) => {
    const streak = fbm(u, v, 12, 3, 3, 97);
    const dn = Math.min(Math.abs(v - 0.1), Math.abs(v - 0.58));
    const node = Math.exp(-((dn / 0.018) ** 2));
    const sheen = 1 + Math.exp(-(((dn - 0.04) / 0.02) ** 2)) * 0.1;
    const t = 0.55 + (streak - 0.5) * 0.7;
    const r = mix(mix(105, 182, t), 80, node * 0.8);
    const gg = mix(mix(120, 190, t), 78, node * 0.8);
    const b = mix(mix(40, 84, t), 30, node * 0.8);
    o[0] = r * sheen; o[1] = gg * sheen; o[2] = b;
  }), aniso);
}

// ---------------------------------------------------------------- barrel
export const BARREL_PROFILE = [
  [0.0, -0.5], [0.40, -0.5], [0.44, -0.495], [0.50, -0.46], [0.50, -0.40], [0.47, -0.37], [0.47, -0.30],
  [0.50, -0.275], [0.50, -0.22], [0.47, -0.195], [0.49, 0.0], [0.47, 0.195], [0.50, 0.22], [0.50, 0.275],
  [0.47, 0.30], [0.47, 0.37], [0.50, 0.40], [0.50, 0.46], [0.44, 0.495], [0.40, 0.5], [0.34, 0.5], [0.34, 0.475], [0.0, 0.475],
];
/** Cumulative arc length fraction of every profile point (used as V coordinate). */
export function barrelArc() {
  const a = [0];
  for (let i = 1; i < BARREL_PROFILE.length; i++) {
    a.push(a[i - 1] + Math.hypot(BARREL_PROFILE[i][0] - BARREL_PROFILE[i - 1][0], BARREL_PROFILE[i][1] - BARREL_PROFILE[i - 1][1]));
  }
  return a.map((x) => x / a[a.length - 1]);
}
export const TANK_PROFILE = [
  [0.0, -0.5], [0.38, -0.5], [0.46, -0.48], [0.5, -0.42], [0.5, 0.28], [0.47, 0.36], [0.40, 0.41], [0.30, 0.43], [0.28, 0.45], [0.28, 0.5], [0.0, 0.5],
];
export function tankArc() {
  const a = [0];
  for (let i = 1; i < TANK_PROFILE.length; i++) a.push(a[i - 1] + Math.hypot(TANK_PROFILE[i][0] - TANK_PROFILE[i - 1][0], TANK_PROFILE[i][1] - TANK_PROFILE[i - 1][1]));
  return a.map((x) => x / a[a.length - 1]);
}

function tankTex(aniso) {
  return canvasTex(256, 256, (g, w, h) => {
    paint(g, w, h, (u, v, o) => {
      const n = fbm(u, v, 5, 5, 4, 151), grime = fbm(u, v, 8, 3, 3, 153), rustN = fbm(u, v, 9, 9, 4, 157), drip = fbm(u, v, 36, 3, 2, 159);
      let r = 224 * (0.86 + 0.2 * n), gg = 224 * (0.86 + 0.2 * n), b = 214 * (0.86 + 0.2 * n);
      const low = clamp01(1 - v * 2.6), rust = clamp01((rustN - 0.52) * 4 + low * 0.7 + (drip - 0.6) * 1.3);
      r = mix(r, 150, rust * 0.75); gg = mix(gg, 78, rust * 0.75); b = mix(b, 36, rust * 0.75);
      const dirt = clamp01((grime - 0.5) * 1.6);
      r *= 1 - dirt * 0.25; gg *= 1 - dirt * 0.25; b *= 1 - dirt * 0.3;
      o[0] = r; o[1] = gg; o[2] = b;
    });
    // blue shoulder band + label
    g.fillStyle = 'rgba(40,90,160,0.85)'; g.fillRect(0, h * 0.06, w, h * 0.07);
    const x0 = w * 0.08, x1 = w * 0.46, y0 = h * 0.4, y1 = h * 0.72;
    g.fillStyle = 'rgba(235,235,225,0.95)'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = '#c8281e'; g.fillRect(x0, y0, x1 - x0, 22);
    g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText('PROPAN', (x0 + x1) / 2, y0 + 16);
    g.fillStyle = '#c8281e'; g.beginPath(); g.moveTo((x0 + x1) / 2, y0 + 30); g.lineTo(x1 - 22, y1 - 12); g.lineTo(x0 + 22, y1 - 12); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc((x0 + x1) / 2, y1 - 28, 8, 0, TAU); g.fill();
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${100 + Math.random() * 60},${50 + Math.random() * 30},20,${Math.random() * 0.3})`; g.fillRect(x0 + Math.random() * (x1 - x0), y0 + Math.random() * (y1 - y0), 2 + Math.random() * 4, 2 + Math.random() * 3); }
  }, aniso, false);
}

function barrelV(y) { // map a height (-0.5..0.5) on the side wall to the V coordinate
  const arc = barrelArc();
  for (let i = 1; i < BARREL_PROFILE.length; i++) {
    const y0 = BARREL_PROFILE[i - 1][1], y1 = BARREL_PROFILE[i][1];
    if ((y >= y0 && y <= y1) && BARREL_PROFILE[i][0] > 0.2) return mix(arc[i - 1], arc[i], (y - y0) / (y1 - y0 || 1));
  }
  return 0.5;
}

function barrelTex(aniso) {
  const vLow = barrelV(-0.48), vHigh = barrelV(0.48), vA = barrelV(-0.25), vB = barrelV(0.25);
  return canvasTex(256, 256, (g, w, h) => {
    paint(g, w, h, (u, v, o) => {
      const n = fbm(u, v, 6, 6, 4, 111), rustN = fbm(u, v, 7, 7, 4, 113), drip = fbm(u, v, 40, 3, 2, 117);
      let r = 176 * (0.8 + 0.4 * n), gg = 30 * (0.8 + 0.4 * n), b = 24 * (0.8 + 0.4 * n);
      const edge = smooth(0.25, 0, Math.min(Math.abs(v - vLow), Math.abs(v - vHigh)) * 4);
      const rust = clamp01((rustN - 0.56) * 5 + edge * 0.5 + (drip - 0.6) * 1.5 * (rustN > 0.5 ? 1 : 0));
      r = mix(r, 128, rust * 0.8); gg = mix(gg, 62, rust * 0.8); b = mix(b, 28, rust * 0.8);
      const chip = clamp01((fbm(u, v, 30, 30, 2, 119) - 0.74) * 12) * (0.4 + edge);
      r = mix(r, 92, chip); gg = mix(gg, 90, chip); b = mix(b, 88, chip);
      if (v < vLow || v > vHigh) { r = mix(r, 70, 0.7); gg = mix(gg, 68, 0.7); b = mix(b, 66, 0.7); }
      if (Math.abs(v - vA) < 0.012 || Math.abs(v - vB) < 0.012) { r *= 0.7; gg *= 0.7; b *= 0.7; }
      o[0] = r; o[1] = gg; o[2] = b;
    });
    // hazard label
    const x0 = w * 0.08, x1 = w * 0.42, y0 = h * 0.34, y1 = h * 0.66;
    g.fillStyle = 'rgba(232,196,40,0.92)'; g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.strokeStyle = 'rgba(20,16,8,0.9)'; g.lineWidth = 3; g.strokeRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6);
    g.fillStyle = '#1b1710'; g.beginPath();
    g.moveTo((x0 + x1) / 2, y0 + 10); g.lineTo(x1 - 14, y0 + 44); g.lineTo(x0 + 14, y0 + 44); g.closePath(); g.fill();
    g.fillStyle = '#e8c428'; g.fillRect((x0 + x1) / 2 - 2, y0 + 20, 4, 14); g.fillRect((x0 + x1) / 2 - 2, y0 + 37, 4, 4);
    g.fillStyle = '#1b1710'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center';
    g.fillText('EXPLOSIV', (x0 + x1) / 2, y1 - 14);
    // weathering over the label
    paint2(g, x0, y0, x1 - x0, y1 - y0);
  }, aniso, false);
}
function paint2(g, x, y, w, h) {
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(${90 + Math.random() * 60},${40 + Math.random() * 30},20,${Math.random() * 0.35})`;
    g.fillRect(x + Math.random() * w, y + Math.random() * h, 2 + Math.random() * 5, 2 + Math.random() * 3);
  }
}

export function createTextures(aniso = 4) {
  return {
    wood: woodTex(aniso), concrete: concreteTex(aniso), crate: crateTex(aniso), stone: stoneTex(aniso), sandbag: sandbagTex(aniso),
    thatch: thatchTex(aniso), bamboo: bambooTex(aniso), barrel: barrelTex(aniso), tank: tankTex(aniso),
  };
}
