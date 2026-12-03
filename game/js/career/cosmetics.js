// Cosmetics (rewards of the career): weapon camos, name-tag titles and badge frames. Unlocked by rank or earned badges (= challenges).
// Save: 'js-settings' field `cosmetics` { camo (global id), camoW { weaponId: id|'none' }, title, frame, seen { id: true } }. Old saves: nothing chosen = no camo.
import { readSave, writeSave, rank } from '../progress.js';
import { hasBadge, BADGES } from './badges.js';

// req: { rank } or { badge: badgeId }. 'pat' = pattern for weapons/camo-tex.js.
export const CAMOS = [
  { id: 'woodland', name: 'Wald', pat: 'woodland', req: { rank: 2 } },
  { id: 'desert', name: 'Wüste', pat: 'desert', req: { rank: 4 } },
  { id: 'urban', name: 'Stadtgrau', pat: 'urban', req: { rank: 6 } },
  { id: 'tiger', name: 'Tigerstreifen', pat: 'tiger', req: { badge: 'k100' } },
  { id: 'digital', name: 'Digital', pat: 'digital', req: { badge: 'h50' } },
  { id: 'gold', name: 'Gold', pat: 'gold', req: { badge: 'k500' } },
];
export const TITLES = [
  { id: 'recruit', name: 'Frischling', req: { rank: 1 } },
  { id: 'hunter', name: 'Dschungeljäger', req: { rank: 7 } },
  { id: 'sniper', name: 'Scharfschütze', req: { badge: 'h50' } },
  { id: 'savior', name: 'Lebensretter', req: { badge: 'r25' } },
  { id: 'conqueror', name: 'Eroberer', req: { badge: 'f25' } },
  { id: 'champion', name: 'Champion', req: { badge: 'w50' } },
  { id: 'legend', name: 'Legende', req: { rank: 20 } },
];
// colour = frame colour around the rank badge
export const FRAMES = [
  { id: 'none', name: 'Kein Rahmen', req: { rank: 1 }, color: '' },
  { id: 'bronze', name: 'Bronze', req: { rank: 3 }, color: '#c27a3a' },
  { id: 'silver', name: 'Silber', req: { rank: 8 }, color: '#c9d1d8' },
  { id: 'gold', name: 'Gold', req: { rank: 13 }, color: '#f2c14e' },
  { id: 'flame', name: 'Flamme', req: { badge: 's10' }, color: '#ff6a2e' },
  { id: 'diamond', name: 'Diamant', req: { rank: 18 }, color: '#7fe8ff' },
];
const ALL = [['camo', CAMOS], ['title', TITLES], ['frame', FRAMES]];

/** True when the requirement is met. */
export function unlocked(item) {
  const r = item.req;
  return r.badge ? hasBadge(r.badge) : rank() >= r.rank;
}
/** Short text what is needed ("Rang 6" / "Abzeichen: Hundertschaft"). */
export function reqText(item) {
  const r = item.req;
  return r.badge ? 'Abzeichen: ' + (BADGES.find((b) => b.id === r.badge)?.name || r.badge) : 'Rang ' + r.rank;
}

let cache = null, version = 1;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const str = (v) => (typeof v === 'string' ? v : '');
function load() {
  if (cache) return cache;
  const r = obj(readSave().cosmetics), w = {}, seen = {};
  for (const [k, v] of Object.entries(obj(r.camoW))) if (typeof v === 'string') w[k] = v;
  for (const [k, v] of Object.entries(obj(r.seen))) if (v) seen[k] = true;
  cache = { camo: str(r.camo), camoW: w, title: str(r.title), frame: str(r.frame), seen };
  return cache;
}
function save() { version++; writeSave({ cosmetics: cache }); }

/** Counter that rises with every change (viewmodel re-applies the camo). */
export const cosmeticsVersion = () => version;
export const choice = () => load();
const find = (list, id) => list.find((x) => x.id === id);

/** Camo definition for a weapon (own choice, else global, else none) or null. Locked choices are ignored. */
export function camoFor(weaponId) {
  const c = load(), id = Object.prototype.hasOwnProperty.call(c.camoW, weaponId) ? c.camoW[weaponId] : c.camo;
  const d = find(CAMOS, id);
  return d && unlocked(d) ? d : null;
}
/** weaponId null = global. id '' / 'none' = no camo. */
export function setCamo(weaponId, id) {
  const c = load();
  if (weaponId) c.camoW[weaponId] = id || 'none'; else c.camo = id || '';
  save();
}
export function clearWeaponCamo(weaponId) { delete load().camoW[weaponId]; save(); }
export function setTitle(id) { load().title = id; save(); }
export function setFrame(id) { load().frame = id; save(); }
export const currentTitle = () => { const d = find(TITLES, load().title); return d && unlocked(d) ? d : null; };
export const currentFrame = () => { const d = find(FRAMES, load().frame); return d && unlocked(d) && d.color ? d : null; };

/** Toast for every newly unlocked item (first call of an old save reports everything that is already open once). */
export function checkCosmetics(toast) {
  const c = load();
  let n = 0;
  for (const [kind, list] of ALL) for (const d of list) {
    if (c.seen[kind + ':' + d.id] || !unlocked(d)) continue;
    c.seen[kind + ':' + d.id] = true; n++;
    if (kind === 'frame' && d.id === 'none') continue;
    toast(`Freigeschaltet: ${kind === 'camo' ? 'Tarnung' : kind === 'title' ? 'Titel' : 'Rahmen'} ${d.name}`, 'badge', 'Karriere-Tab, Bereich Kosmetik');
  }
  if (n) writeSave({ cosmetics: c });
}
