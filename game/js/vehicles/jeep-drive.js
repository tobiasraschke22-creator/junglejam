// Jeep driving physics (mixed into Jeep, jeep.js): suspension + tyre forces before every rb step, collisions,
// hull hits and ramming through destructible props.
import * as THREE from 'three';
import { WHEEL_R } from './jeep-model.js';
import { REST, MASS, SPRING, DAMP, REV_SPEED, ENGINE, BRAKE, noVehicle } from './jeep-consts.js';

const _o = new THREE.Vector3(), _up = new THREE.Vector3();
const _P = new THREE.Vector3();
const _dirT = new THREE.Vector3(), _wp = new THREE.Vector3();
const _ql1 = [], _ql2 = [];

export class JeepDrive {
  // ------------------------------------------------------------------ physics
  preStep(dt) {
    if (this.wreck || this.kin) return;                  // kin = far vehicle on the arcade model (phys-lod.js)
    const b = this.body, q = b.quaternion, C = this.C;
    const ctx = this.ctx, phys = ctx.physics;
    const f0 = q.vmult(this._cF, this._tmpV);
    const fwd = this._fw.set(f0.x, f0.y, f0.z);
    const u0 = q.vmult(this._cU, this._tmpV);
    const upv = this._upw.set(u0.x, u0.y, u0.z);
    const inp = this.input;
    const occupied = !!this.driver;
    const hand = occupied ? inp.hand : 1;
    const speed = Math.hypot(b.velocity.x, b.velocity.z);
    const vf = b.velocity.x * fwd.x + b.velocity.z * fwd.z;
    this.fwdSpeed = vf; this.speed = speed;
    const steerTarget = inp.steer * 0.55 / (1 + speed * 0.12);
    this.steer += (steerTarget - this.steer) * Math.min(1, dt * 7);
    let thr = this.dead ? 0 : inp.throttle * (1 - 0.6 * (occupied ? inp.hand : 0));
    let brake = 0;
    if (!occupied) brake = 0.5;
    else if (thr < -0.05 && vf > 1.2) { brake = -thr; thr = 0; }
    else if (thr > 0.05 && vf < -1.2) { brake = thr; thr = 0; }
    let loadSum = 0;

    for (let i = 0; i < 4; i++) {
      const m = this.mounts[i], w = this.w[i], front = i < 2;
      // mount point in world
      const lp = this._tmpR.set(m[0], m[1], m[2]);
      const rel = q.vmult(lp, this._tmpW);
      const px = b.position.x + rel.x, py = b.position.y + rel.y, pz = b.position.z + rel.z;
      _o.set(px + upv.x * 0.2, py + upv.y * 0.2, pz + upv.z * 0.2);
      _up.copy(upv).negate();
      const L = REST + WHEEL_R + 0.2;
      const hit = phys.raycast(_o, _up, L, { actors: false, filter: noVehicle });
      if (!hit) { w.grounded = false; w.s = REST; continue; }
      const dm = hit.distance - 0.2;                       // mount -> ground
      const s = dm - WHEEL_R;                              // suspension length
      const comp = REST - s;
      w.s = Math.max(0, Math.min(REST, s));
      if (comp <= 0) { w.grounded = false; continue; }
      w.grounded = true;
      const n = w.nrm.copy(hit.normal);
      if (n.y < 0.3) n.set(0, 1, 0);
      b.getVelocityAtWorldPoint(this._tmpR.set(px, py, pz), this._tmpQ);
      const v = this._tmpQ;
      const vn = v.x * n.x + v.y * n.y + v.z * n.z;
      const Fs = Math.max(0, SPRING * Math.min(comp, REST + 0.1) - DAMP * vn);
      this._tmpF.set(n.x * Fs, n.y * Fs, n.z * Fs);
      b.applyForce(this._tmpF, this._tmpW.set(rel.x, rel.y, rel.z));
      // contact point and tyre axes on the ground plane
      const cx = px - upv.x * dm, cy = py - upv.y * dm, cz = pz - upv.z * dm;
      const relC = _P.set(cx - b.position.x + upv.x * 0.35, cy - b.position.y + upv.y * 0.35, cz - b.position.z + upv.z * 0.35);
      let fx = fwd.x - n.x * (fwd.x * n.x + fwd.y * n.y + fwd.z * n.z), fy = fwd.y - n.y * (fwd.x * n.x + fwd.y * n.y + fwd.z * n.z), fz = fwd.z - n.z * (fwd.x * n.x + fwd.y * n.y + fwd.z * n.z);
      let fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
      let rx = fy * n.z - fz * n.y, ry = fz * n.x - fx * n.z, rz = fx * n.y - fy * n.x;       // f x n
      if (front) {                                         // rotate by steer angle
        const cs = Math.cos(this.steer), sn = Math.sin(this.steer);
        const nfx = fx * cs + rx * sn, nfy = fy * cs + ry * sn, nfz = fz * cs + rz * sn;
        rx = rx * cs - fx * sn; ry = ry * cs - fy * sn; rz = rz * cs - fz * sn;
        fx = nfx; fy = nfy; fz = nfz;
      }
      const vc = b.getVelocityAtWorldPoint(this._tmpR.set(cx, cy, cz), this._tmpQ);
      const vF = vc.x * fx + vc.y * fy + vc.z * fz, vL = vc.x * rx + vc.y * ry + vc.z * rz;
      w.vf = vF; w.vl = vL; w.pt.set(cx, cy, cz);
      // longitudinal: engine / brake / rolling drag
      let Fx = 0;
      if (thr > 0.05) Fx = (ENGINE / 4) * thr * Math.max(0, 1 - vF / this.maxSpeed);
      else if (thr < -0.05) Fx = -(ENGINE / 4) * (-thr) * Math.max(0, 1 + vF / REV_SPEED);
      if (brake > 0) Fx -= Math.sign(vF) * Math.min(Math.abs(vF) * 700, (BRAKE / 4) * brake);
      if (hand > 0.1) Fx -= Math.sign(vF) * Math.min(Math.abs(vF) * 700, (front ? BRAKE * 0.12 : BRAKE * 0.38) * hand);
      if (Math.abs(thr) < 0.05 && !brake) Fx -= vF * 60;
      loadSum += Math.abs(Fx);
      // lateral grip (friction-limited)
      const mu = (!front && hand > 0.1) ? 0.55 : front ? 1.35 : 1.25;
      const maxL = mu * Fs;
      let Fl = -vL * (MASS / 4) / dt * 0.55;
      const maxX = mu * Fs;
      if (Math.hypot(Fx, Fl) > maxX && maxX > 0) { const k = maxX / Math.hypot(Fx, Fl); Fx *= k; Fl *= k; }
      Fl = Math.max(-maxL, Math.min(maxL, Fl));
      this._tmpF.set(fx * Fx + rx * Fl, fy * Fx + ry * Fl, fz * Fx + rz * Fl);
      b.applyForce(this._tmpF, this._tmpW.set(relC.x, relC.y, relC.z));
    }
    this.load = Math.min(1, loadSum / ENGINE);
  }

  onCollide(e) {
    const ctx = this.ctx;
    if (this.dead && !this.wreck) return;
    const sp = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (sp < 3.5) return;
    const other = e.body;
    if (this.crashCd <= 0 && sp > 4.5) {
      this.crashCd = 0.35;
      ctx.audio && ctx.audio.play('vehicle_crash', this.body.position, { volume: Math.min(1.4, sp / 10) });
    }
    if (this.wreck) return;
    // props: destructible colliders next to the contact take impact damage
    const pt = e.contact.bi === this.body ? e.contact.ri : e.contact.rj;
    const cp = e.contact.bi === this.body ? e.contact.bi.position : e.contact.bj.position;
    const wx = cp.x + pt.x, wy = cp.y + pt.y, wz = cp.z + pt.z;
    if (other.mass === 0) {
      const mirror = ctx.rb.mirror;
      const list = ctx.physics.query(wx - 1.5, wz - 1.5, wx + 1.5, wz + 1.5, _ql1);
      let broke = false;
      for (const c of list) {
        if (!c.active || !mirror.bodyOf(c) || mirror.bodyOf(c) !== other) continue;
        if (c.data && c.data.destructible && sp > 6) {
          _dirT.set(this.body.velocity.x, 0, this.body.velocity.z).normalize();
          ctx.destruct.damage(c, (sp - 3) * 75, _wp.set(wx, wy, wz), _dirT, this.driver);
          broke = true;
        }
      }
      if (broke) { this.body.velocity.x *= 0.85; this.body.velocity.z *= 0.85; this.ramT = 0.6; this.ramSp = sp; this.ramHit = new Set(); }
      else this.hullHit(other, sp);
    } else this.hullHit(other, sp * 0.6);
    if (this.driver && sp > 7) this.ctx.events.emit('vehicleCrash', { vehicle: this, speed: sp });
  }

  /** Hull damage from one impact: once per collider (0.3 s) and at most once per 0.25 s overall, capped. */
  hullHit(other, sp) {
    if (sp <= 10 || this.ramT > 0) return;
    const t = this.ctx.time;
    const last = this.hitAt.get(other.id);
    if (last !== undefined && t - last < 0.3) return;
    this.hitAt.set(other.id, t);
    if (this.hitAt.size > 40) this.hitAt.clear();
    if (t - this.lastHull < 0.25) return;
    this.lastHull = t;
    this.takeDamage(Math.min(55, (sp - 10) * 6), null);
  }

  /** After smashing a prop, keep plowing through whatever destructible stuff is right in front of the nose. */
  ram(dt) {
    this.ramT -= dt;
    const ctx = this.ctx, b = this.body.position, f = this._fwdV;
    const list = ctx.physics.query(b.x + f.x * 2.2 - 1.6, b.z + f.z * 2.2 - 1.6, b.x + f.x * 2.2 + 1.6, b.z + f.z * 2.2 + 1.6, _ql2);
    for (const c of list) {
      if (!c.active || !(c.data && c.data.destructible) || this.ramHit.has(c)) continue;
      this.ramHit.add(c);
      _P.set(c.cx, c.cy || b.y, c.cz);
      ctx.destruct.damage(c, (this.ramSp - 3) * 75, _P, f, this.driver);
    }
    this.body.velocity.x += f.x * 7 * dt; this.body.velocity.z += f.z * 7 * dt;   // plowing momentum
  }
}
