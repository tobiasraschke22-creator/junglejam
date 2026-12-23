// Tank running gear: a textured belt (stadium-shaped ribbon whose texture scrolls), dark side plates and
// spinning road wheels. Track-local coordinates: -Z is forward, origin = track centre.
import * as THREE from 'three';
import { VehicleBuilder } from './vehicle-kit.js';
import { noSnow } from '../world/snow-cover.js';

export const TRACK = { x: 1.5, w: 0.7, zc: 2.9, R: 0.5, yc: -0.325, link: 0.36 };
export const WHEEL_ZS = [-2.0, -1.0, 0, 1.0, 2.0];
export const WHEEL_R = 0.4;

let treadCanvas = null;
function treadCanvasOnce() {
  if (treadCanvas) return treadCanvas;
  const c = document.createElement('canvas'); c.width = 32; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#26272a'; g.fillRect(0, 0, 32, 64);
  g.fillStyle = '#4a4a46'; g.fillRect(0, 4, 32, 26);                       // link plate
  g.fillStyle = '#34352f'; g.fillRect(0, 34, 32, 26);
  g.fillStyle = '#6a6a62'; g.fillRect(0, 4, 32, 3); g.fillRect(0, 34, 32, 3);   // bright leading edges
  g.fillStyle = '#15161a'; g.fillRect(14, 8, 4, 18);                         // guide-horn hole
  treadCanvas = c;
  return c;
}

/** Loop outline in (z, y): bottom run (front->rear), rear arc, top run (rear->front), front arc. */
function loop(R, zc, yc) {
  const pts = [];
  const add = (z, y, nz, ny) => pts.push({ z, y, nz, ny });
  for (let i = 0; i < 12; i++) add(-zc + (2 * zc * i) / 12, yc - R, 0, -1);
  for (let i = 0; i < 8; i++) { const a = (Math.PI * i) / 8; add(zc + R * Math.sin(a), yc - R * Math.cos(a), Math.sin(a), -Math.cos(a)); }
  for (let i = 0; i < 12; i++) add(zc - (2 * zc * i) / 12, yc + R, 0, 1);
  for (let i = 0; i < 8; i++) { const a = (Math.PI * i) / 8; add(-zc - R * Math.sin(a), yc + R * Math.cos(a), -Math.sin(a), Math.cos(a)); }
  return pts;
}

function beltGeometry(pts, w) {
  const n = pts.length;
  let P = 0;
  const s = [0];
  for (let i = 1; i <= n; i++) { const a = pts[i - 1], b = pts[i % n]; P += Math.hypot(b.z - a.z, b.y - a.y); s.push(P); }
  const links = Math.round(P / TRACK.link);
  const pos = [], nor = [], uv = [], idx = [], T = 0.07;                      // T: thickness of the links, seen at both edges
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n];
    for (const x of [-w / 2, w / 2]) { pos.push(x, p.y, p.z); nor.push(0, p.ny, p.nz); }
    const u = (s[i] / P) * links; uv.push(u, 0, u, 1);
    for (const x of [-1, 1]) for (const d of [0, T]) { pos.push(x * w / 2, p.y - p.ny * d, p.z - p.nz * d); nor.push(x, 0, 0); uv.push(u, d ? 0.12 : 0); }
    if (i < n) { const k = i * 6; idx.push(k, k + 1, k + 6, k + 1, k + 7, k + 6, k + 2, k + 3, k + 8, k + 3, k + 9, k + 8, k + 4, k + 5, k + 10, k + 5, k + 11, k + 10); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Shared materials of the running gear (per model: textures are per-track so they can scroll apart). */
export function trackMaterials(M, env) {
  const mk = () => {
    const t = new THREE.CanvasTexture(treadCanvasOnce());
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    return { tex: t, mat: noSnow(new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, metalness: 0.4, envMap: env, envMapIntensity: 0.3, side: THREE.DoubleSide })) };
  };
  void M;
  return [mk(), mk()];
}

let wheelGeo = null;
function wheelGeometry() {
  if (wheelGeo) return wheelGeo;
  const b = new VehicleBuilder(), RUB = { c: 0x1d1e1e }, RIM = { c: 0x474e35 }, HUB = { c: 0x2c2e29 };
  // outer face only: buildTrack turns it to its side
  b.lathe(RUB, [[0.31, 0], [WHEEL_R, 0.01], [WHEEL_R, 0.1], [0.31, 0.11]], 14);
  b.lathe(RIM, [[0, 0], [0.32, 0], [0.32, 0.1], [0.27, 0.05], [0.15, 0.05], [0.11, 0.12], [0, 0.12]], 10);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; b.box(HUB, 0.07, 0.07, 0.03, Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0.055, 0, 0, a); }
  wheelGeo = b.tinted().rotateY(Math.PI / 2);
  return wheelGeo;
}

/** Inner plate of one track (hull side: hides the inside of the belt). Added to the HULL builder, so it costs no draw call of its own. */
export function addTrackPlate(hullBuilder, M, side) {
  const { zc, R, yc } = TRACK;
  hullBuilder.profile(M.dark, loop(R - 0.04, zc, yc).map((p) => [p.z, p.y]), 0.5, 0.01, side * TRACK.x, 0, 0);
}

/**
 * Returns { group, tex, wheels, spin(dist) }. side = -1 (left) / +1 (right). low = fewer wheels (cheaper).
 * Road wheels + idler + sprocket are ONE InstancedMesh (1 draw call per track instead of 5-7); `wheels` = instance count only.
 */
export function buildTrack(M, trackMat, side, low) {
  const group = new THREE.Group();
  const { zc, R, yc, w } = TRACK;
  const belt = new THREE.Mesh(beltGeometry(loop(R, zc, yc), w), trackMat.mat);
  group.add(belt);
  const x = side * (w / 2 - 0.07), y = yc + 0.02;
  const spots = [...(low ? [-1.7, 0, 1.7] : WHEEL_ZS).map((z) => [z, 1]), [-zc, 0.9], [zc, 0.9]];   // [z, scale]: road wheels, then idler + sprocket
  const inst = new THREE.InstancedMesh(wheelGeometry(), M.wheel, spots.length);
  inst.userData.shared = true;
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  inst.frustumCulled = false;                                                     // tiny and always next to the belt
  const ang = new Float32Array(spots.length), pos = new THREE.Vector3(), sc = new THREE.Vector3(), qq = new THREE.Quaternion(), mm = new THREE.Matrix4(), ax = new THREE.Vector3(1, 0, 0), face = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side < 0 ? Math.PI : 0);
  const place = () => {
    for (let i = 0; i < spots.length; i++) inst.setMatrixAt(i, mm.compose(pos.set(x, y, spots[i][0]), qq.setFromAxisAngle(ax, ang[i]).multiply(face), sc.setScalar(spots[i][1])));
    inst.instanceMatrix.needsUpdate = true;
  };
  place();
  group.add(inst);
  group.traverse((o) => { if (o.isMesh) o.frustumCulled = o !== inst; });
  return {
    group, tex: trackMat.tex, wheels: spots,
    /** advance the belt and wheels by `dist` metres of ground travel (+ = forward). */
    spin(dist) {
      trackMat.tex.offset.x = (trackMat.tex.offset.x - dist / TRACK.link) % 1;
      for (let i = 0; i < spots.length; i++) ang[i] -= dist / (WHEEL_R * spots[i][1]);
      if (group.parent && group.parent.visible !== false) place();
    },
  };
}
