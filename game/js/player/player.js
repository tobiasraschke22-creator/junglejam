// The human player: movement, look, crouch/jump, first-person camera, death cam.
import * as THREE from 'three';
import { Actor } from '../core/actor.js';
import { PLAYER, MAP } from '../config.js';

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
    this.landKick = 0;
    this.moveSpeedMul = 1;   // weapons system may lower this while aiming
    this.sprinting = false;
    this.moving = false;
    this.deathTime = 0;
    this.killer = null;
    this.stepTimer = 0;
  }

  spawn(x, y, z, yaw) {
    super.spawn(x, y, z, yaw);
    this.deathTime = 0;
    this.killer = null;
  }

  die(info) {
    super.die(info);
    this.killer = this.lastAttacker;
    this.deathTime = 0;
  }

  update(dt, ctx) {
    const input = ctx.input.state;
    if (!this.alive) { this.updateDeathCam(dt, ctx); return; }
    if (ctx.match.over) { this.velocity.set(0, 0, 0); this.updateCamera(dt, ctx, 0); return; }
    // while driving, the vehicle system moves the player and sets the camera
    if (this.vehicle) return;

    // --- look
    this.yaw -= input.lookX;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch + input.lookY));

    // --- crouch (stand up only if there is room)
    const wantCrouch = input.crouch;
    const targetH = wantCrouch ? PLAYER.crouchHeight : PLAYER.height;
    if (targetH > this.height) {
      const free = ctx.physics.raycast(_eye.set(this.position.x, this.position.y + this.height - 0.05, this.position.z),
        _wish.set(0, 1, 0), PLAYER.height - this.height + 0.1, { terrain: false, actors: false });
      if (!free) this.height = Math.min(targetH, this.height + dt * 6);
    } else {
      this.height = Math.max(targetH, this.height - dt * 8);
    }
    this.crouching = this.height < PLAYER.height - 0.1;

    // --- movement
    const mx = input.moveX, my = input.moveY;
    const mlen = Math.min(1, Math.hypot(mx, my));
    this.sprinting = input.sprint && my > 0.3 && !this.crouching && !input.aim;
    let speed = this.crouching ? PLAYER.crouchSpeed : this.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    if (this.inWater) speed *= 0.6;
    speed *= this.moveSpeedMul;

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
      v.y = this.inWater ? PLAYER.jumpSpeed * 0.7 : PLAYER.jumpSpeed;
      this.onGround = false;
    }
    v.y -= PLAYER.gravity * dt;

    const wasGround = this.onGround;
    const fallSpeed = v.y;
    ctx.physics.moveBody(this, dt);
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
    const bobY = Math.sin(this.bobTime * 2) * 0.035 * this.bobAmount - this.landKick;
    const bobX = Math.cos(this.bobTime) * 0.025 * this.bobAmount;

    this.eyePosition(_eye);
    cam.position.set(_eye.x, _eye.y + bobY, _eye.z);
    this.flatRight(_r);
    cam.position.addScaledVector(_r, bobX);
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  updateDeathCam(dt, ctx) {
    this.deathTime += dt;
    const cam = ctx.camera;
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
