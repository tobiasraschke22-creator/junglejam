// Jet autopilot helpers for bot pilots (Bauplan 19 E10): fly toward a world direction (writes v.input only), hold a speed, and look ahead for
// terrain and tall things so that a bot never flies into the ground, a tree line, a church tower or a wind turbine.
//   steerDir(v, dd, bankMax, pullMax)  roll + pull toward the unit vector dd, returns the angle between nose and dd
//   speedTo(v, vt, ab)                 throttle / airbrake toward a speed
//   senseFloor(ctx, v, h, now, clr)    every 0.2 s: h.need = climb slope that clears everything ahead (terrain + clr, colliders + 25 m, tall ones + 55 m)
//   guide(v, h, hx, hz, slope, now, o) heading + slope with the floor and side-step applied, then steerDir
import * as THREE from 'three';
import { FLIGHT } from './consts.js';

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _d = new THREE.Vector3(), _q = [];
const LINES = [0, 0.3, -0.3];                     // look-ahead headings (rad) left / right of the nose; index 0 = straight ahead
const TALL = 38, SLACK = 25, SLACK_TALL = 55;     // a collider this far above the ground is a tower / turbine: fly clear of its blades

/** Roll toward the direction and pull the stick when it is above the roof. bankMax in rad, pullMax 0..1. Returns the nose error (rad). */
export function steerDir(v, dd, bankMax = FLIGHT.maxBank, pullMax = 1) {
  const i = v.input;
  const eps = Math.acos(clamp(dd.dot(v._fwdV), -1, 1));
  const phi = Math.atan2(dd.dot(v._rightV), dd.dot(v._upV));              // roll angle that puts the wanted direction straight above the roof
  const under = Math.abs(phi) > 2.5, steep = v._fwdV.y < -0.4;             // wanted direction under the belly / nose already well down
  let bt = under ? (steep ? (v.bank >= 0 ? 1 : -1) * bankMax : 0) : Math.sign(phi) * Math.min(bankMax, Math.abs(phi));
  bt *= clamp(eps / 0.12, 0, 1);
  i.roll = clamp(bt / FLIGHT.maxBank, -1, 1);
  const res = Math.abs(wrap(phi - v.bank));                                // what is left of that roll
  const pull = res < 0.5 ? 1 : res < 1.5 ? 1.5 - res : 0, push = clamp((res - 2.2) / 0.6, 0, 1);
  let st = clamp(eps * 2.6, 0, 1) * (pull - push);
  if (steep && st < 0) st = 0;                                             // never push through the vertical (a split-S eats 200+ m)
  const ex = v._fwdV.y - dd.y - 0.08;                                      // nose already above the wanted climb: do not zoom while turning
  if (ex > 0) st = Math.min(st, 0.3 - ex * 8);
  if (!v.grounded && v.speed < 56) st = Math.min(st, 0.12 + Math.max(0, v.speed - 40) * 0.03);   // near the stall: no hard pull
  i.pitch = clamp(st, -1, pullMax);
  i.yaw = 0;
  return eps;
}

/** Throttle / airbrake toward speed vt (m/s). ab = afterburner allowed while too slow. */
export function speedTo(v, vt, ab = false) {
  const i = v.input, s = v.speed;
  i.thr = clamp(Math.min(1, (vt / FLIGHT.vTop) ** 2) + (vt - s) * 0.05, 0.12, 1);
  i.ab = ab && s < vt - 6;
  i.brake = s > vt + 14;
}

/** Highest height the path needs at (x, z): terrain + clr, or the top of whatever stands within the segment (x0, z0)-(x, z). */
function floorAt(P, x0, z0, x, z, clr) {
  const g = P.heightAt(x, z);
  let ft = g + clr, fc = -1e9;
  const list = P.query(Math.min(x0, x) - 12, Math.min(z0, z) - 12, Math.max(x0, x) + 12, Math.max(z0, z) + 12, _q);
  for (let k = 0; k < list.length; k++) {
    const c = list[k];
    if (!c.active || (c.data && (c.data.vehicle || c.data.rbBody))) continue;
    const top = c.kind === 'cyl' ? c.y1 : c.cy + c.hy;
    const gc = P.heightAt(c.cx, c.cz);
    if (top < gc + 3) continue;
    const f = top + (top - gc > TALL ? SLACK_TALL : SLACK);
    if (f > fc) fc = f;
  }
  return [ft, fc];
}

/** Rotate the horizontal vector (hx, hz) by a rad. */
export const rot = (hx, hz, a) => [hx * Math.cos(a) - hz * Math.sin(a), hx * Math.sin(a) + hz * Math.cos(a)];

/** Look ahead (about every 0.2 s) and keep the result in h.need (slope), h.needSide[1..2], h.avoidUntil / h.avoidSign. */
export function senseFloor(ctx, v, h, now, clr) {
  if (now < h.senseT) return;
  h.senseT = now + 0.2;
  const P = ctx.physics, p = v.body.position, vel = v.body.velocity;
  const sp = Math.hypot(vel.x, vel.z), reach = clamp(sp * 5.5, 260, 700);
  const hx = -Math.sin(v.yaw), hz = -Math.cos(v.yaw);
  const need = h.needs || (h.needs = [-1, -1, -1]);
  for (let k = 0; k < 3; k++) {
    const [dx, dz] = rot(hx, hz, LINES[k]);
    let worst = -1e9, px = p.x, pz = p.z, pd = 0;
    for (let d = 35; d <= reach; d += d < 210 ? 35 : 70) {
      const x = p.x + dx * d, z = p.z + dz * d;
      if (k === 0 || d < 210) {
        const [ft, fc] = floorAt(P, px, pz, x, z, clr);
        worst = Math.max(worst, (ft - p.y) / d, (fc - p.y) / Math.max(pd, 25));
      } else worst = Math.max(worst, (P.heightAt(x, z) + clr - p.y) / d);
      px = x; pz = z; pd = d;
    }
    need[k] = worst;
  }
  h.need = need[0];
  if (need[0] > 0.45 && now > h.avoidUntil) { h.avoidUntil = now + 2.5; h.avoidSign = need[1] < need[2] ? 1 : -1; }
}

/** Fly along horizontal heading (hx, hz) at climb slope `slope` (rise per metre), never below what senseFloor demands. */
export function guide(v, h, hx, hz, slope, now, bankMax = FLIGHT.maxBank, pullMax = 1) {
  if (now < h.avoidUntil) [hx, hz] = rot(hx, hz, h.avoidSign * 0.8);
  let sl = Math.max(slope, h.need + 0.07);
  if (v.speed < 70) sl = Math.min(sl, 0.12 + Math.max(0, v.speed - 52) * 0.02);      // slow: no steep climb
  sl = clamp(sl, -0.5, 0.8);
  const n = Math.hypot(hx, hz) || 1;
  _d.set(hx / n, sl, hz / n).normalize();
  return steerDir(v, _d, bankMax, pullMax);
}
