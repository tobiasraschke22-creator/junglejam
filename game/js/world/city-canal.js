// Canal ladders (Spree map): the quay walls are too steep to walk (and for the bots' nav grid), so anyone who ends up in the deep
// water climbs out by itself: the player with Space (or after 3 s), bots / others after 1.5 s. A hop (vy 13.5 = 5 m of rise) with a
// sideways push that is held for 0.8 s lands the actor on the quay (top at +0.12 m, bed at -4.1 m).
import { MAP } from '../config.js';
import { RIVER, riverX } from './layout.js';

export function createCanalLadders(ctx) {
  const wait = new Map(), push = new Map();
  return {
    update(dt) {
      const wl = MAP.waterLevel, jump = ctx.input?.state?.jump;
      for (const a of ctx.match.actors) {
        if (!a.alive || a.vehicle) continue;
        const p = push.get(a);
        if (p) { a.position.x += p.vx * dt; a.velocity.x = 0; p.t -= dt; if (p.t <= 0) push.delete(a); }   // moved directly: bots / keys would override a velocity
        const dx = a.position.x - riverX(a.position.z), wall = RIVER.halfWidth - Math.abs(dx);
        const onWall = wall > -0.5 && wall < 1.2 && a.position.y < -0.1;          // stuck on the quay slope below the railing
        const deep = (a.position.y < wl - 0.6 && wall > -1 && wall < 14) || onWall;
        if (!deep) { wait.delete(a); continue; }
        const t = (wait.get(a) || 0) + dt;
        wait.set(a, t);
        if (push.has(a) || !(a.isPlayer ? jump || t > 3 : t > 1.5)) continue;
        const s = dx >= 0 ? 1 : -1;
        a.velocity.y = 13.5; a.onGround = false;
        push.set(a, { vx: s * Math.min(14, Math.max(4, (wall + 1.4) / 0.7)), t: 0.8 });
        wait.set(a, 0);
      }
    },
  };
}
