// Mirrors ctx.physics colliders (intact props, world statics) as static cannon bodies, but only in
// 8 m regions where dynamic bodies are active, and drops them again when unused.
import * as CANNON from 'cannon-es';
import { GROUP, surfKey } from './groups.js';

const REGION = 8;

export function createMirror(ctx, world, mats) {
  const physics = ctx.physics;
  const mirrors = new Map(); // collider -> { body, snap, used }
  const tmp = [];

  function snapOf(c) {
    return c.kind === 'box' ? [c.cx, c.cy, c.cz, c.hx, c.hy, c.hz, c.yaw] : [c.cx, c.cz, c.y0, c.y1, c.r];
  }
  function differs(c, a) {
    if (c.kind === 'box') {
      return Math.abs(c.cx - a[0]) > 1e-4 || Math.abs(c.cy - a[1]) > 1e-4 || Math.abs(c.cz - a[2]) > 1e-4 ||
        Math.abs(c.hx - a[3]) > 1e-4 || Math.abs(c.hy - a[4]) > 1e-4 || Math.abs(c.hz - a[5]) > 1e-4;
    }
    return Math.abs(c.cx - a[0]) > 1e-4 || Math.abs(c.cz - a[1]) > 1e-4 || Math.abs(c.y0 - a[2]) > 1e-4 || Math.abs(c.y1 - a[3]) > 1e-4;
  }

  function make(c) {
    const body = new CANNON.Body({ mass: 0, material: mats[surfKey(c.data?.material)] || mats.stone });
    if (c.kind === 'box') {
      body.addShape(new CANNON.Box(new CANNON.Vec3(Math.max(0.05, c.hx), Math.max(0.05, c.hy), Math.max(0.05, c.hz))));
      body.position.set(c.cx, c.cy, c.cz);
      body.quaternion.setFromAxisAngle(CANNON.Vec3.UNIT_Y, c.yaw);
    } else {
      const h = Math.max(0.1, c.y1 - c.y0);
      body.addShape(new CANNON.Cylinder(c.r, c.r, h, 8));
      body.position.set(c.cx, (c.y0 + c.y1) / 2, c.cz);
    }
    body.collisionFilterGroup = GROUP.STATIC;
    body.collisionFilterMask = GROUP.BIG | GROUP.SMALL;
    world.addBody(body);
    return body;
  }

  function drop(c, m) {
    world.removeBody(m.body);
    mirrors.delete(c);
  }

  return {
    get count() { return mirrors.size; },
    /** Mirror everything around world position (x,z). */
    ensure(x, z, now) {
      const r = REGION * 0.75;
      physics.query(x - r, z - r, x + r, z + r, tmp);
      for (const c of tmp) {
        if (!c.active || c.data?.rbBody) continue;
        const m = mirrors.get(c);
        if (m) { m.used = now; continue; }
        mirrors.set(c, { body: make(c), snap: snapOf(c), used: now });
      }
    },
    /** Remove stale mirrors, refresh changed ones. Returns bounds of changed/removed colliders (for waking bodies). */
    validate(now, changedOut) {
      for (const [c, m] of mirrors) {
        if (!c.active || c.data?.rbBody) {
          changedOut.push([m.snap[0], m.snap[c.kind === 'box' ? 2 : 1], c.kind === 'box' ? Math.max(m.snap[3], m.snap[5]) + 0.8 : m.snap[4] + 0.8]);
          drop(c, m);
        } else if (now - m.used > 5) {
          drop(c, m);
        } else {
          if (differs(c, m.snap)) {
            const s = snapOf(c);
            changedOut.push([m.snap[0], m.snap[c.kind === 'box' ? 2 : 1], c.kind === 'box' ? Math.max(m.snap[3], m.snap[5]) + 0.8 : m.snap[4] + 0.8]);
            world.removeBody(m.body);
            m.body = make(c); m.snap = s; m.used = now;
          }
        }
      }
    },
  };
}
