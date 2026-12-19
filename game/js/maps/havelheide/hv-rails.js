// Havelheide railway (Bauplan 19 E6 b): the east-west track (roads.js RAILS) as ONE textured ribbon mesh (ballast bed, sleepers, two steel rails;
// 1 draw call, no collider: the track is graded flat by the terrain). Over the river the ribbon follows the deck of the Bahnbruecke.
import * as THREE from 'three';
import { RAILS } from './roads.js';
import { smoothLine } from './geo.js';
import { havelHeight as hAt } from './terrain.js';
import { BRIDGES } from './hv-bridges.js';
import { wetAt } from './hv-place.js';

const HALF_W = 1.9, STEP = 6;

function texture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#7d756a'; g.fillRect(0, 0, 128, 64);                                // ballast
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${60 + (i * 37) % 70},${55 + (i * 23) % 60},${50 + (i * 11) % 50},0.55)`; g.fillRect((i * 53) % 128, (i * 29) % 64, 3, 2); }
  g.fillStyle = '#3a2d24'; for (let x = 6; x < 128; x += 32) g.fillRect(x, 4, 9, 56);   // sleepers (4 per repeat)
  g.fillStyle = '#9aa0a6'; g.fillRect(0, 17, 128, 3); g.fillRect(0, 44, 128, 3);       // rails
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** Ribbon height at (x, z): the bridge deck inside the Bahnbruecke, else the terrain. */
function levelAt(x, z) {
  const B = BRIDGES.bahn;
  if (Math.abs(x - B.x0) < B.half && Math.abs(z - B.z0) < 40) return B.top + 0.03;
  return hAt(x, z) + 0.06;
}

export function buildRails(k) {
  const line = smoothLine(RAILS[0], 6), pos = [], uv = [], idx = [];
  let u = 0, prev = null, last = -1;
  for (const [x, z] of line) {
    const ex = prev ? x - prev[0] : 1, ez = prev ? z - prev[1] : 0, l = Math.hypot(ex, ez) || 1;
    if (prev) u += l;
    const nx = -ez / l, nz = ex / l, bridge = Math.abs(x - BRIDGES.bahn.x0) < BRIDGES.bahn.half;
    prev = [x, z];
    if (!bridge && wetAt(x, z, -4)) { last = -1; continue; }                          // no track through water (the bridge carries it)
    const n = pos.length / 3;
    pos.push(x + nx * HALF_W, levelAt(x + nx * HALF_W, z + nz * HALF_W), z + nz * HALF_W, x - nx * HALF_W, levelAt(x - nx * HALF_W, z - nz * HALF_W), z - nz * HALF_W);
    uv.push(u / 4, 0, u / 4, 1);
    if (last >= 0) idx.push(last, last + 1, n, n, last + 1, n + 1);
    last = n;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals(); geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: texture(), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.name = 'rails'; m.receiveShadow = true; m.frustumCulled = false;
  k.add(m);
  return idx.length / 3;
}
