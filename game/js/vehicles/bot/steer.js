// Bot driving: local heading planner + throttle / steering control for jeeps and tanks (Ausbaustufe 8, E1 + E4).
// No route network: every 0.3 s the driver tests a fan of headings around the bearing to the goal on the terrain /
// obstacle rules of terrain.js and takes the best free one. Sticking, tipping over and no progress end the trip.
import { SPEC, MAX_WATER, gatherObstacles, freeLength, waterDepth } from './terrain.js';

const FAN = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.3, -1.3, 1.8, -1.8, 2.4, -2.4];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const _obs = [];

export const ARRIVE = { jeep: 9, tank: 17 };       // stop this far from the goal point
export const CRUISE = { jeep: 15, tank: 7 };       // m/s on open ground
const WP_R = { jeep: 9, tank: 12 };                // a route point counts as reached within this distance

/** Fresh per-trip driver state. */
export function newDrive(v, gx, gz, now, route) {
  const p = v.body.position;
  if (route && route.length) {                                           // goal may have been snapped to driveable ground
    const e = route[route.length - 1];
    if (Math.hypot(e[0] - gx, e[1] - gz) > 6) { gx = e[0]; gz = e[1]; }
  }
  return {
    gx, gz, route: route || null, ri: 0, tx: gx, tz: gz, spec: v.isTank ? SPEC.tank : SPEC.jeep, kind: v.isTank ? 'tank' : 'jeep',
    heading: v.yaw, free: 99, planT: 0, stuckT: 0, stuckN: 0, recoverT: 0, recoverDir: 1, flipT: 0,
    best: Math.hypot(gx - p.x, gz - p.z), progT: now, parkT: 0, wetT: 0, state: 'drive', steerDir: 0,
  };
}

/** Pick the heading for the next stretch (also stores the free length ahead). */
function plan(ctx, v, d) {
  const p = v.body.position, spec = d.spec;
  const hg = Math.atan2(-(d.tx - p.x), -(d.tz - p.z));
  const dist = Math.hypot(d.tx - p.x, d.tz - p.z);
  const len = Math.min(spec.look, Math.max(6, dist));
  gatherObstacles(ctx, spec, v, p.x, p.z, spec.look + 8, _obs);
  let bestH = d.heading, bestS = -1e9, bestFree = 0;
  for (let i = 0; i < FAN.length; i++) {
    const h = hg + FAN[i];
    const free = freeLength(ctx, spec, _obs, p.x, p.z, h, len);
    // free road counts most, then staying near the goal bearing, then not flipping the previous decision
    const s = (free / len) * 3 - Math.abs(FAN[i]) * 0.8 - Math.abs(wrap(h - d.heading)) * 0.35 - (free < 4 ? 2 : 0);
    if (s > bestS) { bestS = s; bestH = h; bestFree = free; }
  }
  d.heading = bestH; d.free = bestFree;
  return dist;
}

/**
 * One control step for the driver's vehicle. Writes v.input. Returns 'drive' | 'arrived' | 'fail'.
 * `now` = ctx.time.
 */
export function driveStep(ctx, v, d, dt, now) {
  const p = v.body.position, inp = v.input;
  const dist = Math.hypot(d.gx - p.x, d.gz - p.z);                    // to the final goal
  const vf = v.fwdSpeed || 0;
  // next waypoint of the route (the last one is the goal itself)
  while (d.route && d.ri < d.route.length - 1 && Math.hypot(d.route[d.ri][0] - p.x, d.route[d.ri][1] - p.z) < WP_R[d.kind]) { d.ri++; d.best = 1e9; d.progT = now; }
  if (d.route && d.ri < d.route.length - 1) { d.tx = d.route[d.ri][0]; d.tz = d.route[d.ri][1]; } else { d.tx = d.gx; d.tz = d.gz; }
  const tdist = Math.hypot(d.tx - p.x, d.tz - p.z);

  // tipped over / on its roof for long: give up
  if (v._upV && v._upV.y < 0.35) d.flipT += dt; else d.flipT = Math.max(0, d.flipT - dt);
  if (d.flipT > 2.5) return 'fail';
  // no progress toward the next point for 14 s (dead end, water, cliff): give up
  if (tdist < d.best - 3) { d.best = tdist; d.progT = now; }
  if (now - d.progT > 14) return 'fail';

  if (dist < ARRIVE[d.kind] && d.state === 'drive') d.state = 'park';
  if (d.state === 'park') {
    d.parkT += dt;
    inp.steer = 0;
    inp.throttle = Math.abs(vf) > 1.0 ? clamp(-vf * 0.5, -1, 0.3) : 0;
    inp.hand = 1;
    if (Math.abs(v.speed) < 1.2 || d.parkT > 6) return 'arrived';
    return 'drive';
  }

  d.planT -= dt;
  if (d.planT <= 0) {
    d.planT = 0.3; plan(ctx, v, d);
    d.wetT = waterDepth(ctx, p.x, p.z) > MAX_WATER + 0.3 ? d.wetT + 0.3 : 0;            // rising flood / sunk into deep water: get out
    if (d.wetT > 2) return 'fail';
  }

  // stuck: pushing but not moving -> back off with the opposite steering
  const pushing = inp.throttle > 0.3 && d.recoverT <= 0;
  if (pushing && Math.abs(vf) < 0.7) d.stuckT += dt; else if (d.recoverT <= 0) d.stuckT = Math.max(0, d.stuckT - dt * 2);
  if (d.stuckT > 1.8 && d.recoverT <= 0) {
    d.stuckT = 0; d.stuckN++; d.recoverT = 1.7; d.recoverDir = d.steerDir >= 0 ? -1 : 1;
    if (d.stuckN > 4) return 'fail';
  }
  if (d.recoverT > 0) {
    d.recoverT -= dt;
    inp.throttle = -0.85; inp.steer = d.recoverDir; inp.hand = 0;
    if (d.recoverT <= 0) d.planT = 0;
    return 'drive';
  }

  const e = wrap(d.heading - v.yaw);                                // + = goal heading is to the left
  const ae = Math.abs(e);
  d.steerDir = -Math.sign(e);
  let vmax = CRUISE[d.kind] * (1 - Math.min(0.75, ae / 1.4));
  vmax = Math.min(vmax, Math.sqrt(2 * (d.kind === 'tank' ? 2.5 : 4.5) * Math.max(0, d.free - 2)) + 1.5);   // brake for what lies ahead
  vmax = Math.min(vmax, 3 + dist * 0.6);                                                                   // and for the goal
  if (d.route && d.ri < d.route.length - 1) vmax = Math.max(vmax, 3 + Math.min(CRUISE[d.kind], tdist) * 0.4);
  if (v.isTank) {
    inp.steer = clamp(-e * 2.6, -1, 1);
    inp.throttle = ae > 0.9 ? 0.05 : clamp((vmax - vf) * 0.4, -1, 0.9) * (1 - ae / 1.2);
  } else {
    inp.steer = clamp(-e * 1.7, -1, 1);
    inp.throttle = ae > 2.0 ? 0.35 : clamp((vmax - vf) * 0.5, -1, 0.9);
  }
  inp.hand = 0;
  return 'drive';
}

/** Release the controls (driver left / trip over). */
export function idle(v) { v.input.throttle = 0; v.input.steer = 0; v.input.hand = 0; }
