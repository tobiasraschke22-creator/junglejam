// Career save: lifetime totals, today's challenges and earned badges, in localStorage 'js-settings' field `career`
// (merge-writes through progress.js, so no other field is touched). Old saves have no field: everything starts empty.
import { readSave, writeSave } from '../progress.js';

/** Lifetime counters (value = sum, except bestStreak = maximum). */
export const TOTALS = ['kills', 'deaths', 'headshots', 'shots', 'hits', 'vehicles', 'buildings', 'flags', 'revives', 'wins', 'matches',
  'melee', 'explosive', 'longshot', 'sidearm', 'precision', 'driven', 'damage', 'headKills', 'bestStreak', 'daily', 'positiveKd'];

let cache = null, dirty = false, timer = 0;
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const num = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

function normalize(raw) {
  const r = obj(raw), t = obj(r.totals), d = obj(r.daily);
  const totals = {};
  for (const k of TOTALS) totals[k] = num(t[k]);
  const prog = {}, done = {};
  for (const [k, v] of Object.entries(obj(d.prog))) prog[k] = num(v);
  for (const [k, v] of Object.entries(obj(d.done))) if (v) done[k] = true;
  const badges = {};
  for (const [k, v] of Object.entries(obj(r.badges))) if (v) badges[k] = typeof v === 'string' ? v : '1';
  return { totals, daily: { date: typeof d.date === 'string' ? d.date : '', ids: Array.isArray(d.ids) ? d.ids.filter((x) => typeof x === 'string') : [], prog, done }, badges };
}

export function career() {
  if (!cache) cache = normalize(readSave().career);
  return cache;
}

/** Write pending changes now (also after a second and on page leave). */
export function flushCareer() {
  clearTimeout(timer); timer = 0;
  if (!dirty || !cache) return;
  dirty = false;
  writeSave({ career: cache });
}
export function saveCareer() {
  dirty = true;
  if (!timer) timer = setTimeout(flushCareer, 1000);
}
if (typeof addEventListener === 'function') { addEventListener('pagehide', flushCareer); addEventListener('visibilitychange', () => { if (document.hidden) flushCareer(); }); }
