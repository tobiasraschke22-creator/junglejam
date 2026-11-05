// Free paths (Ausbaustufe 9 E4): a bot may leave the route network for a nearby free point (cover / attack point).
// The local path comes from the normal nav grid (navTo). Guards: the point must be dry ground inside the map, closer than
// FREE_LIMIT, and the planned path may not be a long detour, end partial or wade through water.
import { MAP } from '../config.js';
import { navTo } from './move.js';

export const FREE_LIMIT = 25;                 // metres from the bot to a free point
const MAX_PATH = FREE_LIMIT * 2;              // longest accepted local path (m)

function pathOk(S, bot, p) {
  if (p.partial) return false;
  let len = 0, x = bot.position.x, z = bot.position.z;
  for (let i = 0; i < p.length; i += 2) {
    len += Math.hypot(p[i] - x, p[i + 1] - z); x = p[i]; z = p[i + 1];
    if (len > MAX_PATH) return false;
    if ((p.h && p.h[i >> 1] < MAP.waterLevel - 0.2) || !S.nav.isSafeAt(x, z, 2)) return false;      // no wading, never off the map
  }
  return true;
}

/** navTo for a free point: refuses (bot.pathFail = true) points that are unsafe or too far, and rejects bad fresh paths. Returns true when arrived. */
export function navToLocal(bot, x, z, speed, S, arriveR = 1.2) {
  const nav = S.nav;
  if (!nav.isSafeAt(x, z, 3) || Math.hypot(x - bot.position.x, z - bot.position.z) > FREE_LIMIT * 1.4) {
    bot.pathFail = true; bot.wantSpeed = 0; return false;
  }
  const done = navTo(bot, x, z, speed, S, arriveR);
  const p = bot.path;
  if (p && p !== bot.localChk) {              // a fresh path was just delivered by the path service: check it once
    bot.localChk = p;
    if (!pathOk(S, bot, p)) { bot.path = null; bot.hasGoal = false; bot.pathFail = true; bot.wantSpeed = 0; return false; }
  }
  return done;
}
