// Dschungel Wasserfall: the animated waterfall sheet (follows the terrain step), the creek ribbon above it and spray at the base.
// 3 transparent meshes without lights (MeshBasicMaterial), texture scrolled in update().
import * as THREE from 'three';
import { lerp, smoothstep } from '../../core/noise.js';
import { gorgeX, FALLS_Z } from './layout.js';

const CREEK_Y = 3.3, BED_Y = -2.6, WATER_Y = -1.2;
const bedAt = (z) => lerp(CREEK_Y, BED_Y, smoothstep(FALLS_Z - 1.8, FALLS_Z + 1.0, z));   // same profile as terrain.js

function streakTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 256);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * 64, w = 1 + rnd() * 3.5, y = rnd() * 256, h = 30 + rnd() * 110, a = 0.25 + rnd() * 0.6;
    const grad = g.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(0.5, `rgba(255,255,255,${a})`); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(x, y, w, h); g.fillRect(x, y - 256, w, h);
  }
  g.fillStyle = 'rgba(190,225,240,0.28)'; g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Triangle strip over rows [{ x0, x1, y, z, v }]. */
function strip(rows) {
  const pos = [], uv = [], idx = [];
  rows.forEach((r, i) => {
    pos.push(r.x0, r.y, r.z, r.x1, r.y, r.z); uv.push(0, r.v, 1, r.v);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeBoundingSphere();
  return g;
}

export function buildFallsWater(k) {
  const tex = streakTexture(), tex2 = tex.clone(); tex2.needsUpdate = true;
  const mk = (map, color, opacity) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // fall: rows along the terrain step from the lip (z = FALLS_Z - 2) to the water surface
  const fall = [];
  for (let i = 0; i <= 12; i++) {
    const z = FALLS_Z - 2.1 + (i / 12) * 3.6, rx = gorgeX(z), y = Math.max(bedAt(z) + 0.22, WATER_Y - 0.1);
    fall.push({ x0: rx - 2.9, x1: rx + 2.9, y, z, v: i / 12 * 1.4 });
  }
  const fm = new THREE.Mesh(strip(fall), mk(tex, 0xe6f6ff, 0.88)); fm.renderOrder = 6; fm.frustumCulled = false; fm.name = 'falls-sheet';   // names: the levolution event dries them up
  k.add(fm);
  // creek above the fall
  const creek = [];
  for (let z = -112; z <= FALLS_Z - 2.1; z += 2) { const rx = gorgeX(z); creek.push({ x0: rx - 3.3, x1: rx + 3.3, y: CREEK_Y + 0.1, z, v: z / 5 }); }
  const cm = new THREE.Mesh(strip(creek), mk(tex2, 0x7fb6c2, 0.7)); cm.renderOrder = 6; cm.frustumCulled = false; cm.name = 'falls-creek';
  k.add(cm);
  // spray clouds at the foot of the fall
  const sprayMat = new THREE.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false });
  const sprays = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), sprayMat), z = FALLS_Z + 1.8 + (i % 2) * 0.7, rx = gorgeX(z);
    m.position.set(rx + (i - 2.5) * 0.95, WATER_Y + 0.35, z); m.renderOrder = 7; m.name = 'falls-spray';
    sprays.push(m); k.add(m);
  }
  let t = 0;
  k.updaters.push((dt) => {
    t += dt;
    tex.offset.y -= dt * 1.7; tex2.offset.y -= dt * 0.35;
    sprays.forEach((m, i) => { const s = 1.0 + 0.3 * Math.sin(t * 1.3 + i * 1.7); m.scale.set(s * 1.3, s * 0.8, s); m.position.y = WATER_Y + 0.35 + 0.25 * Math.sin(t * 0.9 + i); });
  });
}
