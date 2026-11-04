// Parachute for the human player. Space (jump key) while falling opens it once: steady descent (about 4 m/s), WASD
// steers with a limited turn rate, the camera is untouched. Landing with the chute open is safe; without it the normal
// fall damage in player.js applies. update() returns true while open (the caller then skips gravity).
import { createChuteView } from './parachute-view.js';

const SINK = 4;            // m/s steady descent
const MIN_HEIGHT = 5;      // m above the terrain needed to open
const MIN_FALL = 2;        // m/s downward needed to open (a jump's rising phase never opens it)
const TURN = 1.1;          // rad/s max heading change
const HINT_FALL = 9;       // m/s: from here on the hint "LEERTASTE" is shown

export class Parachute {
  constructor(ctx) {
    this.ctx = ctx;
    this.open = false;
    this.heading = 0;
    this.speed = 0;            // own horizontal speed (the ground/air accel in player.js would otherwise eat it)
    this.view = ctx._chuteView || (ctx._chuteView = createChuteView(ctx));
  }

  close() {
    if (this.open) this.ctx.events.emit('chute', { open: false });
    this.open = false;
    this.view.show(false);
  }

  /** Per frame while the player is alive and on foot. Returns true while the chute carries the player. */
  update(p, dt, input) {
    const ctx = this.ctx, v = p.velocity;
    if (this.open && (p.onGround || p.inWater)) this.close();
    const height = p.position.y - ctx.physics.heightAt(p.position.x, p.position.z);
    if (!this.open) {
      const falling = !p.onGround && !p.inWater && v.y < -MIN_FALL && height > MIN_HEIGHT;
      this.view.hint(falling && v.y < -HINT_FALL && height > 12);
      if (!(falling && input.jump)) return false;
      this.open = true;
      this.heading = Math.atan2(v.x, v.z);
      this.speed = Math.hypot(v.x, v.z);
      this.view.show(true);
      this.view.message();
      ctx.events.emit('chute', { open: true });
    }
    // steady sink (the first second is the opening jolt), steer towards the wished direction
    v.y += (-SINK - v.y) * Math.min(1, dt * 3.2);
    let sp = this.speed;
    const my = input.moveY, mx = input.moveX;
    let target = 1.6;
    if (Math.hypot(mx, my) > 0.1) {
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
      const want = Math.atan2(fx * my + rx * mx, fz * my + rz * mx);
      let d = want - this.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.heading += Math.max(-TURN * dt, Math.min(TURN * dt, d));
      target = 2.5 + 4 * Math.max(0, my);
    }
    sp += (target - sp) * Math.min(1, dt * 1.6);
    this.speed = sp;
    v.x = Math.sin(this.heading) * sp;
    v.z = Math.cos(this.heading) * sp;
    this.view.follow(p, dt, this.heading);
    return true;
  }
}
