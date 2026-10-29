// Shared unit geometries for the instanced destructible pools.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BARREL_PROFILE, barrelArc } from './textures.js';
import { mulberry32 } from '../core/noise.js';

/** Unit cube (1 m) – scale per instance. */
export function unitBox() { return new THREE.BoxGeometry(1, 1, 1); }

/** Unit cylinder: diameter 1, height 1, centred. */
export function unitCylinder(seg = 8) { return new THREE.CylinderGeometry(0.5, 0.5, 1, seg, 1, false); }

/** Tapered trunk piece: bottom diameter 1, top 0.9. */
export function unitTrunk() { return new THREE.CylinderGeometry(0.45, 0.5, 1, 12, 1, false); }

/** Barrel with ribs, diameter 1 / height 1 (scale to 0.6 x 0.9). */
export function barrelGeometry() {
  const pts = BARREL_PROFILE.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 20);
  const arc = barrelArc();
  const uv = g.attributes.uv;
  const n = pts.length;
  for (let i = 0; i < uv.count; i++) uv.setY(i, arc[i % n]);
  g.computeVertexNormals();
  return g;
}

/** Rounded, slightly bulging sandbag, 1 x 1 x 1 (scale to 0.62 x 0.27 x 0.38). */
export function sandbagGeometry() {
  const g = new THREE.BoxGeometry(1, 1, 1, 4, 3, 3);
  const pos = g.attributes.position, nor = g.attributes.normal;
  const p = new THREE.Vector3(), n = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    // pillow: fatter in the middle, rounded corners
    const bulge = 1 + 0.2 * (1 - (2 * p.x) ** 2);
    s.copy(p).normalize().multiplyScalar(0.5 * 1.0);
    p.lerp(s, 0.5);
    p.y *= bulge; p.z *= bulge;
    p.x *= 1.04;
    pos.setXYZ(i, p.x, p.y, p.z);
    n.lerp(s.normalize(), 0.55).normalize();
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}

/**
 * Palm crown: `count` drooping fronds around the origin (y up). Crown base sits at the origin.
 * Each frond is a curved strip with the leaf texture (u across, v along).
 */
export function palmCrown(seed = 3, count = 11, length = 3.4, width = 1.5) {
  const rnd = mulberry32(seed);
  const parts = [];
  const SEG = 7;
  for (let f = 0; f < count; f++) {
    const L = length * (0.8 + rnd() * 0.4);
    const W = width * (0.85 + rnd() * 0.3);
    const lift = 0.25 + rnd() * 0.35;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      const x = L * t;
      const y = L * (lift * t - 0.62 * t * t);
      const hw = W * 0.5 * Math.sin(Math.min(1, t * 1.2 + 0.12) * Math.PI * 0.55 + 0.2) * (1 - 0.35 * t);
      for (const side of [-1, 1]) {
        pos.push(x, y + Math.abs(side * hw) * 0.28, side * hw);
        uv.push(side < 0 ? 0 : 1, t);
      }
      if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Matrix4().makeRotationY((f / count) * Math.PI * 2 + rnd() * 0.4)
      .multiply(new THREE.Matrix4().makeRotationZ((rnd() - 0.5) * 0.35))
      .multiply(new THREE.Matrix4().makeRotationX((rnd() - 0.5) * 0.3));
    g.applyMatrix4(m);
    parts.push(g);
  }
  // a few short upright fronds in the middle
  for (let f = 0; f < 4; f++) {
    const g = parts[f].clone();
    g.scale(0.55, 0.9, 0.55);
    g.rotateY(rnd() * 6);
    g.rotateZ(0.5);
    parts.push(g);
  }
  return mergeGeometries(parts, false);
}
