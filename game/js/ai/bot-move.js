// Bot movement physics (mixed into Bot, bot.js): crouch height, acceleration / friction, jumping, stepping,
// capsule move through ctx.physics and the stuck detector.
import { PLAYER } from '../config.js';
import { playerYield } from './bot-yield.js';

const GROUND_ACCEL = 45, AIR_ACCEL = 8, FRICTION = 9;
const _py = { x: 0, z: 0 };
const _nb = [];

export class BotMove {
  // ---------------------------------------------------------------- physics
  moveStep(dt) {
    const S = this.S;
    // crouch height
    const targetH = this.wantProne ? PLAYER.proneHeight : this.wantCrouch ? PLAYER.crouchHeight : PLAYER.height;
    if (targetH > this.height) this.height = Math.min(targetH, this.height + dt * (this.lying ? 2.4 : 6));
    else this.height = Math.max(targetH, this.height - dt * (this.wantProne ? 3.6 : 8));
    this.crouching = this.height < PLAYER.height - 0.1;

    let wx = this.wantX, wz = this.wantZ;
    let speed = this.wantSpeed;
    if (this.crouching) speed = Math.min(speed, this.lying ? PLAYER.proneSpeed : PLAYER.crouchSpeed);
    if (this.inWater) speed *= 0.6;
    if (this.throwT >= 0 || this.switchT > 0.2) speed *= 0.5;
    this.sprinting = speed > PLAYER.walkSpeed + 0.5;

    // unstick side step overrides direction
    if (this.sideStepT > 0) {
      this.sideStepT -= dt;
      const rx = -wz, rz = wx;
      wx = rx * this.sideDir; wz = rz * this.sideDir;
      if (speed < 2) speed = 3;
    }
    // separation from nearby bots
    let px = 0, pz = 0;
    const grid = S.lod && S.lod.active && S.lod.grid.built ? S.lod.grid : null;     // Großschlacht: nur Nachbarn aus dem Raster (ai/spatial.js)
    const bots = grid ? grid.query(this.position.x, this.position.z, 1.6, (_nb.length = 0, _nb)) : S.bots;
    for (let i = 0; i < bots.length; i++) {
      const o = bots[i];
      if (o === this || !o.alive || (grid && o.S !== S)) continue;
      const dx = this.position.x - o.position.x, dz = this.position.z - o.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 1.44 && d2 > 1e-4) { const d = Math.sqrt(d2); const k = (1.2 - d) / 1.2; px += (dx / d) * k; pz += (dz / d) * k; }
    }
    // make room for the human player (team mates only), see bot-yield.js
    const pl = S.ctx.player;
    if (this.team === 'A' && pl && pl.alive) { _py.x = 0; _py.z = 0; if (playerYield(this, pl, S.time, _py)) { px += _py.x; pz += _py.z; } }
    const v = this.velocity;
    let tx = wx * speed + px * 2.5, tz = wz * speed + pz * 2.5;

    const accel = this.onGround ? GROUND_ACCEL : AIR_ACCEL;
    if (this.onGround) {
      const sp = Math.hypot(v.x, v.z);
      if (sp > 0) { const k = Math.max(0, sp - sp * FRICTION * dt) / sp; v.x *= k; v.z *= k; }
    }
    const dx = tx - v.x, dz = tz - v.z, dl = Math.hypot(dx, dz);
    if (dl > 0) { const st = Math.min(dl, accel * dt); v.x += (dx / dl) * st; v.z += (dz / dl) * st; }

    if (this.jumpT > 0) {
      this.jumpT -= dt;
      if (this.onGround && !this.crouching) { v.y = this.inWater ? PLAYER.jumpSpeed * 0.7 : PLAYER.jumpSpeed; this.onGround = false; this.jumpT = 0; }
    }
    v.y -= PLAYER.gravity * dt;
    this.hitWall = false;
    S.ctx.physics.moveBody(this, dt);
    if (this.position.y < -22) S.ctx.match.applyDamage(this, 999, null, { weapon: 'fall' });

    // footsteps (audio listens); only worth emitting when the player could hear them
    const hsp = Math.hypot(v.x, v.z);
    if (this.onGround && hsp > 1.2) {
      this.stepTimer -= dt * hsp;
      if (this.stepTimer <= 0) {
        this.stepTimer = 2.4;
        const cp = S.camPos, ddx = this.position.x - cp.x, ddz = this.position.z - cp.z;
        if (ddx * ddx + ddz * ddz < 2500) S.ctx.events.emit('footstep', { actor: this, water: this.inWater, sprint: this.sprinting });
      }
    }
    // stuck detection
    if (speed > 1.5 && hsp < speed * 0.3) this.stuckT += dt;
    else this.stuckT = Math.max(0, this.stuckT - dt * 2);
    if (this.stuckT > 0.45 && this.onGround && this.jumpT <= 0 && this.stuckT < 0.6) this.jumpT = 0.15;
    if (this.stuckT > 1.5) {
      this.stuckT = 0; this.stuckCount++;
      S.onStuck(this);
    }
  }
}
