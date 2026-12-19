// Jet flight (mixed into Jet): arcade model driven by `this.input` = { thr 0..1 (lever), ab, brake, pitch / roll / yaw -1..1 }.
// Speed `this.speed` runs along the nose; below the stall speed the lift fades (the jet sinks and the nose drops, "light stall").
// Roll follows a bank command (wings level when the stick is released), a coordinated-turn help yaws into the bank, and the jet levels out
// hands-off. On the ground it steers with the rudder, the nose comes up at vLift. Touchdown rules (sink rate, bank, nose-down) decide landing or crash.
import * as THREE from 'three';
import { FLIGHT, GEAR } from './consts.js';
import { runwayAt } from '../../maps/airfield.js';
import { AIRFIELDS } from '../../world/layout.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _q = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _e = new THREE.Euler(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();
const _X = new THREE.Vector3(1, 0, 0), _Y = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1);

export class JetFlight {
  /** Orientation vectors + bank / pitch of the current attitude (cached on this: _fwdV, _rightV, _upV, bank, pitch). */
  attitude() {
    const q = this.q;
    this._fwdV.set(0, 0, -1).applyQuaternion(q); this._rightV.set(1, 0, 0).applyQuaternion(q); this._upV.set(0, 1, 0).applyQuaternion(q);
    this.pitch = Math.asin(clamp(this._fwdV.y, -1, 1));
    this.bank = Math.atan2(-this._rightV.y, this._upV.y);
    this.yaw = Math.atan2(-this._fwdV.x, -this._fwdV.z);
  }

  /** Rotate about a local axis (body frame) or the world up axis. */
  rotLocal(axis, ang) { this.q.multiply(_qa.setFromAxisAngle(axis, ang)); }
  rotWorldY(ang) { this.q.premultiply(_qa.setFromAxisAngle(_Y, ang)); }

  flightStep(dt) {
    const F = FLIGHT, b = this.body, inp = this.input, v = b.velocity;
    this.power += (inp.thr - this.power) * Math.min(1, dt * 1.6);
    this.attitude();
    const g = this.grounded, gearOut = g || (this.agl < 70 && this.speed < 115);
    this.gear = gearOut;
    const ab = inp.ab && this.power > 0.9;
    this.ab = ab;
    const top = ab ? F.vTopAb : F.vTop, A = ab ? F.accelAb : F.accel;
    let s = this.speed;
    const L = g ? 1 : sstep((gearOut ? F.vStallGear : F.vStall) * 0.55, gearOut ? F.vStallGear : F.vStall, s);
    this.lift = L;
    // ---- speed
    const thr = Math.max(g ? 0 : F.idle, this.power);
    let a = A * thr - A * (s / top) * (s / top) - 9.8 * 0.55 * this._fwdV.y;
    if (inp.brake) a -= g ? F.brakeGround : F.brakeAir;
    if (g) { a -= F.rolling; if (!this.onStrip) a -= 5; }
    s = Math.max(0, s + a * dt);
    // ---- attitude
    const auth = clamp((s - F.vMinAuth) / 25, 0.12, 1) * (0.3 + 0.7 * L);
    if (g) this.groundSteer(dt, s);
    else this.airSteer(dt, auth, L);
    this.speed = s;
    this.attitude();
    // ---- sink when the lift is gone, position
    if (!g) this.sink = L < 1 ? Math.min(45, this.sink + 9.8 * (1 - L) * dt) : Math.max(0, this.sink - 14 * dt);
    else this.sink = 0;
    v.set(this._fwdV.x * s, this._fwdV.y * s - this.sink, this._fwdV.z * s);
    this.prevPos.copy(b.position);
    b.position.addScaledVector(v, dt);
    this.collide(dt);
    if (!this.wreck) this.groundContact(dt);
    this.clampWorld();
    this.fwdSpeed = s;
    if (g) this.speed = Math.hypot(v.x, v.z) || s;
  }

  airSteer(dt, auth, L) {
    const F = FLIGHT, inp = this.input;
    // pitch: stick, light-stall nose drop, hands-off levelling
    let pr = (inp.pitch >= 0 ? inp.pitch * F.pitchUp : inp.pitch * F.pitchDown) * auth;
    pr -= (1 - L) * 1.5;
    if (Math.abs(inp.pitch) < 0.06 && this._upV.y > 0.3) pr -= this._fwdV.y * F.trim * 3;
    // roll toward the commanded bank (wings level when released), shortest way round
    const err = wrap(inp.roll * F.maxBank - this.bank);
    const rr = clamp(err * 3.2, -F.rollRate, F.rollRate) * clamp(auth * 1.4, 0.2, 1);
    // rudder + coordinated-turn help (yaws into the bank)
    const yr = -inp.yaw * F.yawRate * auth;
    const assist = -F.turnAssist * Math.sin(this.bank) * Math.min(1, auth * 1.5) * (1 - Math.min(0.6, Math.abs(inp.pitch) * 0.6));
    this.rotLocal(_X, pr * dt); this.rotLocal(_Z, -rr * dt); this.rotLocal(_Y, yr * dt);
    this.rotWorldY(assist * dt + this.edgeTurn(dt));
    this.q.normalize();
    this.rollRate = rr; this.pitchRate = pr;
  }

  /** Autopilot yaw (rad) that turns the jet away from the map edge (the world has no wall in the air). */
  edgeTurn(dt) {
    const P = this.ctx.physics, L = P.limit - FLIGHT.edge, p = this.body.position;
    const over = Math.max(Math.abs(p.x) - L, Math.abs(p.z) - L);
    if (over <= 0) { this.edgeWarn = false; return 0; }
    this.edgeWarn = true;
    const toC = Math.atan2(p.x, p.z), side = wrap(toC - this.yaw);     // heading to the centre vs the nose
    return clamp(side, -1, 1) * Math.min(2.2, over / 12) * dt * 1.2;
  }

  groundSteer(dt, s) {
    const F = FLIGHT, inp = this.input;
    this.attitude();
    const yawNow = this.yaw;
    const turn = clamp(inp.yaw + inp.roll * 0.6, -1, 1) * F.groundYaw * Math.min(1, s / 8);
    const gy = this.slopePitch();
    const lift = s > F.vLift ? clamp(inp.pitch, 0, 1) * F.groundPitch : 0;
    this.pitch += (clamp(gy + lift, -0.3, 0.6) - this.pitch) * Math.min(1, dt * 4);
    _q.setFromEuler(_e.set(this.pitch, yawNow - turn * dt, 0, 'YXZ'));
    this.q.copy(_q);
  }

  /** Pitch of the ground under nose and tail (rad). */
  slopePitch() {
    const P = this.ctx.physics, p = this.body.position, f = this._fwdV;
    return Math.atan2(P.heightAt(p.x + f.x * 6, p.z + f.z * 6) - P.heightAt(p.x - f.x * 6, p.z - f.z * 6), 12);
  }

  /** Highest terrain under the wheels (nose, centre, tail). */
  groundUnder(x, z) {
    const P = this.ctx.physics, f = this._fwdV;
    return Math.max(P.heightAt(x, z), P.heightAt(x + f.x * 4, z + f.z * 4), P.heightAt(x - f.x * 5, z - f.z * 5));
  }

  /** Wheels vs terrain: take off, touch down (landing or crash), roll. */
  groundContact(dt) {
    const F = FLIGHT, b = this.body, v = b.velocity, p = b.position;
    const gy = this.groundUnder(p.x, p.z), floor = gy + GEAR;
    this.agl = p.y - gy;
    this.onStrip = !!runwayAt(AIRFIELDS, p.x, p.z, 4);
    if (this.grounded) {
      const lifting = this.speed >= F.vLift && this.pitch > 0.07 && this.lift >= 0.99 && this._fwdV.y > 0.05;
      if (lifting) { this.grounded = false; this.agl = Math.max(this.agl, GEAR + 0.2); return; }
      p.y = floor;
      if (!this.onStrip && this.speed > 18) this.takeDamage(dt * F.rough * this.speed / 60, null);
      return;
    }
    if (p.y > floor) return;
    // touchdown: relative speed into the ground decides
    const ng = this.groundNormal(p.x, p.z);
    const impact = -(v.x * ng.x + v.y * ng.y + v.z * ng.z);
    const okAtt = Math.abs(this.bank) < F.crashBank && this.pitch > F.crashPitch && this.pitch < 0.5 && this._upV.y > 0.8;
    if (impact > F.crashSink || !okAtt) { this.crashNow('ground'); return; }
    if (impact > F.hardLanding) this.hurt((impact - F.hardLanding) * 30, 'land');
    this.grounded = true; this.sink = 0; p.y = floor;
    this.ctx.audio && this.ctx.audio.play('land', p, { volume: 0.6 });
  }

  groundNormal(x, z) {
    const P = this.ctx.physics, d = 2, n = _u;
    n.set(P.heightAt(x - d, z) - P.heightAt(x + d, z), 2 * d, P.heightAt(x, z - d) - P.heightAt(x, z + d)).normalize();
    return n;
  }

  clampWorld() {
    const b = this.body, v = b.velocity, P = this.ctx.physics, L = P.limit;
    if (b.position.x > L) { b.position.x = L; if (v.x > 0) v.x = 0; } else if (b.position.x < -L) { b.position.x = -L; if (v.x < 0) v.x = 0; }
    if (b.position.z > L) { b.position.z = L; if (v.z > 0) v.z = 0; } else if (b.position.z < -L) { b.position.z = -L; if (v.z < 0) v.z = 0; }
    const top = P.maxTerrain + FLIGHT.ceiling;
    if (b.position.y > top) { b.position.y = top; if (v.y > 0) v.y = 0; this.pitch = Math.min(this.pitch, 0.1); }
  }

  /** Impact damage from scraping / landing hard (no attacker). */
  hurt(amount, kind) {
    if (amount < 3) return;
    if (kind !== 'rough' && this.crashCd > 0) return;
    if (kind !== 'rough') this.crashCd = 0.6;
    this.ctx.events.emit('vehicleCrash', { vehicle: this, speed: amount, kind });
    this.takeDamage(amount, null);
  }

  /** Destroyed and falling: nose drops, tumbles, ends in explodeNow() on contact. */
  crashStep(dt) {
    const b = this.body, v = b.velocity;
    if (!this.spin) { this.spin = (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 2); this.tumble = (Math.random() - 0.5) * 1.2; }
    this.attitude();
    this.rotLocal(_Z, this.spin * dt); this.rotLocal(_X, (this.pitch > -0.9 ? -0.5 : 0) * dt + this.tumble * dt);
    this.q.normalize();
    this.speed = Math.max(0, this.speed - 6 * dt);
    this.sink = Math.min(60, this.sink + 17 * dt);
    this.attitude();
    v.set(this._fwdV.x * this.speed, this._fwdV.y * this.speed - this.sink, this._fwdV.z * this.speed);
    b.position.addScaledVector(v, dt);
    this.clampWorld();
    const gy = this.groundUnder(b.position.x, b.position.z);
    this.agl = b.position.y - gy;
    if (b.position.y <= gy + GEAR * 0.8 || this.probeHit()) this.explodeNow();
  }
}
void _r; void _f; void _Z;
