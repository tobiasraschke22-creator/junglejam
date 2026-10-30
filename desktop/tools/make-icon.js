// Generates build/icon.png (256x256) and build/icon.ico (PNG-in-ICO) without any dependencies:
// jungle-green rounded badge with a lighter rim and the letters "JS".
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const N = 256;
const px = new Uint8Array(N * N * 4);
const GLYPH = {  // 5x7 bitmap font
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
};

function put(x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= N || y >= N) return;
  const i = (y * N + x) * 4;
  // alpha over
  const sa = a / 255, da = px[i + 3] / 255, oa = sa + da * (1 - sa);
  if (oa <= 0) return;
  px[i] = (r * sa + px[i] * da * (1 - sa)) / oa;
  px[i + 1] = (g * sa + px[i + 1] * da * (1 - sa)) / oa;
  px[i + 2] = (b * sa + px[i + 2] * da * (1 - sa)) / oa;
  px[i + 3] = oa * 255;
}

// badge: rounded square with vertical gradient and soft edge
const R = 52, M = 6;
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const cx = Math.min(Math.max(x, M + R), N - 1 - M - R), cy = Math.min(Math.max(y, M + R), N - 1 - M - R);
    const d = Math.hypot(x - cx, y - cy) - R;       // < 0 inside
    if (d > 1) continue;
    const cover = Math.max(0, Math.min(1, 0.5 - d));
    const t = y / N;
    let r = 30 + 22 * (1 - t), g = 92 + 50 * (1 - t), b = 38 + 20 * (1 - t);
    // rim highlight
    const rim = Math.max(0, 1 - Math.abs(d + 5) / 4);
    r += rim * 70; g += rim * 90; b += rim * 40;
    // leaf-ish diagonal shading
    const s = Math.sin((x + y) * 0.07) * 6;
    put(x, y, r + s, g + s, b + s * 0.5, 255 * cover);
  }
}

// letters
const scale = 17, gw = 5 * scale, gap = 14, total = gw * 2 + gap;
const ox = Math.round((N - total) / 2), oy = Math.round((N - 7 * scale) / 2) + 2;
function glyph(ch, gx, gy, col, off, alpha) {
  const rows = GLYPH[ch];
  for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
    if (rows[r][c] !== '1') continue;
    for (let yy = 0; yy < scale; yy++) for (let xx = 0; xx < scale; xx++) put(gx + c * scale + xx + off, gy + r * scale + yy + off, col[0], col[1], col[2], alpha);
  }
}
glyph('J', ox, oy, [0, 0, 0], 6, 110);          // shadow
glyph('S', ox + gw + gap, oy, [0, 0, 0], 6, 110);
glyph('J', ox, oy, [244, 248, 232], 0, 255);
glyph('S', ox + gw + gap, oy, [255, 214, 90], 0, 255);
// small crosshair accent under the letters
for (let x = -18; x <= 18; x++) put(N / 2 + x, 214, 244, 248, 232, 200);
for (let y = -9; y <= 9; y++) put(N / 2, 214 + y, 244, 248, 232, 200);

// ---- PNG encoder
const crcTable = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const raw = Buffer.alloc((N * 4 + 1) * N);
for (let y = 0; y < N; y++) { raw[y * (N * 4 + 1)] = 0; Buffer.from(px.buffer, y * N * 4, N * 4).copy(raw, y * (N * 4 + 1) + 1); }
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(N, 0); ihdr.writeUInt32BE(N, 4); ihdr[8] = 8; ihdr[9] = 6;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);

// ---- ICO (one 256x256 PNG image)
const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);
const dir = Buffer.alloc(16); dir[0] = 0; dir[1] = 0; dir[2] = 0; dir[3] = 0; dir.writeUInt16LE(1, 4); dir.writeUInt16LE(32, 6);
dir.writeUInt32LE(png.length, 8); dir.writeUInt32LE(22, 12);
const ico = Buffer.concat([head, dir, png]);

const out = path.join(__dirname, '..', 'build');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'icon.png'), png);
fs.writeFileSync(path.join(out, 'icon.ico'), ico);
console.log('icon written:', png.length, 'bytes png,', ico.length, 'bytes ico');
