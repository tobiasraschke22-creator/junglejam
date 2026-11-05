// Extra bot body motion (transform maths only): breathing that follows exertion and the kneel + chest-press revive pose.
import { clamp } from './body-anim.js';

/** Per frame: exertion (sprinting builds it up, decays slowly), breath phase / amplitude, revive pose weight. */
export function extraStep(b, dt, bot) {
  const target = Math.max(b.sprintW, clamp(b.spd / 6, 0, 0.4));
  b.exert += (target - b.exert) * Math.min(1, dt * (target > b.exert ? 0.6 : 0.12));
  b.breathPh += dt * (1.7 + 3.4 * b.exert);                          // faster
  b.breathAmp = 0.012 * (1 + 2.5 * b.exert);                         // deeper
  b.revW += (((bot.reviveT || 0) > 0 ? 1 : 0) - b.revW) * Math.min(1, dt * 6);
}
