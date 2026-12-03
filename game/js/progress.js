// Player progress (saved in localStorage 'js-settings', field `progress` { kills, xp }): experience -> rank (career/ranks.js) -> unlock level 1-8,
// the chosen class loadout (field `loadout` { classId: [primary, secondary] }) and the chosen gadget per class (field `gadgets` { classId: gadgetId }).
// Own tiny read/merge/write: every other field of the save stays untouched.
// Old saves have only `kills` (xp = kills x 100, so the old level is kept) or no field (saves that already had attachments start like level 5).
import { LEVEL_RANK, rankOf, levelOfRank, rankXp, migrateXp } from './career/ranks.js';

const KEY = 'js-settings';
const LEGACY_KILLS = [0, 5, 15, 30, 50, 80, 120, 170];   // old level thresholds (kills)
const XP_PER_LEGACY_KILL = 100;
const XP_CURVE = 2;   // version of the experience curve stored in progress.v (2 = career/ranks.js since the smoothing)
export const MAX_LEVEL = LEVEL_RANK.length;

const read = () => {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
};
const write = (patch) => {
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch })); } catch (e) { /* the game works without saving */ }
};
/** Fresh copy of the whole save / merge a patch into it (also used by career/store.js; other fields stay untouched). */
export const readSave = read;
export const writeSave = write;

let cache = null, dirty = false, timer = 0;
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function load() {
  if (cache) return cache;
  const s = read(), p = s.progress;
  let kills = p && Number.isFinite(p.kills) && p.kills >= 0 ? Math.floor(p.kills) : 0;
  let xp = p && Number.isFinite(p.xp) && p.xp >= 0 ? Math.floor(p.xp) : kills * XP_PER_LEGACY_KILL;
  if (!p && s.attachments && Object.keys(s.attachments).length) { kills = LEGACY_KILLS[4]; xp = kills * XP_PER_LEGACY_KILL; }   // old save with attachments
  cache = { kills, xp, loadout: isObj(s.loadout) ? s.loadout : {}, gadgets: isObj(s.gadgets) ? s.gadgets : {} };
  if (!p || p.v !== XP_CURVE) {   // curve v1 -> v2 (career/ranks.js): same rank and share inside it, so the unlock level stays
    cache.xp = migrateXp(xp); dirty = true;
    if (!timer) timer = setTimeout(flush, 1000);
  }
  return cache;
}

/** Write pending experience now (also on page leave and every second after a change). */
export function flush() {
  clearTimeout(timer); timer = 0;
  if (!dirty || !cache) return;
  dirty = false;
  write({ progress: { kills: cache.kills, xp: cache.xp, v: XP_CURVE } });
}
if (typeof addEventListener === 'function') { addEventListener('pagehide', flush); addEventListener('visibilitychange', () => { if (document.hidden) flush(); }); }

export const kills = () => load().kills;
export const xp = () => load().xp;
export const rank = () => rankOf(load().xp);
export const level = () => levelOfRank(rank());
/** Experience still missing for the next unlock level (0 at max level). */
export const xpToNextLevel = () => (level() >= MAX_LEVEL ? 0 : Math.max(0, rankXp(LEVEL_RANK[level()]) - load().xp));

/** Add experience (and finished kills); returns { rank, level } = the new value when it just went up, else 0. */
export function addXp(amount, killCount = 0) {
  const c = load(), r0 = rankOf(c.xp), l0 = levelOfRank(r0);
  c.xp += Math.max(0, Math.floor(amount)); c.kills += killCount;
  dirty = true;
  if (!timer) timer = setTimeout(flush, 1000);
  const r1 = rankOf(c.xp), l1 = levelOfRank(r1);
  return { rank: r1 > r0 ? r1 : 0, level: l1 > l0 ? l1 : 0 };
}

/** Saved loadout choice of a class ([primary, secondary] ids or undefined). Not validated here (see weapons/unlocks.js). */
export const loadoutChoice = (cls) => { const v = load().loadout[cls]; return Array.isArray(v) ? v : undefined; };
export function setLoadoutChoice(cls, list) {
  const c = load();
  c.loadout = { ...c.loadout, [cls]: list };
  write({ loadout: c.loadout });
}

/** Saved gadget choice of a class (gadget id or undefined). Not validated here (see classes/gadgets/registry.js). Old saves: no field. */
export const gadgetChoice = (cls) => { const v = load().gadgets[cls]; return typeof v === 'string' ? v : undefined; };
export function setGadgetChoice(cls, id) {
  const c = load();
  c.gadgets = { ...c.gadgets, [cls]: id };
  write({ gadgets: c.gadgets });
}

