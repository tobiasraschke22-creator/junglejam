// Plant kinds of the streamed vegetation (Bauplan 19 E6a, used through veg-stream-meshes.js): low-poly near models with baked vertex colours,
// crossed-card reeds and the painted far silhouettes. Everything is built from a few icosahedron blobs, cones and cylinders (no files).
// A map names a model by id in its forest config (geo: 'pine' | 'birch' | 'oak' | 'shrub' | 'reed' | 'conifer'); 'conifer' is the E4 spruce cone tree.
import * as THREE from 'three';

/** Merge non-indexed geometries with a baked vertex colour each: parts = [[geometry, [r, g, b]], ...]. */
export function merge(parts) {
  const pos = [], nor = [], col = [];
  for (const [g, c] of parts) {
    const ng = g.index ? g.toNonIndexed() : g;
    pos.push(...ng.attributes.position.array); nor.push(...ng.attributes.normal.array);
    for (let i = 0; i < ng.attributes.position.count; i++) col.push(c[0], c[1], c[2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

/** Squashed icosahedron (20 faces, radial normals so the crown shades round, not faceted). */
function blob(x, y, z, r, sy = 1, sxz = 1) {
  const g = new THREE.IcosahedronGeometry(r, 0).toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    n.setXYZ(i, v.x, v.y * 0.8 + 0.2, v.z);
    p.setXYZ(i, p.getX(i) * sxz + x, p.getY(i) * sy + y, p.getZ(i) * sxz + z);
  }
  return g;
}
const trunk = (r0, r1, h, sides = 5) => { const g = new THREE.CylinderGeometry(r1, r0, h, sides, 1, true); g.translate(0, h / 2, 0); return g; };
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/** Scots pine: long reddish trunk, flat irregular crown clumps near the top (about 14 m at scale 1). */
export function pineGeometry(low) {
  const c = [0.085, 0.2, 0.075];
  const parts = [[trunk(0.3, 0.15, 10.5), [0.34, 0.2, 0.12]], [blob(0, 11.2, 0, 2.9, 0.5), c], [blob(1.3, 8.9, -0.6, 2.2, 0.5), shade(c, 0.85)], [blob(-0.6, 13, 0.4, 1.9, 0.55), shade(c, 1.12)]];
  if (!low) parts.push([blob(-1.5, 9.6, 1.1, 1.6, 0.5), shade(c, 0.9)]);
  return merge(parts);
}
/** Birch: slim white trunk, light elongated crown (about 11 m). */
export function birchGeometry(low) {
  const c = [0.3, 0.5, 0.13];
  const parts = [[trunk(0.2, 0.1, 8), [0.84, 0.82, 0.76]], [blob(0, 8.6, 0, 2.1, 1.45, 0.9), c], [blob(0.9, 6.5, 0.3, 1.5, 1.1, 0.9), shade(c, 0.88)]];
  if (!low) parts.push([blob(-0.5, 10.3, -0.2, 1.3, 1.1, 0.9), shade(c, 1.1)]);
  return merge(parts);
}
/** Oak / alder / lime: thick short trunk, wide dark rounded crown (about 10 m). */
export function oakGeometry(low) {
  const c = [0.13, 0.29, 0.08];
  const parts = [[trunk(0.45, 0.25, 4.2, 6), [0.25, 0.19, 0.13]], [blob(0, 6.6, 0, 3.3, 0.85), c], [blob(2.3, 5.4, 0.6, 2.3, 0.85), shade(c, 0.88)], [blob(-2.1, 5.5, -1, 2.4, 0.85), shade(c, 0.95)]];
  if (!low) parts.push([blob(0.2, 8.6, -0.3, 2.1, 0.9), shade(c, 1.1)]);
  return merge(parts);
}
/** Shrub / heather / juniper / hedge piece (about 1.3 m at scale 1; the colour comes from the instance tint). */
export function shrubGeometry() { return merge([[blob(0, 0.5, 0, 0.78, 0.75), [0.34, 0.36, 0.16]], [blob(0.55, 0.38, 0.3, 0.55, 0.8), [0.3, 0.33, 0.14]]]); }
/** E4 spruce: trunk + three stacked cones (sides 6 on low, 8 otherwise). */
export function coniferGeometry(low) {
  const s = low ? 6 : 8, parts = [[trunk(0.4, 0.22, 5), [0.3, 0.21, 0.13]]];
  [[2.6, 6.2, 3.3, 0.9], [4.8, 5.6, 2.55, 1.0], [7.4, 6.6, 1.75, 1.1]].forEach(([y, h, r, k]) => {
    const cone = new THREE.ConeGeometry(r, h, s, 1, true); cone.translate(0, y + h / 2, 0);
    parts.push([cone, [0.07 * k, 0.2 * k, 0.09 * k]]);
  });
  return merge(parts);
}
/** Reed clump: three crossed vertical cards 2.2 m wide, 1.9 m high (alpha-tested texture, see reedTexture). */
export function reedGeometry() {
  const pos = [], uv = [], nor = [], idx = [];
  [0, 1.0472, 2.0944].forEach((a, q) => {
    const c = Math.cos(a) * 1.1, s = Math.sin(a) * 1.1, o = q * 4;
    pos.push(-c, 0, -s, c, 0, s, c, 1.9, s, -c, 1.9, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let i = 0; i < 4; i++) nor.push(0, 1, 0);
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function texture(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t; }
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** Reed blades (thin, green / straw, a few brown cattail heads), transparent between. */
export function reedTexture() {
  const [c, g] = canvas(128, 64), rnd = rng(11);
  g.lineCap = 'round';
  for (let i = 0; i < 52; i++) {
    const x = 3 + rnd() * 122, h = 28 + rnd() * 34, lean = (rnd() - 0.5) * 8;
    g.strokeStyle = rnd() < 0.3 ? '#d4c274' : rnd() < 0.5 ? '#86b04a' : '#639436'; g.lineWidth = 2 + rnd() * 1.4;
    g.beginPath(); g.moveTo(x, 66); g.quadraticCurveTo(x + lean * 0.3, 64 - h * 0.5, x + lean, 64 - h); g.stroke();
    if (rnd() < 0.1) { g.fillStyle = '#6b4a2e'; g.fillRect(x + lean - 2, 64 - h - 5, 4, 10); }
  }
  const t = texture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;   // no mip chain: transparent texels would darken the blade edges
  return t;
}
/** Far silhouette of a broadleaf tree: trunk and a lumpy round crown. */
export function broadTexture() {
  const [c, g] = canvas(64, 128), rnd = rng(23);
  g.fillStyle = '#4a3a2a'; g.fillRect(29, 86, 6, 42);
  [[32, 52, 27], [18, 68, 17], [46, 68, 17], [30, 30, 17], [44, 42, 14], [16, 46, 13]].forEach(([x, y, r], i) => {
    const grad = g.createRadialGradient(x, y - r * 0.35, r * 0.2, x, y, r);
    grad.addColorStop(0, i % 2 ? '#4f8030' : '#5c8f36'); grad.addColorStop(1, '#2b5220');
    g.fillStyle = grad; g.beginPath(); g.ellipse(x + (rnd() - 0.5) * 2, y, r, r * 1.05, 0, 0, 6.2832); g.fill();
  });
  return texture(c);
}
