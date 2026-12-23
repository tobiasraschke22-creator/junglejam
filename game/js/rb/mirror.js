// Mirrors ctx.physics colliders (intact props, world statics) as static cannon bodies, but only in
// 8 m regions where dynamic bodies are active, and drops them again when unused.
import * as CANNON from 'cannon-es';
import { GROUP, surfKey } from './groups.js';

const REGION = 8;

export function createMirror(ctx, world, mats, lim = {}) {
  const maxCount = lim.max || (() => 1e9), staleAfter = lim.stale || 5;
  const physics = ctx.physics;
  const mirrors = new Map(); // collider -> { body, snap, used }
  const tmp = [];
  let budget = 1e9, deadline = 1e12;
  const MS = lim.ms || 3;     // time box per refresh: mirror work never eats a whole frame

  function snapOf(c) {
    return c.kind === 'box' ? [c.cx, c.cy, c.cz, c.hx, c.hy, c.hz, c.yaw] : [c.cx, c.cz, c.y0, c.y1, c.r];
  }
  function differs(c, a) {
    const d = (x, y) => Math.abs(x - y) > 1e-4;
    if (c.kind === 'box') return d(c.cx, a[0]) || d(c.cy, a[1]) || d(c.cz, a[2]) || d(c.hx, a[3]) || d(c.hy, a[4]) || d(c.hz, a[5]) || d(c.yaw, a[6]);
    return d(c.cx, a[0]) || d(c.cz, a[1]) || d(c.y0, a[2]) || d(c.y1, a[3]) || d(c.r, a[4]);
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

  /** Drop the least recently used mirror (not needed right now). False if every mirror is in use. */
  function evictOne(now) {
    let oc = null, om = null;
    for (const m of mirrors.values()) if (!om || m.used < om.used) { oc = m.c; om = m; }
    if (!om || om.used >= now - 0.35) return false;
    drop(oc, om);
    return true;
  }

  return {
    get count() { return mirrors.size; },
    bodyOf(c) { return mirrors.get(c)?.body || null; },
    /** Mirror everything around world position (x,z). */
    /** New mirror bodies allowed until the next resetBudget() (spreads rebuild cost over frames). */
    resetBudget(n) { budget = n; deadline = performance.now() + MS; },
    ensure(x, z, now) {
      if (budget <= 0 || performance.now() > deadline) return false;
      const r = REGION * 0.75;
      physics.query(x - r, z - r, x + r, z + r, tmp);
      for (const c of tmp) {
        if (!c.active || c.data?.rbBody) continue;
        const m = mirrors.get(c);
        if (m) { m.used = now; continue; }
        if (budget <= 0 || performance.now() > deadline) return false;
        if (mirrors.size >= maxCount() && !evictOne(now)) return false;
        budget--;
        mirrors.set(c, { c, body: make(c), snap: snapOf(c), used: now });
      }
      return true;
    },
    /** Remove stale mirrors, refresh changed ones. Returns bounds of changed/removed colliders (for waking bodies). */
    validate(now, changedOut) {
      const vEnd = performance.now() + MS;
      let late = false;
      while (mirrors.size > maxCount() && evictOne(now)) { /* cap lowered by the frame-time guard */ }
      for (const m of mirrors.values()) {
        const c = m.c;
        if (!c.active || c.data?.rbBody) {
          changedOut.push([m.snap[0], m.snap[c.kind === 'box' ? 2 : 1], c.kind === 'box' ? Math.max(m.snap[3], m.snap[5]) + 0.8 : m.snap[4] + 0.8]);
          drop(c, m);
        } else if (now - m.used > staleAfter) {
          drop(c, m);
        } else {
          if (differs(c, m.snap)) {
            if (performance.now() > vEnd) { late = true; continue; }   // rebuild next refresh
            const s = snapOf(c);
            changedOut.push([m.snap[0], m.snap[c.kind === 'box' ? 2 : 1], c.kind === 'box' ? Math.max(m.snap[3], m.snap[5]) + 0.8 : m.snap[4] + 0.8]);
            world.removeBody(m.body);
            m.body = make(c); m.snap = s; m.used = now;
          }
        }
      }
      return late;   // true: some rebuilds were deferred (time box), call again soon
    },
  };
}
