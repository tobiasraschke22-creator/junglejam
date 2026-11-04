// Image comparison for screenshots (smoke.mjs --shot): mean difference and number of changed pixels.
// Own minimal PNG decoder (8-bit, non-interlaced, grey / RGB / palette / grey+alpha / RGBA) - no dependencies.
//
// Usage: node game/tools/imgdiff.mjs before.png after.png [--threshold 16] [--out diff.png] [--max-changed 1.0]
//   mean      = mean absolute difference over R, G, B (0..255)
//   changed   = pixels whose largest channel difference is above the threshold (default 16), also as percent
//   --out     writes a diff image (changed pixels red on a dimmed copy of "after")
//   --max-changed PERCENT  exit code 1 when more percent of the pixels changed (default: never fails)
// Exit code 2 on unreadable files or different sizes.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { cli } from './lib.mjs';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CH = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

/** -> { width, height, data: Uint8Array RGBA } */
export function decodePng(buf) {
  if (!buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG file');
  let pos = 8, w = 0, h = 0, depth = 0, type = 0, interlace = 0, plte = null;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), kind = buf.toString('latin1', pos + 4, pos + 8), body = buf.subarray(pos + 8, pos + 8 + len);
    if (kind === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); depth = body[8]; type = body[9]; interlace = body[12]; }
    else if (kind === 'PLTE') plte = body;
    else if (kind === 'IDAT') idat.push(body);
    else if (kind === 'IEND') break;
    pos += 12 + len;
  }
  if (depth !== 8 || interlace !== 0 || !(type in CH)) throw new Error(`unsupported PNG (depth ${depth}, type ${type}, interlace ${interlace})`);
  const bpp = CH[type], stride = w * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const px = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, dst = y * stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? px[dst + i - bpp] : 0, b = y ? px[dst - stride + i] : 0, c = i >= bpp && y ? px[dst - stride + i - bpp] : 0;
      let v = raw[src + i];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[dst + i] = v & 255;
    }
  }
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const o = i * 4, s = i * bpp;
    if (type === 6) { data[o] = px[s]; data[o + 1] = px[s + 1]; data[o + 2] = px[s + 2]; data[o + 3] = px[s + 3]; }
    else if (type === 2) { data[o] = px[s]; data[o + 1] = px[s + 1]; data[o + 2] = px[s + 2]; data[o + 3] = 255; }
    else if (type === 0) { data[o] = data[o + 1] = data[o + 2] = px[s]; data[o + 3] = 255; }
    else if (type === 4) { data[o] = data[o + 1] = data[o + 2] = px[s]; data[o + 3] = px[s + 1]; }
    else { const k = px[s] * 3; data[o] = plte[k]; data[o + 1] = plte[k + 1]; data[o + 2] = plte[k + 2]; data[o + 3] = 255; }
  }
  return { width: w, height: h, data };
}

function encodePng({ width, height, data }) {
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(data.buffer, y * width * 4, width * 4).copy(rows, y * (width * 4 + 1) + 1);
  const chunk = (kind, body) => {
    const b = Buffer.alloc(12 + body.length);
    b.writeUInt32BE(body.length, 0); b.write(kind, 4, 'latin1'); body.copy(b, 8);
    b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + body.length)) >>> 0, 8 + body.length);
    return b;
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

export function compare(a, b, threshold = 16) {
  const n = a.width * a.height;
  let sum = 0, changed = 0;
  const diff = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const dr = Math.abs(a.data[o] - b.data[o]), dg = Math.abs(a.data[o + 1] - b.data[o + 1]), db = Math.abs(a.data[o + 2] - b.data[o + 2]);
    sum += dr + dg + db;
    const hit = Math.max(dr, dg, db) > threshold;
    if (hit) changed++;
    diff[o] = hit ? 255 : b.data[o] >> 2; diff[o + 1] = hit ? 0 : b.data[o + 1] >> 2; diff[o + 2] = hit ? 0 : b.data[o + 2] >> 2; diff[o + 3] = 255;
  }
  return { mean: sum / (n * 3), changed, total: n, percent: (changed / n) * 100, diff };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { opt, pos } = cli();
  if (pos.length < 2) { console.error('usage: node imgdiff.mjs before.png after.png [--threshold 16] [--out diff.png] [--max-changed PERCENT]'); process.exit(2); }
  const threshold = parseFloat(opt('threshold', '16'));
  let A, B;
  try { A = decodePng(fs.readFileSync(pos[0])); B = decodePng(fs.readFileSync(pos[1])); } catch (e) { console.error('IMGDIFF ERROR ' + e.message); process.exit(2); }
  if (A.width !== B.width || A.height !== B.height) { console.error(`IMGDIFF ERROR size ${A.width}x${A.height} vs ${B.width}x${B.height}`); process.exit(2); }
  const r = compare(A, B, threshold);
  if (opt('out')) fs.writeFileSync(opt('out'), encodePng({ width: A.width, height: A.height, data: r.diff }));
  console.log(`IMGDIFF ${A.width}x${A.height} mean ${r.mean.toFixed(3)} | changed (>${threshold}) ${r.changed} of ${r.total} px = ${r.percent.toFixed(3)}%${opt('out') ? ' | diff ' + opt('out') : ''}`);
  const max = opt('max-changed');
  process.exit(max !== undefined && r.percent > parseFloat(max) ? 1 : 0);
}
