// Bot crews (Ausbaustufe 8): putting a bot into a driver / passenger seat and keeping it there.
// A seated bot stays a normal actor (shootable at the seat position); its own figure is hidden and the vehicle model's
// seat silhouette is shown instead (driver group from the model, passenger = clone of it on the right seat).
import * as THREE from 'three';
import { PLAYER } from '../../config.js';
import { botVehiclesEnabled } from '../../settings.js';
import { SEAT } from '../heli/consts.js';
import { SEAT as JET_SEAT } from '../jet/consts.js';

const _q = new THREE.Quaternion(), _o = new THREE.Vector3(), _h = new THREE.Vector3();
const DRIVER_OFF = [-0.4, 0.05, 0.3], PASS_OFF = [0.45, 0.05, 0.3];

/** Exit points for the passenger seat (vehicle-local x right, z back). */
export const PASS_SIDES = [[1.7, 0.1], [2.4, 1.2], [0, 2.7], [-1.7, 0.1], [2.2, -1.6], [-2.4, 1.2], [3.2, 0.3]];

/** Jeeps get a second seat figure on demand (clone of the driver silhouette, shares geometry and materials). */
export function ensurePassengerSeat(v) {
  if (v.isTank || v.setPassenger) return !v.isTank;
  const m = v.model, g = m.driver.clone();
  g.position.set(PASS_OFF[0], m.driver.position.y, m.driver.position.z);
  g.visible = false;
  m.body.add(g);
  m.passenger = g;
  v.passenger = null;
  v.setPassenger = function setPassenger(actor) {
    this.passenger = actor;
    this.model.passenger.visible = !!actor && !this.wreck && !this.dead;
  };
  return true;
}

/** Sit the bot down. role: 'driver' | 'pass'. The vehicle model's silhouette replaces the bot figure. */
export function seatBot(ctx, v, bot, role) {
  if (!botVehiclesEnabled()) return false;
  if (role === 'driver') v.setDriver(bot); else v.setPassenger(bot);
  bot.vehicle = v; bot.vehRole = role;
  bot.body.root.visible = false;
  bot.crouching = true; bot.height = 1.3; bot.sprinting = false;
  bot.path = null; bot.hasGoal = false; bot.cs = 0; bot.wantFire = false;
  bot.pitch = 0; bot.yaw = v.yaw;
  syncSeat(v, bot, role);
  ctx.audio && ctx.audio.play('vehicle_door', v.body.position, { volume: 0.5 });
  ctx.events.emit('vehicleEnter', { vehicle: v, actor: bot });
  return true;
}

/** Bot position / velocity follow the seat (call after the vehicle was moved this frame). */
export function syncSeat(v, bot, role) {
  const b = v.body.position, q = v.body.quaternion;
  if (v.isJet) { v.local(JET_SEAT.pilot, _h); bot.position.set(_h.x, _h.y - 0.35, _h.z); }
  else if (v.isHeli) { v.local(role === 'driver' ? SEAT.pilot : SEAT.gunner, _h); bot.position.set(_h.x, _h.y - 0.35, _h.z); }
  else if (v.isTank) bot.position.set(b.x, b.y - 0.9, b.z);      // crew sits inside the hull (rifle fire cannot reach them)
  else {
    const o = v.seatOffset ? v.seatOffset(bot) : role === 'driver' ? DRIVER_OFF : PASS_OFF;     // transporter: six seats
    _q.set(q.x, q.y, q.z, q.w);
    _o.set(o[0], o[1], o[2]).applyQuaternion(_q);
    bot.position.set(b.x + _o.x, b.y + _o.y - 0.35, b.z + _o.z);
  }
  bot.velocity.set(v.body.velocity.x, v.body.velocity.y, v.body.velocity.z);
  bot.onGround = true; bot.inWater = false;
}

/** After the shared eject(): the bot is a walker again. */
export function unseatBot(bot) {
  bot.vehRole = null; bot.keepSeat = false;
  bot.body.root.visible = bot.alive;
  bot.height = PLAYER.height; bot.crouching = false;
  bot.path = null; bot.hasGoal = false; bot.replan = true; bot.pathFail = false;
  bot.stuckT = 0; bot.stuckCount = 0; bot.holdT = 0; bot.target = null; bot.cs = 0;
}
