// Options state (weather, time of day, sensitivity, graphics, key bindings) and its persistence.
// Everything lives in localStorage 'js-settings' next to the main-menu fields; every write merges into the saved object,
// so nothing else in it is lost and old saves (without the new fields) load with defaults.
// URL parameters (q, w, tod, s) still win over saved values for the session, as before.
import { defaultBindings, normalizeBindings } from '../input/bindings.js';
import { PARAM, DEFAULTS, setBotVehicles, setAttachmentChoice } from '../settings.js';
import { normalizeGfx, presetValues } from '../render/custom-quality.js';

const KEY = 'js-settings';
const params = new URLSearchParams(location.search);
const WEATHER = ['random', 'clear', 'rain'];
const TIMES = ['day', 'dusk', 'night'];
const QUALITIES = ['auto', 'low', 'medium', 'high', 'ultra', 'custom'];

export const opts = {
  weather: 'random', timeOfDay: 'day', sensitivity: 1, quality: 'auto',
  gfx: { ...presetValues('medium') }, keys: defaultBindings(), botVehicles: DEFAULTS.botVehicles, attachments: {},
};
const listeners = new Set();
/** Called after every change made in the options screen (main.js uses it to update a running game). */
export const onOptionsChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const notifyOptions = () => listeners.forEach((fn) => fn(opts));

export function readStored() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch (e) { return {}; } // storage unavailable or broken JSON
}

/** Merge `patch` into the saved object (undefined removes a field). */
export function writeStored(patch) {
  try {
    const cur = readStored();
    for (const [k, v] of Object.entries(patch)) { if (v === undefined) delete cur[k]; else cur[k] = v; }
    localStorage.setItem(KEY, JSON.stringify(cur));
  } catch (e) { /* ignore: the game works without saving */ }
}

const oneOf = (v, list, def) => (list.includes(v) ? v : def);

/** Fill `opts` from the saved settings and the URL. Saved values are skipped when `d` is in the URL (test runs), like before. */
export function loadOptions() {
  const saved = readStored(), useSaved = !params.has('d');
  const from = (field, pk) => (params.has(pk) ? params.get(pk) : useSaved ? saved[field] : undefined);
  opts.weather = oneOf(params.has('w') ? params.get('w') : useSaved ? (saved.weather || 'random') : 'random', WEATHER, 'random');
  opts.timeOfDay = oneOf(from('timeOfDay', 'tod'), TIMES, 'day');
  const s = parseFloat(from('sensitivity', 's'));
  opts.sensitivity = s >= 0.3 && s <= 2.5 ? s : 1;
  opts.quality = oneOf(from('quality', 'q'), QUALITIES, 'auto');
  opts.gfx = normalizeGfx(saved.gfx);
  opts.keys = normalizeBindings(saved.keys);   // keys always come from the saved settings
  const bv = params.has(PARAM.botVehicles) ? params.get(PARAM.botVehicles) !== '0' : saved.botVehicles;
  opts.botVehicles = typeof bv === 'boolean' ? bv : DEFAULTS.botVehicles;   // old saves: default
  setBotVehicles(opts.botVehicles);
  // weapon attachments: kept as saved (cleaned only when used, so locked / unknown entries never vanish); old saves: none
  opts.attachments = saved.attachments && typeof saved.attachments === 'object' && !Array.isArray(saved.attachments) ? saved.attachments : {};
  setAttachmentChoice(opts.attachments);
}

/** Save the options (merge). Weather 'random' is stored as "no field", like the main menu always did. */
export function saveOptions() {
  writeStored({
    weather: opts.weather === 'random' ? undefined : opts.weather, timeOfDay: opts.timeOfDay, sensitivity: opts.sensitivity,
    quality: opts.quality, gfx: opts.gfx, keys: opts.keys, botVehicles: opts.botVehicles, attachments: opts.attachments,
  });
  setBotVehicles(opts.botVehicles);
  setAttachmentChoice(opts.attachments);
}

loadOptions();
