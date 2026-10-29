// Terrain for the rigid-body world. Instead of cannon Heightfield tiles (the convex-vs-heightfield
// narrowphase dominated the frame time), box corners are tested against ctx.physics.heightAt and turned into
// ordinary ContactEquations. Craters (deformTerrain) therefore apply instantly with no rebuild.
import * as CANNON from 'cannon-es';

const MAX_PER_SHAPE = 4;

export function installTerrainContacts(ctx, world, groundMat) {
  const physics = ctx.physics;
  const np = world.narrowphase;
  const orig = np.getContacts.bind(np);
  const ground = new CANNON.Body({ mass: 0, material: groundMat });
  const gShape = new CANNON.Plane();
  ground.addShape(gShape);
  const corner = new CANNON.Vec3(), wp = new CANNON.Vec3(), q = new CANNON.Quaternion();
  const hx = new Float64Array(8), hy = new Float64Array(8), hz = new Float64Array(8), hpen = new Float64Array(8);
  let cm = null;
  let lastCount = 0;

  np.getContacts = function (p1, p2, w, result, oldcontacts, frictionResult, frictionPool) {
    orig(p1, p2, w, result, oldcontacts, frictionResult, frictionPool);
    cm = w.getContactMaterial(groundMat, groundMat) || w.defaultContactMaterial;
    let made = 0;
    for (const b of w.bodies) {
      if (b.type !== CANNON.Body.DYNAMIC || b.sleepState === CANNON.Body.SLEEPING) continue;
      if (!(b.collisionFilterMask & 1)) continue; // TERRAIN group bit
      const shapes = b.shapes;
      for (let si = 0; si < shapes.length; si++) {
        const sh = shapes[si];
        if (sh.type !== CANNON.Shape.types.BOX) continue;
        const off = b.shapeOffsets[si];
        b.quaternion.vmult(off, wp);
        wp.vadd(b.position, wp);
        // quick reject by bounding sphere against the height at the shape centre (+ slope slack)
        const rad = sh.boundingSphereRadius;
        const hc = physics.heightAt(wp.x, wp.z);
        if (wp.y - rad > hc + rad * 0.9 + 0.3) continue;
        b.quaternion.mult(b.shapeOrientations[si], q);
        const he = sh.halfExtents;
        let nh = 0;
        for (let k = 0; k < 8; k++) {
          corner.set((k & 1 ? 1 : -1) * he.x, (k & 2 ? 1 : -1) * he.y, (k & 4 ? 1 : -1) * he.z);
          q.vmult(corner, corner);
          const x = wp.x + corner.x, y = wp.y + corner.y, z = wp.z + corner.z;
          const pen = physics.heightAt(x, z) - y;
          if (pen > 0) { hx[nh] = x; hy[nh] = y; hz[nh] = z; hpen[nh] = pen; nh++; }
        }
        if (!nh) continue;
        // keep the MAX_PER_SHAPE deepest corners (partial selection)
        let use = nh;
        if (nh > MAX_PER_SHAPE) {
          for (let i = 0; i < MAX_PER_SHAPE; i++) {
            let m = i;
            for (let j = i + 1; j < nh; j++) if (hpen[j] > hpen[m]) m = j;
            if (m !== i) {
              let tmp = hpen[i]; hpen[i] = hpen[m]; hpen[m] = tmp;
              tmp = hx[i]; hx[i] = hx[m]; hx[m] = tmp; tmp = hy[i]; hy[i] = hy[m]; hy[m] = tmp; tmp = hz[i]; hz[i] = hz[m]; hz[m] = tmp;
            }
          }
          use = MAX_PER_SHAPE;
        }
        np.currentContactMaterial = w.getContactMaterial(groundMat, b.material) || w.defaultContactMaterial;
        for (let i = 0; i < use; i++) {
          const c = np.createContactEquation(ground, b, gShape, sh);
          physics.normalAt(hx[i], hz[i], _n);
          c.ni.set(_n.x, _n.y, _n.z);
          c.ri.set(hx[i] + _n.x * hpen[i], hy[i] + _n.y * hpen[i], hz[i] + _n.z * hpen[i]);
          c.rj.set(hx[i] - b.position.x, hy[i] - b.position.y, hz[i] - b.position.z);
          result.push(c);
          np.createFrictionEquationsFromContact(c, frictionResult);
          made++;
        }
      }
    }
    lastCount = made;
  };
  void cm;
  return { get lastContacts() { return lastCount; } };
}

import * as THREE from 'three';
const _n = new THREE.Vector3();
