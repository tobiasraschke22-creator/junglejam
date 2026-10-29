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
  const n = { x: 0, y: 1, z: 0 };
  const hits = [];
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
        hits.length = 0;
        for (let k = 0; k < 8; k++) {
          corner.set((k & 1 ? 1 : -1) * he.x, (k & 2 ? 1 : -1) * he.y, (k & 4 ? 1 : -1) * he.z);
          q.vmult(corner, corner);
          const x = wp.x + corner.x, y = wp.y + corner.y, z = wp.z + corner.z;
          const pen = physics.heightAt(x, z) - y;
          if (pen > 0) hits.push([pen, x, y, z, corner.x, corner.y, corner.z]);
        }
        if (!hits.length) continue;
        if (hits.length > MAX_PER_SHAPE) { hits.sort((a, c) => c[0] - a[0]); hits.length = MAX_PER_SHAPE; }
        np.currentContactMaterial = w.getContactMaterial(groundMat, b.material) || w.defaultContactMaterial;
        for (const h of hits) {
          const c = np.createContactEquation(ground, b, gShape, sh);
          physics.normalAt(h[1], h[3], _n);
          n.x = _n.x; n.y = _n.y; n.z = _n.z;
          c.ni.set(n.x, n.y, n.z);
          // surface point (above the corner) relative to the static ground body (at the origin)
          c.ri.set(h[1] + n.x * h[0], h[2] + n.y * h[0], h[3] + n.z * h[0]);
          // corner relative to the body centre
          c.rj.set(h[1] - b.position.x, h[2] - b.position.y, h[3] - b.position.z);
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
