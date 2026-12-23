// Settings in one place: storage keys, URL parameter names and the default values of the settings object
// (ctx.settings, saved in localStorage STORAGE_KEY). Tunable game numbers live in config.js.
// Old saves stay valid: every field that is missing in a save falls back to DEFAULTS.

/** Shown in the menu and in the performance report; must match desktop/package.json (checked by game/tools/bench-test.mjs). */
export const VERSION = '1.19.0';
/** localStorage: all saved settings (main menu + options screen + key bindings), merged on every write. */
export const STORAGE_KEY = 'js-settings';
/** localStorage: class chosen last (assault / medic / engineer / recon). */
export const CLASS_KEY = 'js-class';
/** sessionStorage: "start the next match at once" flag for Nochmal / page reloads. */
export const AUTOSTART_KEY = 'js-autostart';

/** URL parameter names (tests and the reload fallback). */
export const PARAM = {
  difficulty: 'd', teamSize: 't', mode: 'm', map: 'map', realism: 'real',
  quality: 'q', sensitivity: 's', weather: 'w', timeOfDay: 'tod',
  cls: 'cls', autostart: 'autostart', test: 'test', hw: 'hw', botVehicles: 'bv', intro: 'intro',
};

/** Default value of every settings field (also the preselected menu entries in index.html). */
export const DEFAULTS = {
  difficulty: 'medium', teamSize: 5, mode: 'tdm', map: 'jungle', realism: 'off',
  quality: 'auto', sensitivity: 1, weather: 'random', timeOfDay: 'day',
  cls: 'assault', botVehicles: true, attachments: {},
  hideIntro: {},   // { frontlinie?: true, sandbox?: true }: "Nicht mehr zeigen" of the pre-match intro (ui/intro.js); missing = show
};

/** URL parameters of this page load. */
export const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
/** Test mode (?test): exposes window.__game, fast simulate(), logs. */
export const TEST = params.has(PARAM.test);
/** Nur fuer Tests (?test=1&bigtest=1): erlaubt Teamgroessen bis 80 (160 Akteure) auf frontline-nord, Messbasis Bauplan 19 E1. */
export const BIGTEST = TEST && params.has('bigtest');

// Bots may use vehicles (options screen "Bots fahren Fahrzeuge", URL bv=0 switches off). options-store.js keeps it current.
let botVehicles = DEFAULTS.botVehicles;
/** Current value: false = bots never enter, drive, ride or shoot from vehicles. */
export const botVehiclesEnabled = () => botVehicles;
export const setBotVehicles = (on) => { botVehicles = on !== false; };

// Chosen weapon attachments { weaponId: { sight, barrel, mag } } (option ids or null/missing = none). options-store.js keeps it current,
// weapons/attachments.js reads it at every spawn. Old saves have no field: nothing attached.
let attachments = {};
/** Current choice (live object, do not mutate outside options-store.js). */
export const attachmentChoice = () => attachments;
export const setAttachmentChoice = (v) => { attachments = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
