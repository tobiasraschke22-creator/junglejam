// Small procedural canvas textures for weapons and effects.
import * as THREE from 'three';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Star-shaped muzzle flash (white hot core, orange spikes). */
export function flashTexture() {
  const [c, g] = canvas(128, 128);
  g.translate(64, 64);
  const rad = g.createRadialGradient(0, 0, 0, 0, 0, 64);
  rad.addColorStop(0, 'rgba(255,255,240,1)');
  rad.addColorStop(0.18, 'rgba(255,220,140,0.95)');
  rad.addColorStop(0.5, 'rgba(255,140,40,0.35)');
  rad.addColorStop(1, 'rgba(255,100,20,0)');
  g.fillStyle = rad;
  g.fillRect(-64, -64, 128, 128);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    g.save();
    g.rotate((i / 7) * Math.PI * 2 + 0.3);
    const len = 40 + (i % 3) * 12;
    const grd = g.createLinearGradient(0, 0, len, 0);
    grd.addColorStop(0, 'rgba(255,230,160,0.9)');
    grd.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, -4); g.lineTo(len, 0); g.lineTo(0, 4); g.closePath();
    g.fill();
    g.restore();
  }
  return tex(c);
}

/** Elongated side flash (cone along +x). */
export function flashSideTexture() {
  const [c, g] = canvas(128, 64);
  const grd = g.createLinearGradient(0, 0, 128, 0);
  grd.addColorStop(0, 'rgba(255,240,200,1)');
  grd.addColorStop(0.4, 'rgba(255,170,70,0.7)');
  grd.addColorStop(1, 'rgba(255,100,20,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(0, 32); g.quadraticCurveTo(50, 2, 128, 32); g.quadraticCurveTo(50, 62, 0, 32);
  g.fill();
  return tex(c);
}

/** Bullet hole (128 px): ragged dark hole, soft smoky scorch halo, radial cracks and a chipped pale rim. Grayscale, tinted per instance. */
export function holeTexture() {
  const N = 128, [c, g] = canvas(N, N);
  let seed = 7;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  g.translate(N / 2, N / 2);
  // smoky halo (irregular, faint)
  for (let i = 0; i < 9; i++) {
    const a = rnd() * 6.28, d = rnd() * 6, r = 20 + rnd() * 16;
    const gr = g.createRadialGradient(Math.cos(a) * d, Math.sin(a) * d, 0, Math.cos(a) * d, Math.sin(a) * d, r);
    gr.addColorStop(0, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(-N / 2, -N / 2, N, N);
  }
  // pale chipped rim (white = tinted material colour, reads as a lighter lip of broken surface)
  const rim = g.createRadialGradient(0, 0, 8, 0, 0, 27);
  rim.addColorStop(0, 'rgba(255,255,255,0)'); rim.addColorStop(0.45, 'rgba(255,255,255,0.5)'); rim.addColorStop(0.75, 'rgba(255,255,255,0.16)'); rim.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rim; g.beginPath();
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * 6.283, r = 25 + rnd() * 6; i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fill();
  // radial cracks with a few forks
  g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283 + rnd() * 0.5, l = 16 + rnd() * 16;
    g.lineWidth = 1.2 + rnd() * 0.8;
    g.beginPath(); g.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); g.lineTo(Math.cos(a + 0.08) * l * 0.6, Math.sin(a + 0.08) * l * 0.6); g.lineTo(Math.cos(a - 0.05) * l, Math.sin(a - 0.05) * l); g.stroke();
    if (rnd() < 0.6) { g.lineWidth = 0.8; g.beginPath(); g.moveTo(Math.cos(a) * l * 0.55, Math.sin(a) * l * 0.55); g.lineTo(Math.cos(a + 0.5) * l * 0.85, Math.sin(a + 0.5) * l * 0.85); g.stroke(); }
  }
  // the hole: ragged outline, deep black centre
  g.fillStyle = 'rgba(0,0,0,0.96)'; g.beginPath();
  for (let i = 0; i <= 18; i++) { const a = (i / 18) * 6.283, r = 9.5 + rnd() * 3.6; i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fill();
  const edge = g.createRadialGradient(0, 0, 6, 0, 0, 14);
  edge.addColorStop(0, 'rgba(0,0,0,0.55)'); edge.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = edge; g.beginPath(); g.arc(0, 0, 14, 0, 6.283); g.fill();
  const t = tex(c, false);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** Wood grain for the sniper stock. */
export function woodTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#7a4d2a';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    const y = Math.random() * 128, w = 0.5 + Math.random() * 2;
    const l = 30 + Math.random() * 70;
    g.fillStyle = `rgba(${40 + Math.random() * 30},${20 + Math.random() * 20},8,${0.15 + Math.random() * 0.25})`;
    g.fillRect(0, y, 128, w);
    g.fillStyle = `rgba(190,130,80,${0.05 + Math.random() * 0.1})`;
    g.fillRect(Math.random() * 128 - l * 0.5, y + w, l, 1);
  }
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Jungle camo cloth for the sleeves. */
export function camoTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#4b5a33';
  g.fillRect(0, 0, 128, 128);
  const cols = ['#2f3b22', '#6b6a3c', '#3a2f1f', '#56653a'];
  for (let i = 0; i < 46; i++) {
    g.fillStyle = cols[i % cols.length];
    g.beginPath();
    const x = Math.random() * 128, y = Math.random() * 128;
    g.ellipse(x, y, 6 + Math.random() * 16, 4 + Math.random() * 10, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // fabric weave
  g.globalAlpha = 0.12;
  g.fillStyle = '#000';
  for (let i = 0; i < 128; i += 3) g.fillRect(i, 0, 1, 128);
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Leather/fabric glove grain. */
export function gloveTexture() {
  const [c, g] = canvas(64, 64);
  g.fillStyle = '#6a5a41';
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 400; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(30,22,10,0.22)' : 'rgba(210,190,150,0.14)';
    g.fillRect(Math.random() * 64, Math.random() * 64, 1 + Math.random() * 2, 1);
  }
  const t = tex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Small environment map so metals have something to reflect (sky gradient, sun patch, dark ground). */
export function makeEnvMap(renderer) {
  try {
    const scene = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 24, 16);
    const n = geo.attributes.position.count;
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const y = geo.attributes.position.getY(i) / 10;
      const x = geo.attributes.position.getX(i) / 10, z = geo.attributes.position.getZ(i) / 10;
      if (y > 0) c.setRGB(0.55 + 0.25 * (1 - y), 0.72 + 0.12 * (1 - y), 0.85 + 0.05 * (1 - y)); // sky
      else c.setRGB(0.16, 0.2, 0.1).lerp(new THREE.Color(0.35, 0.42, 0.28), 1 + y); // jungle floor
      // sun glow
      const s = Math.max(0, x * 0.5 + y * 0.8 + z * 0.3);
      if (s > 0.85) c.lerp(new THREE.Color(5, 4.4, 3.2), (s - 0.85) / 0.15);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false })));
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromScene(scene, 0.03);
    pm.dispose();
    geo.dispose();
    return rt.texture;
  } catch (e) {
    return null;
  }
}

function noiseCanvas(size, base, spread, speck, speckAlpha) {
  const [c, g] = canvas(size, size);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  const img = g.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * spread;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < size * size * 0.006; i++) {
    g.fillStyle = speck.replace('A', (Math.random() * speckAlpha).toFixed(2));
    g.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 1.5, 1);
  }
  return c;
}

function rep(t, n) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(n, n);
  return t;
}

/** Parkerized metal: albedo with edge-wear speckle + grain bump/roughness (same texture reused). */
export function metalDetail() {
  const c = noiseCanvas(128, '#d4d4d4', 38, 'rgba(255,255,255,A)', 0.9);
  const g = c.getContext('2d');
  for (let i = 0; i < 14; i++) {   // faint brushing streaks
    g.fillStyle = `rgba(255,255,255,${0.04 + Math.random() * 0.05})`;
    g.fillRect(0, Math.random() * 128, 128, 1);
  }
  return [rep(tex(c), 14), rep(tex(c, false), 14)];
}

/** Stippled polymer (grip texture). */
export function polymerDetail() {
  const c = noiseCanvas(128, '#cfcfcf', 30, 'rgba(0,0,0,A)', 0.7);
  return [rep(tex(c), 18), rep(tex(c, false), 18)];
}

/** Ripstop uniform cloth in muted multicam tones (low contrast so it reads as fabric). */
export function uniformTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#6b6a50';
  g.fillRect(0, 0, 128, 128);
  const cols = ['#5a5c44', '#7b7556', '#4d5038', '#837c5d'];
  for (let i = 0; i < 38; i++) {
    g.fillStyle = cols[i % 4];
    g.globalAlpha = 0.55;
    g.beginPath();
    g.ellipse(Math.random() * 128, Math.random() * 128, 7 + Math.random() * 14, 4 + Math.random() * 8, Math.random() * 3, 0, 6.28);
    g.fill();
  }
  g.globalAlpha = 0.18;
  g.fillStyle = '#000';
  for (let i = 0; i < 128; i += 2) { g.fillRect(i, 0, 1, 128); g.fillRect(0, i, 128, 1); }
  return rep(tex(c), 3);
}

/** Black tactical glove: fabric weave with leather palm speckle. */
export function tacGloveTexture() {
  const c = noiseCanvas(64, '#3e4043', 26, 'rgba(120,120,120,A)', 0.4);
  const g = c.getContext('2d');
  g.globalAlpha = 0.25;
  g.fillStyle = '#000';
  for (let i = 0; i < 64; i += 2) g.fillRect(i, 0, 1, 64);
  return rep(tex(c), 4);
}
