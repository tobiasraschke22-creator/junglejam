// The human player: movement, look, crouch/jump, first-person camera, death cam.
import * as THREE from 'three';
import { Actor } from '../core/actor.js';
import { PLAYER, MAP } from '../config.js';
import { Parachute } from './parachute.js';
import { updateLedge } from './ledge.js';

const GROUND_ACCEL = 55;
const AIR_ACCEL = 10;
const FRICTION = 10;
const MAX_PITCH = 1.45;

const _wish = new THREE.Vector3();
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _eye = new THREE.Vector3();

export class Player extends Actor {
  constructor(opts) {
    super({ ...opts, isPlayer: true });
    this.bobTime = 0;
    this.bobAmount = 0;
    this.landKick = 0; this.landView = 0; this.ledgeT = 0; this.exertion = 0;
    this.moveSpeedMul = 1;   // weapons system may lower this while aiming
    this.sprinting = false;
    this.moving = false;
    this.proneOn = false;    // Hinlegen ist umgeschaltet (Taste N)
    this.deathTime = 0;
    this.killer = null;
    this.stepTimer = 0;
    this.stamina = 1;        // realism: sprint stamina 0..1
    this.staminaLock = false;
    this.lean = 0;           // realism: current lean -1..1 (smoothed)
    this.leanRoll = 0;       // camera roll in radians
    this._lookPend = 0;
    this.carrying = null;    // capture mode: the prisoner on the back (gameplay/capture.js)
  }

  spawn(x, y, z, yaw) {
    super.spawn(x, y, z, yaw);
    this.chute?.close();
    this.deathTime = 0;
    this.killer = null;
    this.proneOn = false;
    this.stamina = 1; this.staminaLock = false; this.lean = 0; this.leanRoll = 0; this._lookPend = 0;
  }

  die(info) {
    super.die(info);
    this.chute?.close();
    this.killer = this.lastAttacker;
    this.deathTime = 0;
  }

  update(dt, ctx) {
    const input = ctx.input.state;
    if (!this.alive) { this.updateDeathCam(dt, ctx); return; }
    if (ctx.match.over) { this.velocity.set(0, 0, 0); this.updateCamera(dt, ctx, 0); return; }
    // while driving, the vehicle system moves the player and sets the camera
    if (this.vehicle) { this.chute?.close(); this.proneOn = false; return; }

    // --- look
    const real = ctx.settings.realism === 'tactical';
    const ls = this.lookScale || 1;   // < 1 while zoomed (set by weapons/player-update.js)
    let lookX = input.lookX * ls;
    if (real) {                       // turn smoothing: the body has weight
      this._lookPend += lookX;
      lookX = this._lookPend * (1 - Math.exp(-dt * 20));
      this._lookPend -= lookX;
    }
    this.yaw -= lookX;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch + input.lookY * ls));

    // --- crouch / prone (stand up only if there is room)
    if (input.prone) this.proneOn = !this.proneOn && this.onGround;
    const upJump = this.proneOn && input.jump;                  // Springen aus dem Liegen: nur aufstehen
    if (this.proneOn && (upJump || (input.crouch && !this._crouchWas) || (input.sprint && !this._sprintWas) || this.inWater || this.carrying)) this.proneOn = false;
    this._crouchWas = input.crouch; this._sprintWas = input.sprint;   // nur ein neuer Druck steht auf, Gehaltenes nicht
    const wantCrouch = input.crouch, rise = this.lying ? 2.4 : 6;
    const targetH = this.proneOn ? PLAYER.proneHeight : wantCrouch ? PLAYER.crouchHeight : PLAYER.height;
    if (targetH > this.height) {
      const free = ctx.physics.raycast(_eye.set(this.position.x, this.position.y + this.height - 0.05, this.position.z),
        _wish.set(0, 1, 0), PLAYER.height - this.height + 0.1, { terrain: false, actors: false });
      if (!free) this.height = Math.min(targetH, this.height + dt * rise);
    } else {
      this.height = Math.max(targetH, this.height - dt * (this.proneOn ? 3.6 : 8));
    }
    this.crouching = this.height < PLAYER.height - 0.1;

    // --- movement
    const mx = input.moveX, my = input.moveY;
    const mlen = Math.min(1, Math.hypot(mx, my));
    this.sprinting = input.sprint && my > 0.3 && !this.crouching && !this.proneOn && !input.aim && !this.carrying;
    if (real) {
      if (this.staminaLock && this.stamina > 0.25) this.staminaLock = false;
      if (this.staminaLock) this.sprinting = false;
      if (this.sprinting && this.moving) {
        this.stamina = Math.max(0, this.stamina - dt / 6);
        if (this.stamina <= 0) { this.staminaLock = true; this.sprinting = false; }
      } else this.stamina = Math.min(1, this.stamina + dt / (this.moving ? 9 : 5));
    }
    let speed = this.lying ? PLAYER.proneSpeed : this.crouching ? PLAYER.crouchSpeed : this.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (this.inWater) speed *= 0.6;
    speed *= this.moveSpeedMul * (this.gadgetSpeedMul || 1);   // gadgets: Antrieb / Erschöpfung / Blendknall (classes/gadgets/fx-common.js)
    if (real) speed *= 0.7;
    if (this.carrying) speed *= 0.72;

    this.flatForward(_f);
    this.flatRight(_r);
    _wish.set(0, 0, 0).addScaledVector(_f, my).addScaledVector(_r, mx);
    if (_wish.lengthSq() > 0) _wish.normalize().multiplyScalar(speed * mlen);
    this.moving = mlen > 0.1;

    const v = this.velocity;
    const accel = this.onGround ? GROUND_ACCEL : AIR_ACCEL;
    if (this.onGround) {
      // friction
      const sp = Math.hypot(v.x, v.z);
      if (sp > 0) {
        const drop = sp * FRICTION * dt;
        const k = Math.max(0, sp - drop) / sp;
        v.x *= k; v.z *= k;
      }
    }
    const dx = _wish.x - v.x, dz = _wish.z - v.z;
    const dl = Math.hypot(dx, dz);
    if (dl > 0) {
      const step = Math.min(dl, accel * dt);
      v.x += (dx / dl) * step;
      v.z += (dz / dl) * step;
    }

    if (input.jump && this.onGround && !this.crouching) {
      v.y = (this.inWater ? PLAYER.jumpSpeed * 0.7 : PLAYER.jumpSpeed) * (real ? 0.8 : 1);
      this.onGround = false;
    }
    if (!(this.chute || (this.chute = new Parachute(ctx))).update(this, dt, input)) v.y -= PLAYER.gravity * dt;   // open chute = steady sink

    const wasGround = this.onGround;
    const fallSpeed = v.y;
    const y0 = this.position.y;
    ctx.physics.moveBody(this, dt);
    updateLedge(this, wasGround, y0, v.y, dt, this.stamina);
    this.updateLean(dt, ctx, real ? input.lean : 0);
    if (!wasGround && this.onGround && fallSpeed < -4) {
      this.landKick = Math.min(0.12, -fallSpeed * 0.012);
      // fall damage for big drops
      if (fallSpeed < -14) ctx.match.applyDamage(this, (-fallSpeed - 14) * 8, null, { weapon: 'fall' });
    }

    // footsteps (audio system listens to this event)
    const hsp = Math.hypot(v.x, v.z);
    if (this.onGround && hsp > 1) {
      this.stepTimer -= dt * hsp;
      if (this.stepTimer <= 0) {
        this.stepTimer = 2.2;
        ctx.events.emit('footstep', { actor: this, water: this.inWater, sprint: this.sprinting });
      }
    }

    // fell out of the world (should not happen) -> respawn safety
    if (this.position.y < MAP.waterLevel - 20) ctx.match.applyDamage(this, 999, null, { weapon: 'fall' });

    this.updateCamera(dt, ctx, hsp);
  }

  updateCamera(dt, ctx, hsp) {
    const cam = ctx.camera;
    // head bob
    const bobTarget = this.onGround ? Math.min(1, hsp / PLAYER.sprintSpeed) : 0;
    this.bobAmount += (bobTarget - this.bobAmount) * Math.min(1, dt * 8);
    this.bobTime += dt * (6 + hsp * 1.1);
    this.landKick *= Math.exp(-dt * 10);
    this.landView += (this.landKick - this.landView) * Math.min(1, dt * 28);   // soft onset instead of a hard pop
    const bobY = Math.sin(this.bobTime * 2) * 0.035 * this.bobAmount - this.landView;
    const bobX = Math.cos(this.bobTime) * 0.025 * this.bobAmount;

    this.eyePosition(_eye);
    cam.position.set(_eye.x, _eye.y + bobY, _eye.z);
    this.flatRight(_r);
    cam.position.addScaledVector(_r, bobX);
    cam.rotation.set(this.pitch, this.yaw, this.leanRoll, 'YXZ');
  }

  /** Realism: lean around corners (camera roll + sideways head offset, blocked by walls). */
  updateLean(dt, ctx, want) {
    if (this.sprinting || this.lying) want = 0;
    let target = want;
    if (target !== 0) {
      this.flatRight(_r);
      const ey = this.position.y + this.height - PLAYER.eyeOffset;
      _eye.set(this.position.x, ey, this.position.z);
      _wish.set(_r.x * target, 0, _r.z * target);
      const h = ctx.physics.raycast(_eye, _wish, 0.75, { terrain: false, actors: false });
      target *= h ? Math.max(0, Math.min(1, (h.distance - 0.3) / 0.45)) : 1;
    }
    this.lean += (target - this.lean) * Math.min(1, dt * 9);
    if (Math.abs(this.lean) < 0.002 && target === 0) this.lean = 0;
    this.flatRight(_r);
    this.leanOffset.x = _r.x * this.lean * 0.45;
    this.leanOffset.z = _r.z * this.lean * 0.45;
    this.leanRoll = -this.lean * 0.26;
  }

  updateDeathCam(dt, ctx) {
    this.deathTime += dt;
    const cam = ctx.camera;
    if (ctx.gameplay && ctx.gameplay.killcam.drive(this, dt)) return;     // look over the killer's shoulder
    if (ctx.gameplay && ctx.gameplay.spectator.drive(this, dt)) return;   // after the death cam: watch a living teammate
    // camera sinks to the ground and tilts, then looks at the killer
    const t = Math.min(1, this.deathTime * 1.5);
    const groundY = ctx.physics.heightAt(this.position.x, this.position.z);
    cam.position.set(this.position.x, Math.max(groundY + 0.35, this.position.y + (PLAYER.height - 0.2) * (1 - t) + 0.35 * t), this.position.z);
    if (this.killer && this.killer.alive && this.killer !== this) {
      const k = this.killer.position;
      const targetYaw = Math.atan2(-(k.x - cam.position.x), -(k.z - cam.position.z));
      let d = targetYaw - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 3);
      const dist = Math.hypot(k.x - cam.position.x, k.z - cam.position.z);
      const targetPitch = Math.atan2(k.y + 1.2 - cam.position.y, dist);
      this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 3);
    }
    cam.rotation.set(this.pitch, this.yaw, 0.35 * t, 'YXZ');
  }
}
