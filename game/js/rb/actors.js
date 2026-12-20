// Actors vs dynamic debris: big pieces block / get pushed by actor capsules, small pieces are kicked.
import * as CANNON from 'cannon-es';

const _c = new CANNON.Vec3(), _l = new CANNON.Vec3(), _p = new CANNON.Vec3(), _q = new CANNON.Quaternion(), _qi = new CANNON.Quaternion();
const MAX_PUSH = 0.18;

export function createActorContacts(ctx, getList) {
  const sph = [0, 0, 0];

  return function update(dt) {
    const actors = ctx.match?.actors;
    if (!actors || !actors.length) return;
    const list = getList();
    if (!list.length) return;
    for (const a of actors) {
      if (!a.alive || a.vehicle) continue;                 // seated crews (transporter benches sit inside the hull box) are no pushers
      const r = a.radius, ax = a.position.x, az = a.position.z, ay = a.position.y;
      sph[0] = ay + r; sph[1] = ay + a.height * 0.5; sph[2] = ay + a.height - r;
      let pushX = 0, pushZ = 0;
      const sp = a.velocity ? Math.hypot(a.velocity.x, a.velocity.z) : 0;
      for (const e of list) {
        const b = e.body, bp = b.position;
        const reach = b.boundingRadius + r + 0.3;
        if (Math.abs(bp.x - ax) > reach || Math.abs(bp.z - az) > reach || bp.y - b.boundingRadius > ay + a.height + 0.3 || bp.y + b.boundingRadius < ay - 0.3) continue;
        const heavy = b.mass > 15;
        const sleeping = b.sleepState === CANNON.Body.SLEEPING;
        for (let si = 0; si < b.shapes.length; si++) {
          const sh = b.shapes[si];
          if (sh.type !== CANNON.Shape.types.BOX) continue;
          b.quaternion.vmult(b.shapeOffsets[si], _c); _c.vadd(bp, _c);
          b.quaternion.mult(b.shapeOrientations[si], _q);
          _q.conjugate(_qi);
          const he = sh.halfExtents;
          let hit = false;
          for (let k = 0; k < 3; k++) {
            _p.set(ax - _c.x, sph[k] - _c.y, az - _c.z);
            _qi.vmult(_p, _l);
            // closest point on the box, sphere radius r
            const cx = Math.max(-he.x, Math.min(he.x, _l.x)), cy = Math.max(-he.y, Math.min(he.y, _l.y)), cz = Math.max(-he.z, Math.min(he.z, _l.z));
            let dx = _l.x - cx, dy = _l.y - cy, dz = _l.z - cz;
            let d = Math.hypot(dx, dy, dz);
            if (d >= r) continue;
            let pen;
            if (d < 1e-5) { // centre inside: push along the smallest axis
              const px = he.x - Math.abs(_l.x), py = he.y - Math.abs(_l.y), pz = he.z - Math.abs(_l.z);
              if (px <= py && px <= pz) { dx = Math.sign(_l.x) || 1; dy = dz = 0; pen = px + r; }
              else if (pz <= py) { dz = Math.sign(_l.z) || 1; dx = dy = 0; pen = pz + r; }
              else { dy = Math.sign(_l.y) || 1; dx = dz = 0; pen = py + r; }
              d = 1;
            } else pen = r - d;
            // normal back to world, horizontal part only
            _p.set(dx / d, dy / d, dz / d);
            _q.vmult(_p, _p);
            if (Math.abs(_p.y) > 0.8) continue;       // top/bottom contact: no sideways shove
            const hl = Math.hypot(_p.x, _p.z) || 1;
            const nx = _p.x / hl, nz = _p.z / hl;
            if (heavy) {
              pushX += nx * pen; pushZ += nz * pen;
              hit = true;
              // reaction: the piece gets a small shove opposite to the normal
              const into = a.velocity ? -(a.velocity.x * nx + a.velocity.z * nz) : 0;
              if (into > 0.5 && (!sleeping || b.mass < 80)) {
                b.wakeUp();
                const k2 = 60 / (60 + b.mass) * 0.35;
                b.velocity.x -= nx * into * k2; b.velocity.z -= nz * into * k2;
              }
            } else if (sp > 1.2) {
              b.wakeUp();
              b.velocity.x += a.velocity.x * 0.7 + (Math.random() - 0.5) * 0.6;
              b.velocity.z += a.velocity.z * 0.7 + (Math.random() - 0.5) * 0.6;
              b.velocity.y += 1.2 + Math.random();
              b.angularVelocity.x += (Math.random() - 0.5) * 6; b.angularVelocity.z += (Math.random() - 0.5) * 6;
              hit = true;
            }
            if (hit && !heavy) break;
          }
          if (hit && !heavy) break;
        }
      }
      if (pushX || pushZ) {
        const l = Math.hypot(pushX, pushZ);
        const k = l > MAX_PUSH ? MAX_PUSH / l : 1;
        a.position.x += pushX * k; a.position.z += pushZ * k;
        if (a.velocity) {
          // remove the velocity component pushing into the debris
          const nx = pushX / l, nz = pushZ / l, v = a.velocity.x * nx + a.velocity.z * nz;
          if (v < 0) { a.velocity.x -= v * nx; a.velocity.z -= v * nz; }
        }
      }
    }
    void dt;
  };
}
