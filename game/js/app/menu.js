// Main-menu settings: fill the menu from URL + save, read one settings object per match, URL fallback for reloads.
// Main-menu fields live in the (hidden) selects; weather, time of day, sensitivity, graphics and keys live in the
// options screen (ui/options-store.js `opts`, saved immediately). Both end up in one settings object per match.
import { opts } from '../ui/options-store.js';
import { STORAGE_KEY, PARAM, DEFAULTS, params, TEST, BIGTEST } from '../settings.js';
import { frontlineTeamSize } from '../gameplay/frontline-rules.js';
import { FRONTLINE_MAPS, FRONTLINE_DEFAULT_MAP, FRONTLINE_ONLY } from '../maps/frontline-maps.js';

const $ = (id) => document.getElementById(id);

export function readSettings() {
  const mode = $('opt-mode').value, size = parseInt($('opt-teamsize').value, 10);
  return {
    difficulty: $('opt-difficulty').value,
    teamSize: mode === 'frontlinie' ? frontlineTeamSize(size, $('opt-map').value) : size,   // Frontlinie: 8 bis 32, sonst 16
    quality: opts.quality,
    gfx: { ...opts.gfx },
    sensitivity: opts.sensitivity,
    weather: opts.weather === 'random' ? undefined : opts.weather,
    mode,
    timeOfDay: opts.timeOfDay,
    map: $('opt-map').value,
    realism: $('opt-realism').value,
    keys: opts.keys,   // same object as in the options screen: changes in the pause menu act at once
  };
}

export function applyParamsToMenu() {
  const map = { difficulty: 'opt-difficulty', teamSize: 'opt-teamsize', mode: 'opt-mode', map: 'opt-map', realism: 'opt-realism' };
  let saved;
  try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch {}
  for (const [field, id] of Object.entries(map)) {
    const select = $(id);
    const valid = value => Array.from(select.options).some(option => option.value === String(value));
    // Partial saves (e.g. audio only) must never clear a select or override a launch parameter.
    const requested = params.get(PARAM[field]);
    if (BIGTEST && field === 'teamSize' && +requested > 0 && !valid(requested)) select.add(new Option(requested + ' gegen ' + requested, requested));   // Testschalter bigtest
    if (BIGTEST && field === 'map' && requested === 'bigtest' && !valid(requested)) select.add(new Option('Testkarte 3 km', requested));   // Testkarte bigtest (Bauplan 19 E3)
    if (requested !== null && valid(requested)) select.value = requested;
    else if (saved?.[field] != null && valid(saved[field])) select.value = String(saved[field]);
  }
  // Frontlinie gibt es nur auf den Karten der Liste (maps/frontline-maps.js) und frontline-nord nur dort: Auswahl korrigieren, Speicher bleibt unberührt
  const fl = $('opt-mode').value === 'frontlinie', mapSel = $('opt-map');
  if (fl && !FRONTLINE_MAPS[mapSel.value]) mapSel.value = FRONTLINE_DEFAULT_MAP;
  else if (!fl && FRONTLINE_ONLY.includes(mapSel.value)) mapSel.value = DEFAULTS.map;
}

/** Fallback when sessionStorage is unavailable: options travel in the URL (saved ones come from localStorage). */
export function settingsQuery(s, autostart) {
  const P = PARAM;
  const q = new URLSearchParams({ [P.difficulty]: s.difficulty, [P.teamSize]: s.teamSize, [P.quality]: s.quality, [P.sensitivity]: s.sensitivity });
  if (s.weather) q.set(P.weather, s.weather);
  if (s.mode) q.set(P.mode, s.mode);
  if (s.timeOfDay) q.set(P.timeOfDay, s.timeOfDay);
  if (s.map) q.set(P.map, s.map);
  if (s.realism && s.realism !== DEFAULTS.realism) q.set(P.realism, s.realism);
  if (autostart) q.set(P.autostart, '1');
  if (TEST) q.set(P.test, '1');
  return '?' + q.toString();
}
