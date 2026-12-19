// Havelheide wind park Heidewind (Bauplan 19 E6 b): 12 turbines on the slope north-west of the Hirschkamm (sites.js TURBINES). 11 stand as
// static extras (tapered concrete tower with a collider + nacelle; the 11 rotors are ONE InstancedMesh, turned in the update). The 12th is
// the one that buckles in the map event: its lower tower, the upper part (tower top + nacelle) and its rotor are own meshes; the upper part
// hangs in a hinge group `windrad-fall` (userData.fall = { x, z, y0, H, hingeH, hingeY, col, upper, rotor, spin }, see events/hv-wind.js).
import * as THREE from 'three';
import { TURBINES } from './sites.js';

export const H = 64, R_TOP = 1.1, R_BASE = 2.1, BLADE = 34, HUB = H + 1.5, YAW = 0.55;
const WHITE = [1.55, 1.55, 1.6];
const mat = (c) => new THREE.MeshLambertMaterial({ color: c });

/** Merge non-indexed geometries (position + normal) into one. */
function merge(list) {
  const pos = [], nor = [];
  for (const g of list) {
    const p = g.attributes.position, q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(q.getX(i), q.getY(i), q.getZ(i)); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.computeBoundingSphere();
  return g;
}

/** Three tapered blades (flat boxes) around the hub in the local XY plane (hub at the origin, axis +z) plus the hub cone. */
function rotorGeometry() {
  const parts = [];
  for (let b = 0; b < 3; b++) {
    const g = new THREE.BoxGeometry(1.5, BLADE, 0.32);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * 0.3);   // narrow towards the tip
    g.translate(0, BLADE / 2 + 1.2, 0); g.rotateZ(b * Math.PI * 2 / 3); parts.push(g.index ? g.toNonIndexed() : g);
  }
  const hub = new THREE.CylinderGeometry(0.1, 1.2, 3, 8); hub.rotateX(Math.PI / 2); hub.translate(0, 0, 1.0); parts.push(hub.index ? hub.toNonIndexed() : hub);
  return merge(parts);
}

export function buildWind(ctx, k) {
  const rotorGeo = rotorGeometry(), rotorMat = mat(0xeeeeee), fallIdx = TURBINES.length - 1, rt = rotorGeo.attributes.position.count / 3;
  let tris = 0;
  const spin = [], inst = new THREE.InstancedMesh(rotorGeo, rotorMat, fallIdx);
  inst.name = 'windpark-rotors'; inst.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qz = new THREE.Quaternion(), ez = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1);
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), YAW), hubDir = new THREE.Vector3(Math.sin(YAW), 0, Math.cos(YAW));
  TURBINES.forEach(([x, z], i) => {
    if (i === fallIdx) return;
    const g = k.h(x, z);
    k.cyl('stone', x, g - 2, z, g + H, R_BASE, { r1: R_TOP, sides: 8, tint: WHITE, vrep: 8 });
    k.box('stone', x, g + H + 0.6, z, 1.2, 1.1, 3.2, YAW, { tint: [1.5, 1.5, 1.55], noCol: true });
    k.keep(x, z, 7);
    spin.push({ pos: new THREE.Vector3(x, g + HUB, z).addScaledVector(hubDir, 3.4), ph: i * 1.9, v: 0.7 + (i % 3) * 0.08 });
    tris += 40;
  });
  inst.count = spin.length;
  k.add(inst, (dt) => {
    for (let j = 0; j < spin.length; j++) {
      const s = spin[j];
      s.ph += dt * s.v;
      qz.setFromAxisAngle(ez, s.ph); q.copy(qy).multiply(qz);
      inst.setMatrixAt(j, m4.compose(s.pos, q, one));
    }
    inst.instanceMatrix.needsUpdate = true;
  });
  return tris + spin.length * rt + buildFalling(ctx, k, rotorGeo, rotorMat);
}

/** The buckling turbine: lower tower (to 45 % of the height, own collider), upper group with tower top, nacelle and the spinning rotor. */
function buildFalling(ctx, k, rotorGeo, rotorMat) {
  const [x, z] = TURBINES[TURBINES.length - 1], y0 = k.h(x, z), hingeH = H * 0.45, rAt = (h) => R_BASE + (R_TOP - R_BASE) * (h / H), white = mat(0xf2f2f0);
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(rAt(hingeH), R_BASE, hingeH + 2, 8), white);
  lower.position.set(x, y0 - 2 + (hingeH + 2) / 2, z);
  const upper = new THREE.Group(), hingeY = y0 + hingeH;
  upper.position.set(x, hingeY, z);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R_TOP, rAt(hingeH), H - hingeH, 8), white);
  top.position.y = (H - hingeH) / 2;
  const nac = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 6.4), white);
  nac.position.set(0, H - hingeH + 0.6, 0); nac.rotation.y = YAW;
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.set(Math.sin(YAW) * 3.4, HUB - hingeH, Math.cos(YAW) * 3.4); rotor.rotation.order = 'YXZ'; rotor.rotation.y = YAW;
  upper.add(top, nac, rotor);
  const root = new THREE.Group();
  root.name = 'windrad-fall'; root.add(lower, upper);
  for (const m of [lower, top, nac, rotor]) m.castShadow = ctx.quality.key !== 'low' && ctx.quality.shadows;
  const col = ctx.physics.addCylinder(x, z, y0 - 2, y0 + H, R_BASE + 0.05, { static: true, material: 'stone' });
  const fall = { x, z, y0, H, hingeH, hingeY, col, upper, rotor, spin: 0.7 };
  root.userData.fall = fall;
  k.add(root, (dt) => { if (fall.spin > 0) rotor.rotateZ(fall.spin * dt); });
  k.keep(x, z, 7);
  return 4 * 16 + 40 + rotorGeo.attributes.position.count / 3;
}
