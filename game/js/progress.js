// Player progress: level from kills (saved in localStorage 'js-settings', field `progress`) and the chosen class loadout
// (field `loadout` { classId: [primary, secondary] }) and the chosen gadget per class (field `gadgets` { classId: gadgetId }). Own tiny read/merge/write: every other field of the save stays untouched.
// Old saves have neither field: level 1 (saves that already had attachments start at level 5 so nothing they set up is locked).
const KEY = 'js-settings';
/** Kills needed for level 1, 2, 3 ... (last entry = max level). */
export const LEVEL_KILLS = [0, 5, 15, 30, 50, 80, 120, 170];
export const MAX_LEVEL = LEVEL_KILLS.length;

const read = () => {
  try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; }
};
const write = (patch) => {
  try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...patch })); } catch (e) { /* the game works without saving */ }
};

let cache = null;
function load() {
  if (cache) return cache;
  const s = read(), p = s.progress;
  let kills = p && Number.isFinite(p.kills) && p.kills >= 0 ? Math.floor(p.kills) : 0;
  if (!p && s.attachments && Object.keys(s.attachments).length) kills = LEVEL_KILLS[4];   // old save with attachments
  const lo = s.loadout && typeof s.loadout === 'object' && !Array.isArray(s.loadout) ? s.loadout : {};
  const ga = s.gadgets && typeof s.gadgets === 'object' && !Array.isArray(s.gadgets) ? s.gadgets : {};
  cache = { kills, loadout: lo, gadgets: ga };
  return cache;
}

export const kills = () => load().kills;
export function levelOf(k) { let l = 1; for (let i = 1; i < MAX_LEVEL; i++) if (k >= LEVEL_KILLS[i]) l = i + 1; return l; }
export const level = () => levelOf(load().kills);
/** Kills still missing for the next level (0 at max level). */
export const killsToNext = () => (level() >= MAX_LEVEL ? 0 : LEVEL_KILLS[level()] - load().kills);

/** Count a kill of the player; returns the new level when it just went up, else 0. */
export function addKill() {
  const c = load(), before = levelOf(c.kills);
  c.kills++;
  write({ progress: { kills: c.kills } });
  const after = levelOf(c.kills);
  return after > before ? after : 0;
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
