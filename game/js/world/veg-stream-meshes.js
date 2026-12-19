// Shared meshes of the streamed forest (world/veg-stream.js): a low-poly conifer for the near ring and a crossed-card impostor with a
// painted silhouette for the far band. Both are InstancedMeshes (one draw call each); every tree is 14 m tall at scale 1.
import * as THREE from 'three';

export const TREE_H = 14, TREE_R = 3.3;   // unit tree: height and crown radius (m)

/** Merge non-indexed geometries with a baked vertex colour each. */
function merge(parts) {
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

/** Trunk + three stacked cones (sides 6 on low, 8 otherwise): about 40 / 56 triangles. */
export function nearTreeGeometry(low) {
  const s = low ? 6 : 8, parts = [];
  const trunk = new THREE.CylinderGeometry(0.22, 0.4, 5, 5, 1, true); trunk.translate(0, 2.5, 0);
  parts.push([trunk, [0.3, 0.21, 0.13]]);
  [[2.6, 6.2, 3.3, 0.9], [4.8, 5.6, 2.55, 1.0], [7.4, 6.6, 1.75, 1.1]].forEach(([y, h, r, k]) => {
    const cone = new THREE.ConeGeometry(r, h, s, 1, true); cone.translate(0, y + h / 2, 0);
    parts.push([cone, [0.07 * k, 0.2 * k, 0.09 * k]]);
  });
  return merge(parts);
}

/** Two crossed cards of the unit tree (1 wide, 1 high, base at y = 0), normals up so they light like the ground. */
export function farTreeGeometry() {
  const p = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, 0, 0, -0.5, 0, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5];
  const uv = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(24).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return geo;
}

/** Silhouette of a conifer (alpha-tested): stacked ragged tiers, darker towards the bottom of every tier. */
function silhouetteTexture() {
  const W = 64, H = 128, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.fillStyle = '#4a3624'; g.fillRect(W / 2 - 2, H * 0.72, 4, H * 0.28);                     // trunk
  const tiers = [[0.62, 0.34, 0.46], [0.42, 0.3, 0.37], [0.2, 0.26, 0.28], [0.02, 0.2, 0.18]];
  for (const [top, hh, hw] of tiers) {
    const y0 = H * (top + hh), y1 = H * top, hw2 = W * hw;
    const grad = g.createLinearGradient(0, y1, 0, y0);
    grad.addColorStop(0, '#2d4a2a'); grad.addColorStop(1, '#15301a');
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(W / 2, y1);
    for (let k = 1; k <= 6; k++) g.lineTo(W / 2 + hw2 * (k / 6) * (0.8 + rnd() * 0.3), y1 + (y0 - y1) * (k / 6) + rnd() * 3);
    g.lineTo(W / 2, y0 + 2);
    for (let k = 6; k >= 1; k--) g.lineTo(W / 2 - hw2 * (k / 6) * (0.8 + rnd() * 0.3), y1 + (y0 - y1) * (k / 6) + rnd() * 3);
    g.closePath(); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

export function createTreeMeshes(low, capNear, capFar) {
  const near = new THREE.InstancedMesh(nearTreeGeometry(low), new THREE.MeshLambertMaterial({ vertexColors: true }), capNear);
  const far = new THREE.InstancedMesh(farTreeGeometry(), new THREE.MeshLambertMaterial({ map: silhouetteTexture(), alphaTest: 0.45, side: THREE.DoubleSide }), capFar);
  for (const m of [near, far]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.count = 0; m.castShadow = false; m.receiveShadow = false;
  }
  near.name = 'forest-near'; far.name = 'forest-far';
  return { near, far };
}
