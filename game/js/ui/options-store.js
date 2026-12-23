// Options state (weather, time of day, sensitivity, graphics, key bindings) and its persistence.
// Everything lives in localStorage 'js-settings' next to the main-menu fields; every write merges into the saved object,
// so nothing else in it is lost and old saves (without the new fields) load with defaults.
// URL parameters (q, w, tod, s) still win over saved values for the session, as before.
import { defaultBindings, normalizeBindings } from '../input/bindings.js';
import { PARAM, DEFAULTS, setBotVehicles, setAttachmentChoice } from '../settings.js';
import { normalizeGfx, presetValues } from '../render/custom-quality.js';
import { PROFILES, validTune } from '../render/tune-core.js';
import { TEAM_COLORS, TEXT_SIZES, applyReadability } from '../core/readability.js';
import { setLevels, setVoiceEnabled } from '../audio/levels.js';
import { setBaseFov } from '../weapons/player-consts.js';
import { setMouseInvertY } from '../input/mouse-prefs.js';

const KEY = 'js-settings';
const params = new URLSearchParams(location.search);
const WEATHER = ['random', 'clear', 'rain'];
const TIMES = ['day', 'dusk', 'night', 'cycle'];
const QUALITIES = ['auto', 'low', 'medium', 'high', 'ultra', 'custom', 'tuned'];

/** Einfache Auswahlfelder: Name -> [Standard, erlaubte Werte]. Alte Spielstände ohne das Feld bekommen den Standard. */
const CHOICES = {
  killCam: [true, [true, false]],
  padAssist: [true, [true, false]], padRumble: [true, [true, false]],
  textSize: ['normal', Object.keys(TEXT_SIZES)],
  teamColors: ['standard', Object.keys(TEAM_COLORS)],
};

export const opts = {
  weather: 'random', timeOfDay: 'day', sensitivity: 1, quality: 'auto',
  gfx: { ...presetValues('medium') }, volMaster: 1, volSfx: 1, volAmb: 1, volMusic: 0.5, padSens: 1, fov: 75, invertY: false, keys: defaultBindings(), botVehicles: DEFAULTS.botVehicles, attachments: {}, voice: true,
  tune: null, tuneProfile: 'balanced',   // Einmessen (app/tune-run.js): Messwerte dieses Geräts und gewähltes Ziel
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

/** Volume and field of view act at once (no match restart). */
function applyLiveOptions() {
  setLevels({ master: opts.volMaster, sfx: opts.volSfx, amb: opts.volAmb });
  setBaseFov(opts.fov);
  setMouseInvertY(opts.invertY);
  applyReadability(opts);
}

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
  opts.tune = validTune(saved.tune);
  opts.tuneProfile = oneOf(saved.tuneProfile, Object.keys(PROFILES), 'balanced');
  const num = (v, lo, hi, def) => (typeof v === 'number' && v >= lo && v <= hi ? v : def);   // old saves: defaults
  opts.volMaster = num(saved.volMaster, 0, 1, 1); opts.volSfx = num(saved.volSfx, 0, 1, 1); opts.volAmb = num(saved.volAmb, 0, 1, 1);
  opts.volMusic = num(saved.volMusic, 0, 1, 0.5);   // music: applied at game start (main.js), old saves: 0.5
  opts.fov = num(saved.fov, 70, 110, 75);
  opts.padSens = num(saved.padSens, 0.4, 2.2, 1);
  opts.invertY = saved.invertY === true;   // old saves: off
  for (const [k, [def, list]] of Object.entries(CHOICES)) opts[k] = oneOf(saved[k], list, def);
  applyLiveOptions();
  opts.keys = normalizeBindings(saved.keys);   // keys always come from the saved settings
  const bv = params.has(PARAM.botVehicles) ? params.get(PARAM.botVehicles) !== '0' : saved.botVehicles;
  opts.botVehicles = typeof bv === 'boolean' ? bv : DEFAULTS.botVehicles;   // old saves: default
  setBotVehicles(opts.botVehicles);
  opts.voice = typeof saved.voice === 'boolean' ? saved.voice : true;   // old saves: on
  setVoiceEnabled(opts.voice);
  // weapon attachments: kept as saved (cleaned only when used, so locked / unknown entries never vanish); old saves: none
  opts.attachments = saved.attachments && typeof saved.attachments === 'object' && !Array.isArray(saved.attachments) ? saved.attachments : {};
  setAttachmentChoice(opts.attachments);
}

/** Save the options (merge). Weather 'random' is stored as "no field", like the main menu always did. */
export function saveOptions() {
  writeStored({
    weather: opts.weather === 'random' ? undefined : opts.weather, timeOfDay: opts.timeOfDay, sensitivity: opts.sensitivity,
    quality: opts.quality, tuneProfile: opts.tuneProfile, gfx: opts.gfx, keys: opts.keys, volMaster: opts.volMaster, volSfx: opts.volSfx, volAmb: opts.volAmb, volMusic: opts.volMusic, padSens: opts.padSens, fov: opts.fov, invertY: opts.invertY, botVehicles: opts.botVehicles, attachments: opts.attachments, voice: opts.voice,
    ...Object.fromEntries(Object.keys(CHOICES).map((k) => [k, opts[k]])),
  });
  setBotVehicles(opts.botVehicles);
  setVoiceEnabled(opts.voice);
  setAttachmentChoice(opts.attachments);
  applyLiveOptions();
}

loadOptions();
