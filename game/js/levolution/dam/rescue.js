// Nobody drowns: whoever stays under DEEP flood water for more than `rescueAfter` seconds (player and bots, not
// in vehicles) climbs out by himself: a short glide to the nearest dry ground (water < 0.35 m, walkable, free).
import * as THREE from 'three';
import { PLAYER } from '../../config.js';

const CHECK = 0.25;

export function createRescue(ctx, flood) {
  const F = flood.api, cfg = flood.cfg;
  const ph = ctx.physics, under = new Map(), jobs = new Map();
  let acc = 0;
  const _n = new THREE.Vector3();

  /** Nearest dry, walkable, free ground around (x, z): rings of 16 directions out to 80 m. */
  function dryNear(x, z) {
    const lim = ph.limit - 2;
    for (let r = 3; r <= 80; r += 3) {
      const a0 = r * 0.7;
      for (let k = 0; k < 16; k++) {
        const a = a0 + (k / 16) * Math.PI * 2, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r;
        if (Math.abs(tx) > lim || Math.abs(tz) > lim || F.depthAt(tx, tz) > 0.35) continue;
        if (ph.normalAt(tx, tz, _n).y < PLAYER.maxSlope + 0.08) continue;
        const gy = ph.heightAt(tx, tz);
        if (ph.overlapSphere(tx, gy + 0.9, tz, 0.55).length) continue;
        return { x: tx, z: tz, y: gy };
      }
    }
    return null;
  }

  return {
    get busy() { return jobs.size; },
    update(dt) {
      for (const [a, j] of jobs) {                    // glide
        j.t += dt / j.dur;
        const k = Math.min(1, j.t), e = k * k * (3 - 2 * k), p = a.position;
        p.x = j.x0 + (j.x - j.x0) * e; p.z = j.z0 + (j.z - j.z0) * e;
        p.y = Math.max(ph.heightAt(p.x, p.z), j.y0 + (j.y - j.y0) * e) + Math.sin(k * Math.PI) * 0.6;
        a.velocity.set(0, 0, 0); a.onGround = k >= 1;
        if (k >= 1 || !a.alive) { p.y = ph.heightAt(p.x, p.z); jobs.delete(a); if (!a.isPlayer) a.replan = true; }
      }
      if (!flood.api.active) return;
      acc += dt;
      if (acc < CHECK) return;
      const step = acc; acc = 0;
      for (const a of ctx.match.actors) {
        if (!a.alive || a.vehicle || jobs.has(a)) { under.delete(a); continue; }
        if (F.blockAt(a.position.x, a.position.z, a.position.y) <= 0) { under.delete(a); continue; }
        const t = (under.get(a) || 0) + step;
        under.set(a, t);
        if (t < cfg.flood.rescueAfter) continue;
        const d = dryNear(a.position.x, a.position.z);
        if (!d) continue;                             // try again at the next check
        const dist = Math.hypot(d.x - a.position.x, d.z - a.position.z);
        jobs.set(a, { t: 0, dur: Math.max(1.2, dist / cfg.flood.rescueSpeed), x0: a.position.x, z0: a.position.z, y0: a.position.y, x: d.x, z: d.z, y: d.y });
        under.delete(a);
        ctx.events.emit('levolution', { type: 'dam', phase: 'rescue', actor: a });
      }
    },
    /** Test helper: seconds the actor has been under deep water. */
    underTime: (a) => under.get(a) || 0,
  };
}
