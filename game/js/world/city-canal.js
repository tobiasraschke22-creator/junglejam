// Canal ladders (Spree map): the quay walls are too steep to walk (and for the bots' nav grid), so anyone who ends up in the
// deep water climbs out by itself: the player with Space (or after 3 s), bots / others after 1.5 s. A short hop onto the quay.
import { MAP } from '../config.js';
import { RIVER, riverX } from './layout.js';

export function createCanalLadders(ctx) {
  const wait = new Map();
  return {
    update(dt) {
      const wl = MAP.waterLevel, jump = ctx.input?.state?.jump;
      for (const a of ctx.match.actors) {
        if (!a.alive || a.vehicle) continue;
        const dx = a.position.x - riverX(a.position.z), wall = RIVER.halfWidth - Math.abs(dx);
        const deep = a.position.y < wl - 0.6 && wall > -1 && wall < 14;
        if (!deep) { wait.delete(a); continue; }
        const t = (wait.get(a) || 0) + dt;
        wait.set(a, t);
        if (!(a.isPlayer ? jump || t > 3 : t > 1.5)) continue;
        const s = dx >= 0 ? 1 : -1;
        a.velocity.y = 9; a.velocity.x = s * Math.min(9, 3 + Math.max(0, wall) * 0.9);
        a.onGround = false; wait.set(a, 0);
      }
    },
  };
}
