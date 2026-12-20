// Tank physics: heavy cannon-es body held up by 10 ray springs (5 per track); each track is driven on its own
// (differential steering: pivot turns on the spot), lateral grip is friction-limited, an anti-roll torque keeps it upright.
import * as THREE from 'three';
import { WHEEL_R } from './tank-tracks.js';
import { groundGuard } from './tank-ground.js';

export const MASS = 40000;
export const MAX_SPEED = 9.7;           // 35 km/h
export const REV_SPEED = 4;
export const REST = 0.45;
export const HULL = { hx: 1.7, hy: 0.55, hz: 3.5, oy: 0.05 };
export const MOUNT_X = 1.5;
export const MOUNT_ZS = [-2.8, -1.4, 0, 1.4, 2.8];
const N = MOUNT_ZS.length * 2;
const G = 18;                           // rb world gravity
const SPRING = (MASS * G / N) / (REST * 0.5);
const DAMP = 32000;
const ENGINE = 480000, BRAKE = 600000;
const ACC = 3.2, DEC = 7;               // track speed slew (m/s^2): heavy start, firmer braking
const KP = (MASS / N) * 9, KP_IDLE = (MASS / N) * 10;
const TURN = 0.25;

const _o = new THREE.Vector3(), _dn = new THREE.Vector3(), _n = new THREE.Vector3();
const noVeh = (c) => !(c.data && (c.data.vehicle || c.data.rbBody));

/** Preallocated per-contact state (7 floats of interest are read by the visuals / dust). */
export function makeContacts() {
  const arr = [];
  for (const side of [-1, 1]) for (const z of MOUNT_ZS) arr.push({ side, z, grounded: false, s: REST * 0.5, vf: 0, vl: 0, pt: new THREE.Vector3() });
  return arr;
}

export function chassisStep(t, dt) {
  if (t.wreck || t.kin) return;                          // kin = far vehicle on the arcade model (phys-lod.js)
  const b = t.body, q = b.quaternion, ctx = t.ctx, phys = ctx.physics;
  const tmp = t._tmp;
  const f0 = q.vmult(t._cF, tmp.a); t._fw.set(f0.x, f0.y, f0.z);
  const u0 = q.vmult(t._cU, tmp.a); t._upw.set(u0.x, u0.y, u0.z);
  const fwd = t._fw, upv = t._upw;
  const inp = t.input, occupied = !!t.driver && !t.dead;
  const speed = Math.hypot(b.velocity.x, b.velocity.z);
  t.fwdSpeed = b.velocity.x * fwd.x + b.velocity.z * fwd.z; t.speed = speed;

  // track commands (-1..1): throttle +/- steer, normalised
  let thr = occupied ? inp.throttle : 0, st = occupied ? inp.steer : 0;
  let cl = thr + TURN * st, cr = thr - TURN * st;
  const m = Math.max(1, Math.abs(cl), Math.abs(cr)); cl /= m; cr /= m;
  const revScale = thr < -0.1 ? REV_SPEED : MAX_SPEED;          // full-speed scale for the back-running track in a pivot turn
  const tgL = cl >= 0 ? cl * MAX_SPEED : cl * revScale, tgR = cr >= 0 ? cr * MAX_SPEED : cr * revScale;
  for (let k = 0; k < 2; k++) {                                  // t.cmd = current target speed of each track (m/s)
    const want = k ? tgR : tgL, cur = t.cmd[k];
    const r = (Math.abs(want) < Math.abs(cur) || want * cur < 0 ? DEC : ACC) * dt;
    t.cmd[k] = cur + Math.max(-r, Math.min(r, want - cur));
  }
  const pivot = Math.min(1, Math.abs(cl - cr) / 0.5);
  const idle = Math.abs(cl) < 0.02 && Math.abs(cr) < 0.02;
  const mpt = MASS / N;
  let loadSum = 0;

  for (let i = 0; i < N; i++) {
    const w = t.w[i];
    const lx = w.side * MOUNT_X, ly = -0.1, lz = w.z;
    const rel = q.vmult(tmp.r.set(lx, ly, lz), tmp.w);
    const px = b.position.x + rel.x, py = b.position.y + rel.y, pz = b.position.z + rel.z;
    _o.set(px + upv.x * 0.2, py + upv.y * 0.2, pz + upv.z * 0.2);
    _dn.copy(upv).negate();
    const hit = phys.raycast(_o, _dn, REST + WHEEL_R + 0.2, { actors: false, filter: noVeh });
    if (!hit) { w.grounded = false; w.s = REST; continue; }
    const dm = hit.distance - 0.2, s = dm - WHEEL_R, comp = REST - s;
    w.s = Math.max(0, Math.min(REST, s));
    if (comp <= 0) { w.grounded = false; continue; }
    w.grounded = true;
    const n = _n.copy(hit.normal);
    if (n.y < 0.3) n.set(0, 1, 0);
    b.getVelocityAtWorldPoint(tmp.r.set(px, py, pz), tmp.q);
    const vn = tmp.q.x * n.x + tmp.q.y * n.y + tmp.q.z * n.z;
    const Fs = Math.max(0, SPRING * Math.min(comp, REST + 0.1) - DAMP * vn);
    tmp.f.set(n.x * Fs, n.y * Fs, n.z * Fs);
    b.applyForce(tmp.f, tmp.w.set(rel.x, rel.y, rel.z));
    // tangent axes on the ground plane
    const cx = px - upv.x * dm, cy = py - upv.y * dm, cz = pz - upv.z * dm;
    const relC = tmp.c.set(cx - b.position.x + upv.x * 0.6, cy - b.position.y + upv.y * 0.6, cz - b.position.z + upv.z * 0.6);
    const dd = fwd.x * n.x + fwd.y * n.y + fwd.z * n.z;
    let fx = fwd.x - n.x * dd, fy = fwd.y - n.y * dd, fz = fwd.z - n.z * dd;
    const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
    const rx = fy * n.z - fz * n.y, ry = fz * n.x - fx * n.z, rz = fx * n.y - fy * n.x;
    const vc = b.getVelocityAtWorldPoint(tmp.r.set(cx, cy, cz), tmp.q);
    const vF = vc.x * fx + vc.y * fy + vc.z * fz, vL = vc.x * rx + vc.y * ry + vc.z * rz;
    w.vf = vF; w.vl = vL; w.pt.set(cx, cy, cz);
    // longitudinal: speed controller per track
    const cmd = t.cmd[w.side < 0 ? 0 : 1];
    let Fx;
    if (idle) {
      Fx = Math.max(-BRAKE / N, Math.min(BRAKE / N, -vF * KP_IDLE));
      if (Math.abs(vF) < 0.5) Fx += mpt * G * fy;                    // parking brake on slopes
    } else {
      const cap = (ENGINE / N) * (1 + 0.8 * pivot);
      Fx = Math.max(-cap, Math.min(cap, KP * (cmd - vF)));
    }
    if (inp.hand > 0.1 && occupied) Fx += Math.max(-BRAKE / N, Math.min(BRAKE / N, -vF * KP_IDLE)) * inp.hand;
    loadSum += Math.abs(Fx);
    // lateral grip
    const maxF = (1.25 - 0.85 * pivot) * Fs;        // skid-steer: less side grip while turning
    let Fl = -vL * mpt / dt * 0.6;
    Fl = Math.max(-maxF, Math.min(maxF, Fl)); Fx = Math.max(-1.1 * Fs, Math.min(1.1 * Fs, Fx));      // separate long. / lateral limits (tracks)
    tmp.f.set(fx * Fx + rx * Fl, fy * Fx + ry * Fl, fz * Fx + rz * Fl);
    b.applyForce(tmp.f, tmp.w.set(relC.x, relC.y, relC.z));
  }
  t.load = Math.min(1, loadSum / ENGINE);
  // anti-roll: tilted beyond ~37 degrees -> torque back towards upright
  if (upv.y < 0.8) {
    const k = 6e6 * (0.8 - upv.y);
    b.torque.x += -upv.z * k; b.torque.z += upv.x * k;
  }
  groundGuard(t, dt);
}
