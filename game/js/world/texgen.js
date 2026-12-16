// Procedural, tileable ground / stone textures (no image files). All textures are DataTextures
// with the surface "height" stored in alpha (used for bump + height-based layer blending).
import * as THREE from 'three';
import { mulberry32 } from '../core/noise.js';
import { tileFbm, clamp01, mix3, hex, makeTile, toTexture, wrapped, leaf } from './texgen-kit.js';

export { tileFbm } from './texgen-kit.js';

export function buildGroundTextures(size, aniso) {
  const S = size;
  const k = S / 256;
  const T = {};

  // ---- grass (jungle floor grass + moss) -------------------------------------------------
  {
    const f1 = tileFbm(11, 3, 5), f2 = tileFbm(12, 14, 3), f3 = tileFbm(13, 26, 2);
    const dk = hex(0x2b4318), md = hex(0x4d6f26), lt = hex(0x82a23c), dry = hex(0x7b7a3a);
    const img = makeTile(S, (u, v) => {
      const n = f1(u, v), st = f2(u, v) * 0.6 + f3(u, v) * 0.4;
      let c = mix3(dk, md, clamp01(n * 1.3 - 0.1));
      c = mix3(c, lt, clamp01((st - 0.45) * 2.2));
      c = mix3(c, dry, clamp01((f1(u * 2 % 1, v * 2 % 1) - 0.62) * 3) * 0.5);
      const g = 0.85 + st * 0.3;
      return [c[0] * g, c[1] * g, c[2] * g];
    }, (c) => {
      const rng = mulberry32(5);
      for (let i = 0; i < 260 * k * k; i++) {
        const x = rng() * S, y = rng() * S, a = rng() * 6.28;
        const col = rng() < 0.5 ? 'rgba(30,50,14,0.5)' : 'rgba(150,175,70,0.45)';
        wrapped(c, S, x, y, 8 * k, (px, py) => { c.strokeStyle = col; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * 7 * k, py + Math.sin(a) * 7 * k - 2 * k); c.stroke(); });
      }
    });
    T.grass = toTexture(img, S, aniso);
  }

  // ---- soil with leaf litter -------------------------------------------------------------
  {
    const f1 = tileFbm(21, 4, 5), f2 = tileFbm(22, 16, 3);
    const dk = hex(0x241a10), md = hex(0x503b28), lt = hex(0x6b4f33);
    const img = makeTile(S, (u, v) => {
      const n = f1(u, v), m = f2(u, v);
      let c = mix3(dk, md, clamp01(n * 1.4 - 0.1));
      c = mix3(c, lt, clamp01((m - 0.5) * 2.0) * 0.6);
      return c;
    }, (c) => {
      // Painted relief, generated once per soil tile. Independent seed keeps the leaf scatter stable.
      const roots = mulberry32(1249);
      c.save();
      c.lineCap = 'round';
      for (let i=0; i<9; i++) {
        const x=roots()*S, y=roots()*S, a=roots()*6.283;
        wrapped(c,S,x,y,55*k,(px,py)=>{
          c.save(); c.translate(px,py); c.rotate(a); c.scale(k,k);
          for (const [dy,width,color] of [[2,6,'#160d0988'],[0,4,'#60462d'],[-1,1,'#aa8459']]) {
            c.strokeStyle=color; c.lineWidth=width; c.beginPath(); c.moveTo(-26,dy);
            c.bezierCurveTo(-3,dy-15,2,dy+17,31,dy-4); c.stroke();
            c.lineWidth=width*0.45; c.beginPath(); c.moveTo(2,dy+2);
            c.quadraticCurveTo(9,dy+12,21,dy+13); c.stroke();
          }
          c.restore();
        });
      }
      for(let i=0;i<84;i++){
        const x=roots()*S,y=roots()*S,r=(1+roots()*3)*k,a=roots()*6.28;
        wrapped(c,S,x,y,r*2,(px,py)=>{
          for(const [dy,col] of [[k,'#211914'],[0,'#776e5c'],[-0.45*k,'#988973']]){
            c.fillStyle=col; c.beginPath(); c.ellipse(px,py+dy,r,r*0.64,a,0,Math.PI*2); c.fill();
          }
        });
      }
      c.restore();
      const rng = mulberry32(9);
      const cols = ['#7a5326', '#8c6a2e', '#5b3d1a', '#6d6a2c', '#9a7a3a', '#3c2a14', '#4f6a24'];
      for (let i = 0; i < 520 * k * k; i++) {
        const x = rng() * S, y = rng() * S, len = (5 + rng() * 9) * k, wid = len * (0.25 + rng() * 0.15), rot = rng() * 6.28;
        const col = cols[Math.floor(rng() * cols.length)];
        c.globalAlpha = 0.55 + rng() * 0.4;
        wrapped(c, S, x, y, len, (px, py) => leaf(c, px, py, len, wid, rot, col, 'rgba(30,20,10,0.5)'));
      }
      c.globalAlpha = 1;
      for (let i = 0; i < 90 * k * k; i++) { // twigs
        const x = rng() * S, y = rng() * S, a = rng() * 6.28, l = (6 + rng() * 14) * k;
        wrapped(c, S, x, y, l, (px, py) => { c.strokeStyle = 'rgba(40,28,16,0.8)'; c.lineWidth = 1.2 * k; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); c.stroke(); });
      }
    });
    T.soil = toTexture(img, S, aniso);
  }

  // ---- mud (wet, cracked) ----------------------------------------------------------------
  {
    const f1 = tileFbm(31, 3, 5), f2 = tileFbm(32, 10, 4);
    const dk = hex(0x2a2016), md = hex(0x4a3a28), lt = hex(0x6a5a42);
    const img = makeTile(S, (u, v) => {
      const n = f1(u, v), r = Math.abs(f2(u, v) - 0.5) * 2; // ridged -> cracks where r small
      let c = mix3(dk, md, clamp01(n * 1.5));
      c = mix3(c, lt, clamp01((n - 0.55) * 2.5) * 0.7);
      const pooled = clamp01((0.44 - n) * 7);
      c = mix3(c, [41, 37, 31], pooled * 0.66);
      const crack = clamp01((0.05 - r) * 18) * (1 - pooled);
      return mix3(c, [20, 14, 8], crack * 0.5);
    }, (c) => {
      const rng = mulberry32(13);
      for (let i = 0; i < 120 * k * k; i++) { // pebbles / puddle glints
        const x = rng() * S, y = rng() * S, r = (1 + rng() * 2.5) * k;
        wrapped(c, S, x, y, r, (px, py) => { c.fillStyle = rng() < 0.5 ? 'rgba(120,110,95,0.7)' : 'rgba(30,24,16,0.6)'; c.beginPath(); c.arc(px, py, r, 0, 6.28); c.fill(); });
      }
    });
    T.mud = toTexture(img, S, aniso);
  }

  // ---- rock (layered, cracked) -----------------------------------------------------------
  {
    const f1 = tileFbm(41, 3, 6), f2 = tileFbm(42, 6, 5, 0.55), f3 = tileFbm(43, 9, 4);
    const dk = hex(0x2c2926), md = hex(0x4d4942), lt = hex(0x6f695c), moss = hex(0x4a5e2c);
    const img = makeTile(S, (u, v) => {
      const n = f1(u, v), st = f2(u, v), r = Math.abs(f3(u, v) - 0.5) * 2;
      let c = mix3(dk, md, clamp01(n * 1.5 - 0.1));
      c = mix3(c, lt, clamp01((st - 0.5) * 2.4) * 0.8);
      c = mix3(c, moss, clamp01((n - 0.66) * 3.5) * 0.55);
      const crack = clamp01((0.045 - r) * 22);
      return mix3(c, [22, 20, 18], crack * 0.8);
    });
    T.rock = toTexture(img, S, aniso);
  }

  // ---- worn dirt (lanes, bases) ----------------------------------------------------------
  {
    const f1 = tileFbm(51, 4, 5), f2 = tileFbm(52, 18, 3);
    const dk = hex(0x6a4c30), md = hex(0x927052), lt = hex(0xb59a76);
    const img = makeTile(S, (u, v) => {
      const n = f1(u, v), m = f2(u, v);
      let c = mix3(dk, md, clamp01(n * 1.5 - 0.1));
      c = mix3(c, lt, clamp01((m - 0.55) * 2.5) * 0.7);
      return c;
    }, (c) => {
      const rng = mulberry32(17);
      for (let i = 0; i < 260 * k * k; i++) { // pebbles
        const x = rng() * S, y = rng() * S, r = (0.8 + rng() * 2.2) * k;
        wrapped(c, S, x, y, r, (px, py) => {
          c.fillStyle = rng() < 0.5 ? 'rgba(190,170,140,0.75)' : 'rgba(70,52,36,0.65)';
          c.beginPath(); c.ellipse(px, py, r, r * 0.75, rng() * 3, 0, 6.28); c.fill();
        });
      }
      for (let i = 0; i < 60 * k * k; i++) { // sparse leaf bits on the trail
        const x = rng() * S, y = rng() * S, len = (4 + rng() * 5) * k;
        wrapped(c, S, x, y, len, (px, py) => leaf(c, px, py, len, len * 0.3, rng() * 6.28, 'rgba(110,86,40,0.8)', null));
      }
    });
    T.dirt = toTexture(img, S, aniso);
  }

  // ---- macro colour variation (large scale, single channel in R) -------------------------
  {
    const f = tileFbm(61, 3, 4), g = tileFbm(62, 7, 3);
    const img = makeTile(Math.min(S, 256), (u, v) => {
      const n = clamp01(f(u, v) * 0.7 + g(u, v) * 0.5 - 0.1) * 255;
      return [n, n, n];
    });
    T.macro = toTexture(img, Math.min(S, 256), aniso, false);
  }
  return T;
}

/** Stone block texture (temple): mortar lines + weathering. Alpha = height. */
export function buildStoneTexture(size, aniso) {
  const S = size, k = S / 256;
  const f1 = tileFbm(71, 5, 5), f2 = tileFbm(72, 14, 3), f3 = tileFbm(73, 3, 4);
  const dk = hex(0x8a8274), md = hex(0xb3ab98), lt = hex(0xd6cfba), moss = hex(0x5d7436);
  const rows = 4, cols = 3;
  const img = makeTile(S, (u, v) => {
    const row = Math.floor(v * rows), vv = v * rows - row;
    const off = row % 2 ? 0.5 : 0;
    const uu = ((u * cols + off) % 1 + 1) % 1;
    const blockId = (Math.floor(u * cols + off) + row * 7) % 5;
    const mortar = Math.min(vv, 1 - vv, uu * 0.9, (1 - uu) * 0.9);
    const m = clamp01(mortar * 18);
    const n = f1(u, v), w = f2(u, v), big = f3(u, v);
    let c = mix3(dk, md, clamp01(n * 1.3));
    c = mix3(c, lt, clamp01((w - 0.5) * 2) * 0.5);
    const shade = 0.88 + blockId * 0.05;
    c = [c[0] * shade, c[1] * shade, c[2] * shade];
    c = mix3(c, moss, clamp01((big - 0.58) * 3) * 0.5 * (0.5 + n));
    return mix3([40, 36, 30], c, m);
  }, (c) => {
    const rng = mulberry32(19);
    for (let i = 0; i < 70 * k * k; i++) { // pits & chips
      const x = rng() * S, y = rng() * S, r = (0.5 + rng() * 1.1) * k;
      wrapped(c, S, x, y, r, (px, py) => { c.fillStyle = 'rgba(40,34,26,0.35)'; c.beginPath(); c.arc(px, py, r, 0, 6.28); c.fill(); });
    }
  });
  return toTexture(img, S, aniso);
}

/** Tileable water normal map (RGB = normal, linear). */
export function buildWaterNormals(size, aniso) {
  const f = tileFbm(81, 6, 5, 0.55), g = tileFbm(82, 14, 3, 0.5);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = f(x / size, y / size) + g(x / size, y / size) * 0.4;
  const data = new Uint8Array(size * size * 4);
  const k = 5.0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = h[y * size + (x + size - 1) % size], r = h[y * size + (x + 1) % size];
      const u = h[((y + size - 1) % size) * size + x], d = h[((y + 1) % size) * size + x];
      let nx = (l - r) * k, ny = (u - d) * k, nz = 1;
      const il = 1 / Math.hypot(nx, ny, nz);
      const i = (y * size + x) * 4;
      data[i] = (nx * il * 0.5 + 0.5) * 255; data[i + 1] = (ny * il * 0.5 + 0.5) * 255; data[i + 2] = (nz * il * 0.5 + 0.5) * 255;
      data[i + 3] = clamp01(h[y * size + x] * 0.7) * 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

/** Weathered wood (grain runs along U). Alpha = height. */
export function buildWoodTexture(size, aniso) {
  const S = size, k = S / 256;
  const f1 = tileFbm(91, 3, 4, 0.5, 0.34, 3), f2 = tileFbm(92, 2, 3, 0.55, 0.5, 40), f3 = tileFbm(93, 6, 3, 0.5, 0.5, 6);
  const dk = hex(0x4b3a29), md = hex(0x7d6a52), lt = hex(0xa89577), grey = hex(0x8d8a80);
  const img = makeTile(S, (u, v) => {
    const n = f1(u, v), g = f2(u, v), w = f3(u, v);
    let c = mix3(dk, md, clamp01(n * 1.2 + g * 0.5 - 0.15));
    c = mix3(c, lt, clamp01((g - 0.55) * 2.2) * 0.6);
    c = mix3(c, grey, clamp01((w - 0.5) * 2) * 0.35); // sun-bleached weathering
    return c;
  }, (c) => {
    const rng = mulberry32(31);
    for (let i = 0; i < 3; i++) { // knots
      const x = rng() * S, y = rng() * S, r = (3 + rng() * 4) * k;
      wrapped(c, S, x, y, r * 2, (px, py) => {
        c.strokeStyle = 'rgba(35,25,16,0.55)'; c.lineWidth = 1.2 * k;
        for (let j = 1; j < 4; j++) { c.beginPath(); c.ellipse(px, py, r * j * 0.7, r * j * 0.4, 0, 0, 6.28); c.stroke(); }
        c.fillStyle = 'rgba(30,20,12,0.6)'; c.beginPath(); c.ellipse(px, py, r * 0.5, r * 0.3, 0, 0, 6.28); c.fill();
      });
    }
  });
  return toTexture(img, S, aniso);
}
