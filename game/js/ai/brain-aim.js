// Bot brain helpers: flat distance to an enemy and aiming the body at it (head / chest / seated driver).
import { lookAtPoint } from './move.js';

export function distTo(bot, e) {
  return e ? Math.hypot(e.position.x - bot.position.x, e.position.z - bot.position.z) : 999;
}

// ------------------------------------------------------------------ aiming
export function aimAt(bot, e, dist) {
  const D = bot.diff;
  let frac = 0.46 + 0.14 * D.accuracy;
  if (bot.seePoint === 1) frac = 0.9;
  if (e.vehicle) frac = 0.82;                       // seated driver: aim at head / shoulders above the hull
  lookAtPoint(bot, e.position.x, e.position.y + e.height * frac, e.position.z);
  bot.aimRaised = 1;
}

