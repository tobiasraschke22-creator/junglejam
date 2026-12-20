// Jet bot pilot: keep clear of other aircraft (Bauplan 19 E10). Every 0.2 s: closest point of approach with every other flying jet / helicopter
// in the next 4.5 s; on a collision course break to the right (rule of the air) for 1.6 s with full roll + pull (and a little push when low).
// The aircraft the pilot is deliberately fighting (h.air) is left to the dogfight logic.
import { FLIGHT } from './consts.js';

const HORIZON = 4.5, MISS = 85, BREAK_T = 1.6;

/** Returns true while a break turn is flown (inputs are written). */
export function trafficBreak(ctx, v, h, now) {
  if (now >= h.trafT) {
    h.trafT = now + 0.2;
    const p = v.body.position, a = v.body.velocity;
    for (const o of ctx.vehicles.list) {
      if (o === v || !(o.isJet || o.isHeli) || o.grounded || o.dead || o.wreck || o === h.air) continue;
      const q = o.body.position, b = o.body.velocity;
      const rx = q.x - p.x, ry = q.y - p.y, rz = q.z - p.z;
      if (rx * rx + ry * ry + rz * rz > 700 * 700) continue;
      const wx = b.x - a.x, wy = b.y - a.y, wz = b.z - a.z, ww = wx * wx + wy * wy + wz * wz;
      if (ww < 1) continue;
      const t = Math.max(0, Math.min(HORIZON, -(rx * wx + ry * wy + rz * wz) / ww));
      const mx = rx + wx * t, my = ry + wy * t, mz = rz + wz * t;
      if (mx * mx + my * my + mz * mz < MISS * MISS && t > 0.1) { h.brkUntil = now + BREAK_T; h.brkLow = p.y - ctx.physics.heightAt(p.x, p.z) < 60; break; }
    }
  }
  if (now >= h.brkUntil) return false;
  const i = v.input;
  i.roll = 1; i.pitch = h.brkLow ? 0.35 : 0.9; i.yaw = 0; i.thr = 1; i.ab = false; i.brake = false;
  return true;
}
