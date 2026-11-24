// Procedural soldier geometry: one merged, vertex-coloured mesh per rigid body part, shared by all bots of a team.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patchFabric, ACCENT_MIX } from './body-fabric.js';

// Pose constants shared with body.js (metres).
export const DIM = {
  hipsY: 0.94, thigh: 0.46, shin: 0.40, foot: 0.08,
  hipX: 0.10, spineY: 0.10,
  shoulderX: 0.255, shoulderY: 0.45, upperArm: 0.28, foreArm: 0.30,
};

const WHITE_UV = 0.04;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

/** Clone a primitive, place it, bake a colour (and camo / plain uv) into it. */
function part(geo, color, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], camo = false, accent = false, head = false } = {}) {
  const g = geo.clone();
  _e.set(rot[0], rot[1], rot[2]);
  _q.setFromEuler(_e);
  _m.compose(_p.set(pos[0], pos[1], pos[2]), _q, _s.set(scale[0], scale[1], scale[2]));
  g.applyMatrix4(_m);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aMask', new THREE.BufferAttribute(new Float32Array(n).fill(accent ? 1 : 0), 1));   // 1 = team accent colour (instance attribute)
  g.setAttribute('aHead', new THREE.BufferAttribute(new Float32Array(n).fill(head ? 1 : 0), 1));   // 1 = rotates with the head (shader, per-instance aLook)
  if (!camo) {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, WHITE_UV, WHITE_UV);
  }
  return g;
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 3, 8);
const cyl = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);
const sph = (r, ws = 12, hs = 8) => new THREE.SphereGeometry(r, ws, hs);

const merge = (list) => {
  const g = mergeGeometries(list, false);
  list.forEach((x) => x.dispose());
  g.computeBoundingSphere();
  return g;
};

export function makeCamoTexture() {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d');
  c.fillStyle = '#e6e2d0';
  c.fillRect(0, 0, S, S);
  const tones = ['#b9b496', '#8d9070', '#6e7a58', '#a69a76', '#d4d0b8', '#5d6648'];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 70; i++) {
    c.fillStyle = tones[(rnd() * tones.length) | 0];
    c.beginPath();
    const x = rnd() * S, y = rnd() * S, r = 5 + rnd() * 14;
    c.ellipse(x, y, r, r * (0.4 + rnd() * 0.5), rnd() * Math.PI, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 14, 14);   // plain area used by non-camo parts
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

// Head turn without a separate mesh: head vertices (aHead = 1) are rotated about the neck by the per-instance aLook (yaw, pitch, roll).
const HEAD_GLSL = `const vec3 NECK = vec3(0.0, 0.5, 0.0);
mat3 headRot(vec3 l) {
  float cy = cos(l.x), sy = sin(l.x), cp = cos(l.y), sp = sin(l.y), cr = cos(l.z), sr = sin(l.z);
  return mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(1.0, 0.0, 0.0, 0.0, cp, sp, 0.0, -sp, cp) * mat3(cr, sr, 0.0, -sr, cr, 0.0, 0.0, 0.0, 1.0);
}`;

export function makeBotMaterial(rich = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: makeCamoTexture(), roughness: 0.85, metalness: 0.04, emissive: new THREE.Color(0x232a1e) });
  // team colour: vertices with aMask = 1 take the per-instance aAccent colour
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aMask;\nattribute float aHead;\nattribute vec3 aAccent;\nattribute vec3 aLook;\n' + HEAD_GLSL)
      .replace('#include <beginnormal_vertex>', 'mat3 hR = aHead > 0.5 ? headRot(aLook) : mat3(1.0);\n#include <beginnormal_vertex>\nobjectNormal = hR * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = NECK + hR * (transformed - NECK);')
      .replace('#include <color_vertex>', '#include <color_vertex>\n' + (rich ? ACCENT_MIX : '#ifdef USE_COLOR\nvColor.rgb = mix(vColor.rgb, aAccent, aMask);\n#endif'));
    if (rich) patchFabric(sh);   // Mittel+: fabric grain, folds, per-bot variation (body-fabric.js)
  };
  if (rich) m.customProgramCacheKey = () => 'bot-fabric';
  return m;
}

// One neutral jungle palette for both teams; the accent parts (mask 1) take the team colour per instance.
const PAL = { camo: 0x727a5a, pants: 0x626a4b, vest: 0x3a414b, accent: 0xffffff, helmet: 0x4d5640, band: 0xffffff };
const SKIN = 0xc79a78, BOOT = 0x1d1b19, GLOVE = 0x23211f, METAL = 0x2a2c2f, METAL2 = 0x3a3d41, SCOPE = 0x181a1c;

function buildTorso(p) {
  const L = [];
  L.push(part(box(0.40, 0.46, 0.23), p.camo, { pos: [0, 0.25, 0], camo: true }));
  L.push(part(box(0.44, 0.34, 0.285), p.vest, { pos: [0, 0.29, 0.005] }));
  L.push(part(box(0.30, 0.20, 0.05), METAL2, { pos: [0, 0.31, -0.15] }));                       // chest plate
  L.push(part(box(0.45, 0.055, 0.295), p.accent, { pos: [0, 0.41, 0.005], accent: true }));                  // team band
  for (const sx of [-1, 1]) {
    L.push(part(box(0.11, 0.05, 0.16), p.accent, { pos: [sx * 0.2, 0.49, 0], accent: true }));               // shoulder patch
    L.push(part(box(0.09, 0.11, 0.05), METAL, { pos: [sx * 0.11, 0.14, -0.15] }));              // mag pouches
  }
  L.push(part(box(0.09, 0.09, 0.05), METAL, { pos: [0, 0.14, -0.15] }));
  L.push(part(box(0.30, 0.34, 0.13), p.helmet, { pos: [0, 0.30, 0.2], camo: true }));           // backpack
  L.push(part(cyl(0.065, 0.1, 8), SKIN, { pos: [0, 0.53, 0], head: true }));                                // neck
  L.push(part(sph(0.1, 14, 10), SKIN, { pos: [0, 0.615, -0.005], scale: [0.95, 1.08, 1], head: true }));    // head
  L.push(part(box(0.19, 0.04, 0.05), SCOPE, { pos: [0, 0.635, -0.085], head: true }));                      // glasses
  L.push(part(box(0.17, 0.07, 0.14), METAL, { pos: [0, 0.565, -0.045], head: true }));                      // face wrap
  const helmet = new THREE.SphereGeometry(0.128, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
  L.push(part(helmet, p.helmet, { pos: [0, 0.625, 0.005], scale: [1, 0.95, 1.08], camo: true, head: true }));
  L.push(part(cyl(0.13, 0.035, 14), p.band, { pos: [0, 0.64, 0.005], scale: [1, 1, 1.08], accent: true, head: true }));    // team helmet band
  L.push(part(box(0.2, 0.025, 0.07), p.helmet, { pos: [0, 0.655, -0.12], head: true }));                    // brim
  return merge(L);
}

function buildArm(p, side) {
  const upper = [
    part(cap(0.052, 0.17), p.camo, { pos: [0, -0.135, 0], camo: true }),
    part(cyl(0.058, 0.055, 10), p.accent, { pos: [0, -0.09, 0], accent: true }),                              // armband
  ];
  const fore = [
    part(cap(0.046, 0.17), p.camo, { pos: [0, -0.125, 0], camo: true }),
    part(box(0.075, 0.09, 0.09), GLOVE, { pos: [0, -0.27, 0] }),
  ];
  return { upper: merge(upper), fore: merge(fore), side };
}

function buildLeg(p) {
  const thigh = merge([
    part(cap(0.09, 0.30), p.pants, { pos: [0, -0.23, 0], camo: true }),
    part(box(0.07, 0.13, 0.08), METAL, { pos: [0.075, -0.2, 0] }),                              // cargo pocket
  ]);
  const shin = merge([
    part(cap(0.07, 0.26), p.pants, { pos: [0, -0.2, 0], camo: true }),
    part(box(0.115, 0.11, 0.28), BOOT, { pos: [0, -0.345, -0.05] }),
    part(box(0.1, 0.1, 0.09), METAL, { pos: [0, -0.02, -0.075] }),                              // knee pad
  ]);
  return { thigh, shin };
}

function buildPelvis(p) {
  return merge([
    part(box(0.35, 0.2, 0.22), p.pants, { pos: [0, 0.03, 0], camo: true }),
    part(box(0.37, 0.05, 0.235), METAL, { pos: [0, 0.14, 0] }),                                 // belt
  ]);
}

// ----------------------------------------------------------------- weapons (barrel along -z, origin at pistol grip)
function buildRifle() {
  return merge([
    part(box(0.052, 0.085, 0.36), METAL, { pos: [0, 0.03, -0.1] }),
    part(box(0.044, 0.095, 0.2), METAL2, { pos: [0, 0.0, 0.2], rot: [0.08, 0, 0] }),              // stock
    part(box(0.058, 0.065, 0.26), METAL2, { pos: [0, 0.015, -0.4] }),                            // handguard
    part(cyl(0.011, 0.34, 8), METAL, { pos: [0, 0.03, -0.7], rot: [Math.PI / 2, 0, 0] }),
    part(cyl(0.02, 0.07, 8), SCOPE, { pos: [0, 0.03, -0.88], rot: [Math.PI / 2, 0, 0] }),
    part(box(0.036, 0.15, 0.065), METAL, { pos: [0, -0.1, -0.12], rot: [0.25, 0, 0] }),          // magazine
    part(box(0.034, 0.1, 0.05), METAL, { pos: [0, -0.07, 0.03], rot: [-0.3, 0, 0] }),            // grip
    part(box(0.04, 0.045, 0.1), SCOPE, { pos: [0, 0.1, -0.1] }),                                 // optic
  ]);
}

function buildSniper() {
  return merge([
    part(box(0.05, 0.08, 0.42), METAL, { pos: [0, 0.03, -0.1] }),
    part(box(0.05, 0.11, 0.26), 0x3a3226, { pos: [0, -0.005, 0.25], rot: [0.06, 0, 0] }),
    part(cyl(0.013, 0.62, 8), METAL, { pos: [0, 0.035, -0.62], rot: [Math.PI / 2, 0, 0] }),
    part(cyl(0.024, 0.14, 8), SCOPE, { pos: [0, 0.035, -0.96], rot: [Math.PI / 2, 0, 0] }),
    part(cyl(0.03, 0.26, 10), SCOPE, { pos: [0, 0.115, -0.1], rot: [Math.PI / 2, 0, 0] }),       // scope tube
    part(box(0.03, 0.04, 0.05), METAL, { pos: [0, 0.075, -0.1] }),
    part(box(0.03, 0.09, 0.05), METAL, { pos: [0, -0.07, -0.04] }),
    part(cyl(0.006, 0.28, 6), METAL, { pos: [0.03, -0.1, -0.7], rot: [0.5, 0, 0] }),             // bipod
  ]);
}

function buildPistol() {
  return merge([
    part(box(0.032, 0.05, 0.17), METAL, { pos: [0, 0.055, -0.06] }),
    part(box(0.034, 0.1, 0.05), METAL2, { pos: [0, -0.01, 0.01], rot: [-0.2, 0, 0] }),
  ]);
}

/** Shoulder-fired launcher (barrel along -z, origin at the shoulder rest). */
export function buildRpg() {
  return merge([
    part(cyl(0.06, 1.0, 10), 0x3b4034, { pos: [0, 0, -0.05], rot: [Math.PI / 2, 0, 0] }),
    part(cyl(0.085, 0.14, 10), 0x2a2c2f, { pos: [0, 0, 0.5], rot: [Math.PI / 2, 0, 0] }),         // rear flare
    part(new THREE.ConeGeometry(0.075, 0.2, 10), 0x6b7355, { pos: [0, 0, -0.68], rot: [-Math.PI / 2, 0, 0] }),   // warhead
    part(box(0.03, 0.09, 0.22), METAL, { pos: [0, -0.09, -0.05] }),                                // grip
    part(box(0.03, 0.05, 0.1), SCOPE, { pos: [0, 0.09, -0.15] }),                                   // sight
  ]);
}
export const RPG_MUZZLE_Z = -0.78;

export const WEAPON_MUZZLE_Z = { rifle: -0.93, sniper: -1.05, pistol: -0.16 };
export const WEAPON_GRIP = {
  rifle: { right: [0, -0.02, 0.02], left: [0, -0.01, -0.3], mag: [0, -0.12, -0.12], charge: [0.03, 0.06, -0.02] },
  sniper: { right: [0, -0.02, 0.02], left: [0, -0.01, -0.3], mag: [0, -0.1, -0.06], charge: [0.04, 0.07, -0.02] },
  pistol: { right: [0, -0.02, 0.02], left: [0, -0.04, -0.02], mag: [0, -0.06, 0.02], charge: [0, 0.07, -0.03] },
};

let cache = null;
/** Geometry set shared by all bots (team colour comes from the per-instance accent attribute). */
export function getTemplates() {
  if (cache) return cache;
  const p = PAL;
  const arm = buildArm(p, 1);
  const leg = buildLeg(p);
  cache = {
    pelvis: buildPelvis(p), torso: buildTorso(p), upper: arm.upper, fore: arm.fore, thigh: leg.thigh, shin: leg.shin,
    rifle: buildRifle(), sniper: buildSniper(), pistol: buildPistol(), rpg: buildRpg(), far: buildFar(p),
  };
  return cache;
}

/** Low-poly silhouette for distant bots (static standing pose, ~70 triangles). */
function buildFar(p) {
  return merge([
    part(box(0.2, 0.9, 0.2), p.pants, { pos: [-0.1, 0.45, 0] }),
    part(box(0.2, 0.9, 0.2), p.pants, { pos: [0.1, 0.45, 0] }),
    part(box(0.44, 0.55, 0.28), p.vest, { pos: [0, 1.22, 0] }),
    part(box(0.45, 0.07, 0.3), p.accent, { pos: [0, 1.38, 0], accent: true }),
    part(box(0.2, 0.22, 0.2), p.helmet, { pos: [0, 1.65, 0] }),
    part(box(0.07, 0.1, 0.95), METAL, { pos: [0.1, 1.2, -0.4] }),
  ]);
}
