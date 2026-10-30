// Shared unit geometries for the instanced destructible pools.
import * as THREE from 'three';
import { MeshBuilder } from '../world/meshbuild.js';
import { frond } from '../world/plants.js';
import { BARREL_PROFILE, barrelArc, TANK_PROFILE, tankArc } from './textures.js';
import { mulberry32 } from '../core/noise.js';

/** Unit cube (1 m) – scale per instance. */
export function unitBox() { return new THREE.BoxGeometry(1, 1, 1); }

/** Unit cylinder: diameter 1, height 1, centred. */
export function unitCylinder(seg = 8, open = false) { return new THREE.CylinderGeometry(0.5, 0.5, 1, seg, 1, open); }

/** Tapered trunk piece: bottom diameter 1, top 0.9. */
export function unitTrunk(seg = 12) { return new THREE.CylinderGeometry(0.45, 0.5, 1, seg, 1, false); }

/** Barrel with ribs, diameter 1 / height 1 (scale to 0.6 x 0.9). */
export function barrelGeometry(seg = 14) {
  let prof = BARREL_PROFILE;
  if (seg <= 8) prof = BARREL_PROFILE.filter((_, i) => i % 2 === 0 || i === BARREL_PROFILE.length - 1);
  const pts = prof.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, seg);
  const arcAll = barrelArc();
  const arc = prof === BARREL_PROFILE ? arcAll : arcAll.filter((_, i) => i % 2 === 0 || i === arcAll.length - 1);
  const uv = g.attributes.uv;
  const n = pts.length;
  for (let i = 0; i < uv.count; i++) uv.setY(i, arc[i % n]);
  g.computeVertexNormals();
  return g;
}

/** Rounded, slightly bulging sandbag, 1 x 1 x 1 (scale to 0.62 x 0.27 x 0.38). */
export function sandbagGeometry(low = false) {
  const g = low ? new THREE.BoxGeometry(1, 1, 1, 1, 1, 1) : new THREE.BoxGeometry(1, 1, 1, 3, 2, 2);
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

/** Palm crown built with the world's own frond generator (same atlas cell, tint, sway weights). */
export function palmCrown(seed = 3) {
  const rnd = mulberry32(seed);
  const b = new MeshBuilder();
  const n = 10 + Math.floor(rnd() * 3), gr = 0.85 + rnd() * 0.25;
  for (let i = 0; i < n; i++) {
    frond(b, 'palm', 0, 0, 0, (i / n) * Math.PI * 2 + rnd() * 0.5, 3.3 + rnd() * 1.5, 2.4 + rnd() * 0.6,
      0.55 + rnd() * 0.6, 1.6 + rnd() * 0.7, 4, [gr * 0.95, gr, gr * 0.85], 0.35, 0.8);
  }
  return b.toGeometry(true);
}

/** Propane cylinder: diameter 1 / height 1 (scale to 0.32 x 1.3 x 0.32), domed ends and a valve collar. */
export function tankGeometry(seg = 14) {
  const pts = TANK_PROFILE.map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, seg);
  const arc = tankArc(), uv = g.attributes.uv, n = pts.length;
  for (let i = 0; i < uv.count; i++) uv.setY(i, arc[i % n]);
  g.computeVertexNormals();
  return g;
}
