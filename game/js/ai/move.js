// Movement intents for bots: path following and look helpers.
import { PLAYER } from '../config.js';

export const WALK = PLAYER.walkSpeed;
export const SPRINT = PLAYER.sprintSpeed;
export const CROUCH = PLAYER.crouchSpeed;

/**
 * Walk toward (x,z) along an A* path (requested lazily). Returns true when arrived.
 * Sets bot.wantX/wantZ/wantSpeed. bot.pathFail is set when no path exists.
 */
export function navTo(bot, x, z, speed, S, arriveR = 1.6, moving = false, y = undefined) {
  const px = bot.position.x, pz = bot.position.z;
  const dx = x - px, dz = z - pz;
  const d = Math.hypot(dx, dz);
  const vertOK = y === undefined || Math.abs(bot.position.y - y) < 2.2;
  if (d < arriveR && vertOK) { bot.path = null; bot.hasGoal = false; return true; }
  const nav = S.nav;
  if (!nav.built) { setWant(bot, dx / d, dz / d, speed); return false; }

  const ddx = x - bot.reqX, ddz = z - bot.reqZ;
  const changed = !bot.hasGoal || ddx * ddx + ddz * ddz > (moving ? 25 : 4) || (y !== undefined && (bot.reqY === undefined || Math.abs(y - bot.reqY) > 1.5));
  const needNew = changed || bot.replan || (!bot.path && !bot.pathQueued && !bot.pathFail && S.time - bot.lastPathReq > 1.5);
  if (needNew && S.time - bot.lastPathReq > 0.3 && !bot.pathQueued) {
    S.paths.request(bot, x, z, y);
    bot.reqX = x; bot.reqZ = z; bot.reqY = y; bot.hasGoal = true; bot.replan = false; bot.pathFail = false;
    bot.lastPathReq = S.time;
  }
  const p = bot.path;
  if (p) {
    let idx = bot.pathIdx;
    const n = p.length >> 1;
    while (idx < n) {
      const nx = p[idx * 2] - px, nz = p[idx * 2 + 1] - pz;
      const reach = (p.reach && p.reach[idx]) || (idx === n - 1 ? 0.9 : 1.4);       // p.reach / p.vtol (per node, optional): tower stairs must really be climbed
      if (nx * nx + nz * nz < reach * reach && Math.abs(p.h[idx] - bot.position.y) < ((p.vtol && p.vtol[idx]) || 1.5)) idx++;
      else break;
    }
    bot.pathIdx = idx;
    if (p.macroAt && idx >= p.macroAt && !bot.pathQueued && S.time - bot.lastPathReq > 1) bot.replan = true;   // Ende des feinen Teils eines Makro-Wegs (ai/nav-tiles.js): neu planen
    if (idx >= n) {
      if ((d < 3.5 && vertOK) || bot.pathPartial) { bot.path = null; bot.hasGoal = false; return true; }
      bot.path = null; bot.hasGoal = false;               // ended short of goal -> replan next frame
      bot.wantSpeed = 0;
      return false;
    }
    const nx = p[idx * 2] - px, nz = p[idx * 2 + 1] - pz;
    const nl = Math.hypot(nx, nz) || 1;
    setWant(bot, nx / nl, nz / nl, speed);
    return false;
  }
  // waiting for a path: creep straight toward the goal only if very close
  if (d < 6 && !bot.pathFail) setWant(bot, dx / d, dz / d, speed * 0.6);
  else bot.wantSpeed = 0;
  return false;
}

export function setWant(bot, x, z, speed) {
  bot.wantX = x; bot.wantZ = z; bot.wantSpeed = speed;
}

export function lookAtPoint(bot, x, y, z) {
  bot.hasLook = true; bot.lookX = x; bot.lookY = y; bot.lookZ = z;
}

/** Look along a yaw angle (0 = -z) at eye level. */
export function lookYaw(bot, yaw, dist = 20) {
  bot.hasLook = true;
  bot.lookX = bot.position.x - Math.sin(yaw) * dist;
  bot.lookZ = bot.position.z - Math.cos(yaw) * dist;
  bot.lookY = bot.position.y + bot.height - 0.2;
}
