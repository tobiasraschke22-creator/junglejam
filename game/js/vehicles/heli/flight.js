// Helicopter flight (mixed into Heli): arcade model driven by `this.input` (throttle / steer / climb / yawCmd / pitchCmd).
// Horizontal speed follows the commanded value with a limited acceleration, climb / sink likewise, hovering when idle.
// Terrain = skid contact, obstacles = a few probe spheres (damage + bounce), map edge and ceiling clamp, and the
// uncontrolled fall of a destroyed helicopter (crashStep) that ends in explodeNow().
import * as THREE from 'three';
import { FLIGHT, GROUND, PROBES } from './consts.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const _p = new THREE.Vector3(), _prev = new THREE.Vector3(), _dir = new THREE.Vector3(), _ov = [];

export class HeliFlight {
  flightStep(dt) {
    const F = FLIGHT, b = this.body, inp = this.input, v = b.velocity;
    const lift = clamp((this.rotor - 0.55) / 0.4, 0, 1);
    // heading: turn toward the commanded yaw with a capped rate
    const rate = clamp(angDiff(inp.yawCmd, this.yaw) * 4, -F.yawRate, F.yawRate) * (0.3 + 0.7 * lift);
    this.yaw += rate * dt; this.yawRate = rate;
    this.pitch += clamp((clamp(inp.pitchCmd, F.pitchMin, F.pitchMax) - this.pitch) * 6, -1.5, 1.5) * dt;
    // velocity targets
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const onGround = this.grounded && inp.climb <= 0;
    const wantF = (inp.throttle > 0 ? inp.throttle * F.vmax : inp.throttle * F.vback) * lift * (onGround ? 0 : 1);
    const wantR = inp.steer * F.vstrafe * lift * (onGround ? 0 : 1);
    const wx = -sy * wantF + cy * wantR, wz = -cy * wantF - sy * wantR;
    const a = F.acc * dt, dx = wx - v.x, dz = wz - v.z, dl = Math.hypot(dx, dz);
    if (dl > a) { v.x += dx / dl * a; v.z += dz / dl * a; } else { v.x = wx; v.z = wz; }
    let wantY = inp.climb > 0 ? F.climb : inp.climb < 0 ? -F.sink : 0;
    wantY = lift >= 1 ? wantY : this.grounded ? 0 : -12 * (1 - lift);
    v.y += clamp(wantY - v.y, -F.climbAcc * dt * 1.4, F.climbAcc * dt);
    // integrate with obstacle probes
    _prev.copy(b.position);
    b.position.addScaledVector(v, dt);
    this.collide(dt, _prev);
    this.clampWorld();
    this.groundContact(dt);
    // derived values and visual roll
    const fx = -sy, fz = -cy;
    this.speed = Math.hypot(v.x, v.z); this.fwdSpeed = v.x * fx + v.z * fz;
    const side = v.x * cy - v.z * sy;
    const wantRoll = clamp(-side * 0.022 - rate * Math.min(1, this.speed / 14) * 0.18, -0.35, 0.35);
    this.roll += (wantRoll - this.roll) * Math.min(1, dt * 4);
  }

  /** Skid contact: stand on the highest terrain under the hull; hard touchdowns hurt. */
  groundContact(dt) {
    const b = this.body, v = b.velocity;
    const gy = this.groundUnder(b.position.x, b.position.z, this.yaw);
    const floor = gy + GROUND;
    this.agl = b.position.y - gy;
    if (b.position.y <= floor + 0.02) {
      if (v.y < -6.5 && this.crashCd <= 0) this.hurt((-v.y - 6.5) * 55, 'land');
      b.position.y = floor;
      if (v.y < 0) v.y = 0;
      if (!this.grounded) { this.grounded = true; }
      const k = Math.max(0, 1 - 3 * dt);                     // skids drag
      if (this.input.climb <= 0) { v.x *= k; v.z *= k; }
    } else this.grounded = false;
  }

  clampWorld() {
    const b = this.body, v = b.velocity, P = this.ctx.physics, L = P.limit;
    if (b.position.x > L) { b.position.x = L; if (v.x > 0) v.x = 0; } else if (b.position.x < -L) { b.position.x = -L; if (v.x < 0) v.x = 0; }
    if (b.position.z > L) { b.position.z = L; if (v.z > 0) v.z = 0; } else if (b.position.z < -L) { b.position.z = -L; if (v.z < 0) v.z = 0; }
    const top = P.maxTerrain + FLIGHT.ceiling;
    if (b.position.y > top) { b.position.y = top; if (v.y > 0) v.y = 0; }
  }

  /** Probe spheres against walls, trees, buildings, vehicles. Returns true on contact (position reverted, speed bounced). */
  collide(dt, prev) {
    const hit = this.probe();
    if (!hit) return false;
    const v = this.body.velocity, sp = Math.hypot(v.x, v.y, v.z), b = this.body;
    b.position.copy(prev);
    if (this.probe()) b.position.y += 0.5;                    // already inside something: lift out
    const c = hit.c;
    if (c.data && c.data.destructible && this.ctx.destruct) {
      const t = this.ctx.time, last = this.hitAt.get(c);
      if (last === undefined || t - last > 0.35) {
        this.hitAt.set(c, t);
        _dir.copy(v).normalize();
        this.ctx.destruct.damage(c, 140 + sp * 40, _p.set(hit.x, hit.y, hit.z), _dir, this.driver);
        if (this.hitAt.size > 40) this.hitAt.clear();
      }
    }
    if (sp > 5) this.hurt((sp - 5) * 16, 'crash');
    v.multiplyScalar(-0.25);
    return true;
  }

  probe() {
    const P = this.ctx.physics;
    for (const [lx, ly, lz, r] of PROBES) {
      this.local([lx, ly, lz], _p);
      P.overlapSphere(_p.x, _p.y, _p.z, r, _ov);
      for (const c of _ov) {
        if (!c.active || (c.data && c.data.vehicle === this)) continue;
        return { c, x: _p.x, y: _p.y, z: _p.z };
      }
    }
    return null;
  }

  /** Impact damage from flying into things (no attacker). */
  hurt(amount, kind) {
    if (this.crashCd > 0 || amount < 4) return;
    this.crashCd = 0.5;
    const ctx = this.ctx;
    ctx.audio && ctx.audio.play('vehicle_crash', this.body.position, { volume: Math.min(1.6, amount / 40 + 0.4) });
    ctx.events.emit('vehicleCrash', { vehicle: this, speed: amount, kind });
    this.takeDamage(amount, null);
  }

  /** Destroyed but not yet on the ground: spins and falls, burning, until it hits something. */
  crashStep(dt) {
    const b = this.body, v = b.velocity;
    if (!this.spin) { this.spin = (Math.random() < 0.5 ? -1 : 1) * (1.8 + Math.random()); this.tumble = (Math.random() - 0.5) * 1.6; }
    v.y -= 17 * dt;
    const k = Math.max(0, 1 - 0.35 * dt); v.x *= k; v.z *= k;
    this.yaw += this.spin * dt;
    this.pitch += (-0.45 - this.pitch) * Math.min(1, dt * 1.5);
    this.roll += this.tumble * dt;
    b.position.addScaledVector(v, dt);
    this.clampWorld();
    this.speed = Math.hypot(v.x, v.z); this.fwdSpeed = 0;
    const gy = this.groundUnder(b.position.x, b.position.z, this.yaw);
    this.agl = b.position.y - gy;
    if (b.position.y <= gy + GROUND * 0.8 || this.probe()) this.explodeNow();
  }
}
