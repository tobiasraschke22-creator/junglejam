// Bot jeep crew (Ausbaustufe 8, E2 + E3): driver and passenger shoot their normal weapon from the seat.
// Uses the bot's own perception / aiming / ballistics (bot.fire -> ctx.weapons.fireBullet), no extra firing system.
import { botVehiclesEnabled } from '../../settings.js';
import * as THREE from 'three';
import { WEAPONS } from '../../config.js';
import { updatePerception } from '../../ai/perception.js';
import { aimAt, distTo } from '../../ai/brain-aim.js';
import { updateBias } from '../../ai/brain.js';

const _from = new THREE.Vector3(), _to = new THREE.Vector3();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ARC = { driver: 1.75, pass: 2.9 };                 // how far from the vehicle's heading the seat can shoot (rad)
const notOwn = (v) => (c) => !(c.data && c.data.vehicle === v);

/** One frame of seat shooting. Keeps bot.yaw / pitch on the target (inside the seat's arc) or on the vehicle heading. */
export function seatGunStep(ctx, S, bot, v, role, dt) {
  if (!botVehiclesEnabled()) { bot.wantFire = false; return; }
  const now = S.time, D = bot.diff;
  bot.hasLook = false; bot.wantFire = false; bot.aimRaised = 0.8; bot.wantSpeed = 0;
  updatePerception(bot, dt, S);
  let e = bot.target;
  if (e && !e.alive) { bot.target = null; e = null; }
  const seen = !!e && now - bot.targetSeenT < 0.55;
  const dist = seen ? distTo(bot, e) : 999;
  if (seen) {
    aimAt(bot, e, dist);
    bot.wantFire = true;
    bot.trackT += dt;
    // bearing of the target relative to the vehicle: out of the seat's arc -> cannot aim there
    const bearing = Math.atan2(-(e.position.x - bot.position.x), -(e.position.z - bot.position.z));
    const rel = wrap(bearing - v.yaw);
    if (Math.abs(rel) > ARC[role]) bot.hasLook = false;
  } else {
    bot.trackT = 0;
    if (bot.reloadT <= 0 && bot.mags[bot.weapon] < WEAPONS[bot.weapon].mag * 0.5) bot.startReload();
  }
  if (bot.hasLook) {
    bot.turn(dt);
    const rel = wrap(bot.yaw - v.yaw);                    // clamp into the arc
    if (Math.abs(rel) > ARC[role]) bot.yaw = v.yaw + Math.sign(rel) * ARC[role];
  } else {
    bot.yaw += wrap(v.yaw - bot.yaw) * Math.min(1, dt * 6);
    bot.pitch += (0 - bot.pitch) * Math.min(1, dt * 6);
    bot.turnErr = 1;
  }
  updateBias(bot, dt);
  if (!bot.wantFire || !bot.hasLook || !bot.alive) return;
  if (now < bot.fireAfter || !bot.canFire()) return;
  const range = Math.min(D.viewDist * 0.9, WEAPONS[bot.weapon].range * 0.6, 70);
  if (dist > range) return;
  const sigma = (bot.sigma || 0.03) * (1.5 + Math.min(1, Math.abs(v.speed || 0) / 14));   // a bouncing seat is a poor firing platform
  if (bot.turnErr > 0.03 + 1.0 / Math.max(dist, 6) + 0.5 * sigma) return;
  if (now > bot.losCheckT) {
    bot.losCheckT = now + 0.12;
    bot.eyePosition(_from);
    _to.set(bot.lookX, bot.lookY, bot.lookZ);
    bot.losOk = S.ctx.physics.lineOfSight(_from, _to, notOwn(v));
  }
  if (!bot.losOk) return;
  if (bot.burstPause > 0) { bot.burstPause -= dt; return; }
  if (bot.burstLeft <= 0) bot.burstLeft = WEAPONS[bot.weapon].auto ? Math.max(2, Math.round(D.burst * (0.5 + Math.random() * 0.6))) : 1;
  bot.body.update(dt, bot, S.camPos);                     // muzzle position of the (hidden) figure
  bot.body.tag && (bot.body.tag.visible = false);
  bot.fire(sigma);
  bot.burstLeft--;
  if (bot.burstLeft <= 0) bot.burstPause = (0.2 + (1 - D.accuracy) * 0.8) * (0.7 + Math.random() * 0.6);
}
