// Gadget models built from the weapon part library (weapons/gunparts.js): colours are baked into the vertices, so every model stays
// ONE mesh with one shared material = one draw call. Built once, then cloned (clones share geometry + material, nothing to dispose).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GunBuilder } from '../../weapons/gunparts.js';

const ink = (c) => ({ userData: {}, c: new THREE.Color(c) });
const C = { olive: ink(0x4b5538), green: ink(0x39432c), dark: ink(0x24282b), steel: ink(0x8d9699), metal: ink(0x575f64), black: ink(0x121415), tan: ink(0x8d7a58), sand: ink(0xa3946f), red: ink(0xd8321f), amber: ink(0xf0a428), glass: ink(0x2c5f78), cyan: ink(0x66d8ff), brick: ink(0x8a4b32), copper: ink(0xb0713c) };
let shared = null;
const cache = {};

/** Build once: fill(b) places parts with the colours of C, everything is merged into one mesh. */
function once(key, fill) {
  if (!cache[key]) {
    const b = new GunBuilder(), all = [];
    fill(b);
    for (const [m, list] of b.by) for (const g of list) {
      const n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) m.c.toArray(col, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
      all.push(g);
    }
    shared = shared || new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x30343a, shininess: 34 });
    const mesh = new THREE.Mesh(mergeGeometries(all, false), shared);
    cache[key] = new THREE.Group().add(mesh);
  }
  return cache[key].clone();
}
/** Upright turned part: pts = [[radius, height], ...] from the bottom up. */
const up = (b, m, pts, x = 0, y = 0, z = 0, seg = 16) => b._add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg).toNonIndexed(), m, x, y, z);
const rod = (b, m, a, c, r, seg = 8) => {
  const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  b._add(g, m, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2);
};
const ring = (n, f, off = 0) => { for (let i = 0; i < n; i++) f(off + (i / n) * Math.PI * 2, i); };

/** Thrown canister with coloured body, vents, fuze, lever and ring. */
export const thrown = (color) => once('thrown' + color, (b) => {
  const c = ink(color);
  up(b, c, [[0, -0.085], [0.05, -0.085], [0.055, -0.078], [0.055, 0.072], [0.05, 0.08], [0, 0.08]]);
  for (const y of [-0.066, 0.056]) up(b, C.dark, [[0.054, y], [0.058, y + 0.002], [0.058, y + 0.012], [0.054, y + 0.014]]);
  up(b, C.sand, [[0.0545, -0.012], [0.0562, -0.012], [0.0562, 0.02], [0.0545, 0.02]]);
  ring(6, (a) => b.cylY(C.black, 0.008, 0.008, 0.003, Math.cos(a) * 0.034, 0.081, Math.sin(a) * 0.034, 8));
  up(b, C.metal, [[0, 0.08], [0.02, 0.08], [0.02, 0.1], [0.014, 0.104], [0.014, 0.128], [0, 0.13]], 0, 0, 0, 12);
  b.rbox(C.steel, 0.056, 0.005, 0.018, 0.001, 0.02, 0.126, 0).rbox(C.steel, 0.005, 0.12, 0.018, 0.001, 0.057, 0.068, 0, 0, 0, 0.2).torus(C.steel, 0.016, 0.0022, -0.026, 0.112, 0, 0, Math.PI / 2, 0);
});

/** Sentry turret: tripod foot (origin on the ground) and a head that turns (origin = pivot, barrels point to -Z). */
export const turretFoot = () => once('tfoot', (b) => {
  up(b, C.dark, [[0, 0.3], [0.085, 0.3], [0.085, 0.36], [0.055, 0.4], [0.055, 0.7], [0.08, 0.73], [0.1, 0.75], [0.1, 0.8], [0, 0.8]]);
  up(b, C.steel, [[0.055, 0.5], [0.06, 0.5], [0.06, 0.53], [0.055, 0.53]]);
  ring(3, (a) => {
    const x = Math.cos(a), z = Math.sin(a);
    rod(b, C.olive, [x * 0.05, 0.4, z * 0.05], [x * 0.4, 0.03, z * 0.4], 0.026, 10); rod(b, C.steel, [x * 0.05, 0.6, z * 0.05], [x * 0.24, 0.22, z * 0.24], 0.012);
    up(b, C.dark, [[0, 0], [0.075, 0], [0.07, 0.018], [0.03, 0.04], [0, 0.04]], x * 0.41, 0, z * 0.41, 14); b.cylY(C.steel, 0.01, 0.01, 0.06, x * 0.45, 0.03, z * 0.45, 8);
  }, 0.52);
  b.solid(C.green, [[-0.09, 0.4], [0.09, 0.4], [0.09, 0.62], [-0.09, 0.62]], 0.12, 0.012, { x: 0.12 }).box(C.amber, 0.002, 0.03, 0.05, 0.181, 0.56, 0);      // battery
});
export const turretHead = () => once('thead', (b) => {
  b.solid(C.olive, [[-0.24, -0.06], [-0.2, -0.11], [0.2, -0.11], [0.25, -0.05], [0.25, 0.06], [0.2, 0.12], [-0.12, 0.12], [-0.24, 0.05]], 0.26, 0.022, { seg: 2 });
  up(b, C.dark, [[0, -0.16], [0.085, -0.16], [0.09, -0.11], [0, -0.11]]);
  for (const s of [-1, 1]) {   // side plates, vents, ammo boxes
    b.solid(C.green, [[-0.18, -0.08], [0.14, -0.08], [0.16, -0.04], [0.16, 0.06], [-0.1, 0.08], [-0.18, 0.02]], 0.02, 0.006, { x: s * 0.137 });
    for (let i = 0; i < 4; i++) b.box(C.black, 0.004, 0.05, 0.012, s * 0.147, 0.005, 0.03 + i * 0.026, 0.25);
    b.tube(C.dark, 0.026, -0.62, -0.2, -0.005, { x: s * 0.05, seg: 14, bore: 0.017 }).tube(C.metal, 0.015, -0.78, -0.6, -0.005, { x: s * 0.05, seg: 12 }).tube(C.dark, 0.021, -0.81, -0.75, -0.005, { x: s * 0.05, seg: 12, bore: 0.01 });
    for (let i = 0; i < 5; i++) b.box(C.black, 0.054, 0.012, 0.03, s * 0.05, -0.005, -0.3 - i * 0.062);
  }
  b.solid(C.dark, [[-0.3, -0.05], [-0.2, -0.06], [-0.2, 0.05], [-0.3, 0.04]], 0.19, 0.012);
  // sensor head: camera, laser, warning light, antenna
  b.solid(C.dark, [[-0.1, 0.11], [0.1, 0.11], [0.1, 0.19], [0.08, 0.21], [-0.08, 0.21], [-0.1, 0.19]], 0.13, 0.012, { seg: 2 });
  b.tube(C.black, 0.03, -0.135, -0.09, 0.16, { x: -0.028, seg: 16, bore: 0.024, deep: 0.01 }).turn(C.glass, [[0, -0.128], [0.024, -0.126]], 0.16, { x: -0.028 }).tube(C.black, 0.014, -0.12, -0.09, 0.16, { x: 0.034, seg: 12 }).turn(C.red, [[0, -0.122], [0.009, -0.121]], 0.16, { x: 0.034, seg: 10 });
  up(b, C.red, [[0.018, 0.21], [0.018, 0.232], [0.01, 0.244], [0, 0.246]], 0.035, 0, 0.05, 12); rod(b, C.black, [-0.045, 0.2, 0.07], [-0.055, 0.46, 0.1], 0.004, 6);
});

/** Quadcopter: shaped hull, camera ball, arms, motors with two-blade rotors and guards, landing skids. */
export const drone = () => once('drone', (b) => {
  b.solid(C.dark, [[-0.17, -0.02], [-0.12, -0.045], [0.12, -0.045], [0.17, -0.01], [0.15, 0.03], [0.06, 0.052], [-0.08, 0.05], [-0.16, 0.02]], 0.15, 0.018, { seg: 2 });
  b.solid(C.olive, [[-0.08, 0.044], [0.09, 0.044], [0.07, 0.066], [-0.06, 0.066]], 0.09, 0.008).box(C.amber, 0.05, 0.002, 0.012, 0, 0.0668, 0.03);
  ring(4, (a, i) => {
    const x = Math.cos(a) * 0.29, z = Math.sin(a) * 0.29;
    rod(b, C.metal, [Math.cos(a) * 0.06, 0.012, Math.sin(a) * 0.06], [x, 0.03, z], 0.013); up(b, C.dark, [[0, 0.0], [0.022, 0.0], [0.026, 0.02], [0.024, 0.055], [0.01, 0.062], [0, 0.064]], x, 0, z, 12);
    b.box(C.black, 0.25, 0.003, 0.02, x, 0.066, z, 0.12, i * 0.9 + 0.4, 0).torus(C.metal, 0.135, 0.005, x, 0.05, z, Math.PI / 2, 0, 0);
    up(b, z < 0 ? C.red : C.cyan, [[0, -0.01], [0.009, -0.008], [0.009, 0.001]], x, 0, z, 8);
  }, Math.PI / 4);
  b.sphere(C.black, 0.042, 0, -0.058, -0.1).tube(C.black, 0.022, -0.158, -0.13, -0.062, { seg: 14, bore: 0.017, deep: 0.006 }).turn(C.glass, [[0, -0.153], [0.017, -0.152]], -0.062, { seg: 14 }).solid(C.metal, [[-0.115, -0.05], [-0.085, -0.05], [-0.085, -0.02], [-0.115, -0.02]], 0.06, 0.004);
  for (const s of [-1, 1]) { rod(b, C.metal, [s * 0.09, -0.12, -0.11], [s * 0.09, -0.12, 0.13], 0.006); for (const z of [-0.06, 0.08]) rod(b, C.metal, [s * 0.05, -0.03, z], [s * 0.09, -0.12, z], 0.005); }
});

/** Motion sensor: ribbed base on three pegs, dome with lens ring, whip antenna. */
export const sensor = () => once('sensor', (b) => {
  up(b, C.green, [[0, 0.02], [0.14, 0.02], [0.145, 0.03], [0.13, 0.06], [0.1, 0.075], [0, 0.075]], 0, 0, 0, 20);
  ring(3, (a) => { rod(b, C.steel, [Math.cos(a) * 0.13, 0.05, Math.sin(a) * 0.13], [Math.cos(a) * 0.17, -0.02, Math.sin(a) * 0.17], 0.007); });
  up(b, C.dark, [[0.085, 0.07], [0.085, 0.105], [0.078, 0.112], [0, 0.112]], 0, 0, 0, 20);
  ring(6, (a) => b.box(C.cyan, 0.003, 0.016, 0.034, Math.cos(a) * 0.085, 0.09, Math.sin(a) * 0.085, 0, -a, 0));
  up(b, C.olive, [[0.07, 0.11], [0.066, 0.135], [0.045, 0.155], [0, 0.162]], 0, 0, 0, 18); up(b, C.red, [[0.012, 0.158], [0.01, 0.17], [0, 0.173]], 0, 0, 0, 10);
  up(b, C.dark, [[0.014, 0.07], [0.012, 0.16], [0, 0.16]], 0.09, 0, 0.04, 10); rod(b, C.black, [0.09, 0.15, 0.04], [0.1, 0.55, 0.05], 0.004, 6); b.sphere(C.black, 0.009, 0.1, 0.55, 0.05, 1, 1, 1, 8);
});

/** Spawn beacon: ruggedised radio case with screen, knobs and handle, telescopic mast with crossed antenna. */
export const beacon = () => once('beacon', (b) => {
  b.solid(C.olive, [[-0.15, 0.03], [0.15, 0.03], [0.15, 0.27], [0.13, 0.29], [-0.13, 0.29], [-0.15, 0.27]], 0.42, 0.018, { seg: 2 });
  for (const s of [-1, 1]) for (const z of [-0.135, 0.135]) { b.solid(C.dark, [[z - 0.025, 0.0], [z + 0.025, 0.0], [z + 0.025, 0.3], [z - 0.025, 0.3]], 0.05, 0.01, { x: s * 0.192 }); }
  b.box(C.black, 0.17, 0.1, 0.006, -0.06, 0.185, -0.151).box(C.cyan, 0.15, 0.08, 0.003, -0.06, 0.185, -0.1545).box(C.glass, 0.15, 0.012, 0.0032, -0.06, 0.17, -0.1547);
  for (let i = 0; i < 3; i++) b.cylZ(C.dark, 0.016, 0.019, 0.022, 0.06 + i * 0.04, 0.21, -0.16, 12); for (let i = 0; i < 4; i++) b.box(i === 1 ? C.amber : C.metal, 0.018, 0.012, 0.006, 0.055 + i * 0.027, 0.16, -0.153);
  for (let i = 0; i < 6; i++) b.box(C.black, 0.24, 0.006, 0.004, 0, 0.07 + i * 0.012, -0.1505);
  b.solid(C.dark, [[-0.08, 0.29], [-0.065, 0.29], [-0.06, 0.325], [0.06, 0.325], [0.065, 0.29], [0.08, 0.29], [0.07, 0.342], [-0.07, 0.342]], 0.03, 0.005, { x: -0.13 });
  // mast
  up(b, C.metal, [[0, 0.29], [0.045, 0.29], [0.04, 0.32], [0.022, 0.34], [0.022, 0.9], [0, 0.9]], 0.05); up(b, C.dark, [[0.021, 0.86], [0.028, 0.865], [0.028, 0.9], [0.021, 0.905]], 0.05); rod(b, C.steel, [0.05, 0.9, 0], [0.05, 1.55, 0], 0.014, 10); rod(b, C.steel, [0.05, 1.55, 0], [0.05, 2.12, 0], 0.008, 8);
  for (const [y, l] of [[1.5, 0.2], [1.75, 0.26]]) { rod(b, C.metal, [0.05 - l, y, 0], [0.05 + l, y, 0], 0.007, 6); rod(b, C.metal, [0.05, y + 0.03, -l], [0.05, y + 0.03, l], 0.007, 6); up(b, C.dark, [[0, y - 0.02], [0.025, y - 0.02], [0.025, y + 0.05], [0, y + 0.05]], 0.05, 0, 0, 10); }
  up(b, C.red, [[0.016, 2.11], [0.016, 2.14], [0.008, 2.152], [0, 2.154]], 0.05, 0, 0, 10); ring(3, (a) => rod(b, C.black, [0.05, 1.2, 0], [0.05 + Math.cos(a) * 0.5, 0.02, Math.sin(a) * 0.5], 0.003, 5), 0.4);
});

/** Demolition pack: wrapped charges, straps, receiver box with display, wires, antenna. */
export const demo = () => once('demo', (b) => {
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) b.rbox(k ? C.sand : C.tan, 0.108, 0.055, 0.25, 0.01, (i - 1) * 0.113, 0.03 + k * 0.056, 0);
  for (const z of [-0.07, 0.075]) { b.box(C.black, 0.352, 0.004, 0.03, 0, 0.116, z).box(C.black, 0.004, 0.118, 0.03, 0.172, 0.058, z).box(C.black, 0.004, 0.118, 0.03, -0.172, 0.058, z); b.rbox(C.steel, 0.034, 0.008, 0.038, 0.002, -0.12, 0.12, z); }
  b.solid(C.dark, [[-0.055, 0.115], [0.055, 0.115], [0.055, 0.155], [0.045, 0.165], [-0.045, 0.165], [-0.055, 0.155]], 0.15, 0.008, { x: 0.04 });
  b.box(C.red, 0.07, 0.002, 0.03, 0.02, 0.1658, -0.012).box(C.black, 0.076, 0.0012, 0.036, 0.02, 0.1655, -0.012); up(b, C.amber, [[0.008, 0.164], [0.008, 0.174], [0, 0.176]], 0.085, 0, -0.012, 10); up(b, C.metal, [[0.011, 0.164], [0.011, 0.172], [0, 0.172]], 0.085, 0, 0.025, 10);
  rod(b, C.black, [0.1, 0.16, 0.04], [0.11, 0.36, 0.05], 0.0035, 6);
  for (const [x, c] of [[-0.05, C.red], [-0.08, C.amber], [-0.11, C.cyan]]) { rod(b, c, [-0.034, 0.14, x * 0.4], [x - 0.02, 0.128, 0.0], 0.0035, 6); rod(b, c, [x - 0.02, 0.128, 0.0], [x - 0.03, 0.1, 0.128], 0.0035, 6); }
});

/** Trip wire across the local X axis: two stakes with a charge and a pull igniter, thin wire (length in m). */
export const wire = (len) => once('wire' + len, (b) => {
  const h = len / 2;
  for (const s of [-1, 1]) {
    const x = s * h;
    b.solid(C.dark, [[-0.02, -0.04], [0.02, -0.04], [0.02, 0.46], [0.0, 0.49], [-0.02, 0.46]], 0.012, 0.003, { x }); rod(b, C.metal, [x + s * 0.12, 0.0, 0.05], [x, 0.3, 0], 0.006, 6);
    b.torus(C.steel, 0.012, 0.0025, x - s * 0.012, 0.32, 0, 0, Math.PI / 2, 0);
  }
  up(b, C.olive, [[0, 0.17], [0.042, 0.17], [0.046, 0.176], [0.046, 0.27], [0.04, 0.28], [0, 0.28]], -h + 0.055, 0, 0, 16); for (const y of [0.195, 0.25]) b.rbox(C.steel, 0.12, 0.01, 0.1, 0.004, -h + 0.045, y, 0);
  up(b, C.brick, [[0.0462, 0.215], [0.0475, 0.215], [0.0475, 0.235], [0.0462, 0.235]], -h + 0.055, 0, 0, 16); up(b, C.copper, [[0.012, 0.28], [0.012, 0.33], [0.006, 0.34], [0, 0.34]], -h + 0.055, 0, 0, 10);
  b.box(C.metal, len, 0.005, 0.005, 0, 0.32, 0);
});

/** Shield pane: translucent, one mesh (the only gadget with a transparent material). Soft hexagon grid, bright rim. */
let paneMat = null;
function paneTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = 'rgba(111,200,255,0.24)'; x.fillRect(0, 0, 256, 256); x.strokeStyle = 'rgba(190,235,255,0.55)'; x.lineWidth = 1.5;
  const r = 18, w = r * Math.sqrt(3);
  for (let j = -1; j < 11; j++) for (let i = -1; i < 10; i++) { x.beginPath(); for (let k = 0; k <= 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; x.lineTo((i + (j & 1) / 2) * w + Math.cos(a) * r, j * r * 1.5 + Math.sin(a) * r); } x.stroke(); }
  x.strokeStyle = 'rgba(225,248,255,0.95)'; x.lineWidth = 7; x.strokeRect(3, 3, 250, 250);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function pane(w, h) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), paneMat || (paneMat = new THREE.MeshBasicMaterial({ map: paneTexture(), transparent: true, depthWrite: false })));
  m.renderOrder = 3;
  return m;
}
