// Weapon pose + hand targets for BotBody: low-ready / aim blend, recoil, magazine-change reload, grenade throw.
import * as THREE from 'three';
import { WEAPON_GRIP } from './body-geo.js';
import { proneWeapon } from './body-prone.js';
import { clamp, lerp, sstep } from './body-anim.js';

const LOW = { x: 0.12, y: 0.2, z: -0.1, rx: -0.5 };
const HIGH = { x: 0.07, y: 0.37, z: -0.1, rx: 0.0 };
const POUCH = [-0.11, 0.14, -0.22];                                     // left chest magazine pouch (spine space)
const _g = new THREE.Vector3(), _h = new THREE.Vector3(), _w = new THREE.Vector3();
const _P = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(() => new THREE.Vector3());
// reload timeline: grip -> magwell -> pull mag -> pouch -> back to well -> seat + slap -> charging handle -> pull -> grip
const T = [0.0, 0.1, 0.22, 0.34, 0.56, 0.7, 0.8, 0.88, 1.0];

const toSpine = (v, wp) => v.applyQuaternion(wp.quaternion).add(wp.position);

/** Left-hand target during a reload (spine space), rl = 0..1 progress. */
function reloadHand(out, rl, grip, wp) {
  const [grp, well, pull, pouch, well2, seat, charge, charge2, grp2] = _P;
  const gm = grip.mag, gc = grip.charge;
  toSpine(grp.set(grip.left[0], grip.left[1], grip.left[2]), wp);
  toSpine(well.set(gm[0], gm[1], gm[2]), wp);
  toSpine(pull.set(gm[0] - 0.02, gm[1] - 0.2, gm[2] + 0.05), wp);
  pouch.set(POUCH[0], POUCH[1], POUCH[2]);
  well2.copy(well);
  seat.copy(well).y += Math.sin(clamp((rl - 0.6) / 0.12, 0, 1) * Math.PI) * 0.035;      // slap the magazine home
  toSpine(charge.set(gc[0], gc[1], gc[2]), wp);
  toSpine(charge2.set(gc[0], gc[1], gc[2] + 0.1), wp);                                   // rack the charging handle
  grp2.copy(grp);
  const pts = _P;
  for (let i = 0; i < 8; i++) {
    if (rl <= T[i + 1] || i === 7) return out.lerpVectors(pts[i], pts[i + 1], sstep((rl - T[i]) / (T[i + 1] - T[i])));
  }
  return out;
}

/** Positions the weapon pivot and both hands (IK). Throw / reload override the hand targets. */
export function poseArms(b, dt, bot) {
  const fs = b.flinchS;
  // aim blend: raises faster while shooting
  b.fireHold = Math.max(0, b.fireHold - dt);
  const aimT = Math.max(bot.aimRaised, b.fireHold > 0 ? 1 : 0);
  b.aim += (aimT - b.aim) * Math.min(1, dt * (b.fireHold > 0 ? 16 : 7));
  const a = b.aim, wp = b.weaponPivot;
  const rl = bot.reloadFrac, rw = rl > 0 ? Math.sin(Math.min(1, rl) * Math.PI) : 0;       // reload pose weight
  const rw2 = Math.min(1, rw * 3.5);
  const mv = clamp(b.spd / 2, 0, 1) * (1 - a * 0.7);
  const sway = Math.sin(b.phase * 2) * 0.012 * mv;
  const carry=b.sprintW*(1-a)*(1-rw2), seat=sstep((rl-.54)/.08)*(1-sstep((rl-.62)/.12));
  const brace=.014*a*b.crouch;
  // keep the barrel along the body's facing despite the aim-stance twist of hips + spine
  const twist = b.spine.rotation.y + b.hips.rotation.y;
  const rx = lerp(LOW.rx, HIGH.rx, a) + bot.pitch * 0.4 + b.recoil * 0.09 + rw2 * 0.4 + fs * 0.3 - b.sprintW * 0.1 * (1 - a);
  wp.position.set(lerp(LOW.x, HIGH.x, a) - twist * 0.1 + .044*carry, lerp(LOW.y, HIGH.y, a) - rw2 * 0.09 - fs * 0.07 + sway - .047*carry + .023*seat + brace, lerp(LOW.z, HIGH.z, a) + b.recoil * 0.05 + rw2 * 0.03);
  wp.rotation.set(rx, -twist, -rw2 * 0.5 + sway * 2 - .23*carry + .06*seat);
  if (b.proneW > 0.001) proneWeapon(b, wp, bot.pitch);
  wp.updateMatrix();

  const grip = WEAPON_GRIP[b.weaponId];
  _g.set(grip.right[0], grip.right[1], grip.right[2]).applyQuaternion(wp.quaternion).add(wp.position);
  if (b.throwT >= 0) {
    b.throwT += dt;
    const p = b.throwT / 0.65;
    if (p >= 1) b.throwT = -1;
    else if (p < 0.5) { const q = p / 0.5; _g.lerp(_h.set(0.3, 0.98, 0.14), q * q * (3 - 2 * q)); }
    else { const q = (p - 0.5) / 0.5; _g.copy(_h.set(0.3, 0.98, 0.14)).lerp(_w.set(0.2, 0.5, -0.7), Math.min(1, q * 2)); }
  }
  if (b.revW > 0.01) _g.lerp(_h.set(0.07, 0.02 + Math.sin(b.t * 6.5) * 0.025, -0.42), b.revW);   // medic: hands press the chest
  b._solveArm(1, 1, _g);
  if (rl > 0) reloadHand(_g, Math.min(1, rl), grip, wp);
  else _g.set(grip.left[0], grip.left[1], grip.left[2]).applyQuaternion(wp.quaternion).add(wp.position);
  if (b.revW > 0.01) _g.lerp(_h.set(-0.04, 0.02 + Math.sin(b.t * 6.5) * 0.025, -0.42), b.revW);
  b._solveArm(0, -1, _g);
}
