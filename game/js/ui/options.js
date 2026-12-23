import { transfer } from '../career/transfer.js';
// Options screen (main menu and pause menu share it): tabs Grafik / Steuerung / Spiel / Aufsätze / Ausrüstung / Karriere.
// Content: options-graphics.js, options-keys.js; state + saving: options-store.js. Esc or "Zurück" closes it.
import { COMFORT } from '../core/readability.js';
import { opts, saveOptions, notifyOptions, onOptionsChange } from './options-store.js';
import { buildGraphics } from './options-graphics.js';
import { buildKeys, cancelCapture, controlsHint } from './options-keys.js';
import { loadLayoutLabels } from '../input/bindings.js';
import { el, segField, sliderField } from './options-ui.js';
import { buildAttach } from './options-attach.js';
import { buildLoadout } from './options-loadout.js';
import { buildCareer } from '../career/tab.js';

const $ = (id) => document.getElementById(id);
const TABS = [['gfx', 'Grafik'], ['keys', 'Steuerung'], ['game', 'Spiel'], ['att', 'Aufsätze'], ['load', 'Ausrüstung'], ['career', 'Karriere']];
let tab = 'gfx', inGame = false;

function buildGame(root) {
  const commit = () => { saveOptions(); notifyOptions(); redraw(); };
  const grid = el('div', 'opt-grid');
  grid.appendChild(segField('Wetter', [['random', 'Zufall'], ['clear', 'Sonne'], ['rain', 'Gewitter']], opts.weather, (v) => { opts.weather = v; commit(); }));
  grid.appendChild(segField('Tageszeit', [['day', 'Tag'], ['dusk', 'Abend'], ['night', 'Nacht'], ['cycle', 'Wechsel']], opts.timeOfDay, (v) => { opts.timeOfDay = v; commit(); }));
  grid.appendChild(segField('Sprachausgabe', [[true, 'An'], [false, 'Aus']], opts.voice, (v) => { opts.voice = v; commit(); }));
  grid.appendChild(segField('Y-Achse umkehren', [[false, 'Aus'], [true, 'An']], opts.invertY, (v) => { opts.invertY = v; commit(); }));
  grid.appendChild(segField('Bots fahren Fahrzeuge', [[true, 'An'], [false, 'Aus']], opts.botVehicles, (v) => { opts.botVehicles = v; commit(); }));
  grid.appendChild(segField('Todeskamera', [[true, 'An'], [false, 'Aus']], opts.killCam, (v) => { opts.killCam = v; commit(); }));
  root.appendChild(grid);
  root.appendChild(el('h3', 'opt-h', 'Lesbarkeit'));
  const read = el('div', 'opt-grid');
  read.appendChild(segField('Schriftgröße', [['normal', 'Normal'], ['big', 'Groß'], ['huge', 'Sehr groß']], opts.textSize, (v) => { opts.textSize = v; commit(); }));
  read.appendChild(segField('Teamfarben (du / Gegner)', [['standard', 'Blau/Rot'], ['orange', 'Blau/Orange'], ['violet', 'Grün/Violett'], ['yellow', 'Türkis/Gelb']], opts.teamColors, (v) => { opts.teamColors = v; commit(); }));
  for (const [id, name] of [['hit-text', 'Treffertext'], ['steady-view', 'Ruhigere Egoansicht']]) read.appendChild(segField(name, [[true, 'An'], [false, 'Aus']], document.documentElement.classList.contains(id), (v) => { COMFORT.set(id, v); redraw(); }));
  root.appendChild(read);
  if (inGame) root.appendChild(el('p', 'opt-note', 'Soldaten, Fahnen und Fahrzeuge bekommen neue Farben ab dem nächsten Spielstart.'));
  const f = el('label', 'field sens');
  const val = el('span', 'sens-val', opts.sensitivity.toFixed(1));
  f.append(el('span', 'fl', 'Maus-Empfindlichkeit'), val);
  const range = el('input');
  Object.assign(range, { type: 'range', min: '0.3', max: '2.5', step: '0.1', value: String(opts.sensitivity) });
  range.addEventListener('input', () => {
    opts.sensitivity = parseFloat(range.value);
    val.textContent = opts.sensitivity.toFixed(1);
    saveOptions(); notifyOptions(); // no redraw: the slider keeps its grip
  });
  f.appendChild(range);
  root.appendChild(f);
  const live = (key) => (v) => { opts[key] = v; saveOptions(); notifyOptions(); };   // acts at once, saved at once
  const pct = (v) => Math.round(v * 100) + ' %';
  root.appendChild(el('h3', 'opt-h', 'Ton und Sicht'));
  root.appendChild(sliderField('Gesamtlautstärke', { min: 0, max: 1, step: 0.05, fmt: pct }, () => opts.volMaster, live('volMaster')));
  root.appendChild(sliderField('Effekte', { min: 0, max: 1, step: 0.05, fmt: pct }, () => opts.volSfx, live('volSfx')));
  root.appendChild(sliderField('Atmosphäre', { min: 0, max: 1, step: 0.05, fmt: pct }, () => opts.volAmb, live('volAmb')));
  root.appendChild(sliderField('Musik', { min: 0, max: 1, step: 0.05, fmt: pct }, () => opts.volMusic, live('volMusic')));
  root.appendChild(sliderField('Sichtfeld', { min: 70, max: 110, step: 1, fmt: (v) => v + '°' }, () => opts.fov, live('fov')));
  if (inGame) root.appendChild(el('p', 'opt-note warn', 'Wetter und Tageszeit gelten ab dem nächsten Spielstart. Die Empfindlichkeit wirkt sofort.'));
}

function redraw() {
  const body = $('opt-body');
  if (!body) return;
  body.replaceChildren();
  for (const b of $('opt-tabs').children) b.classList.toggle('on', b.dataset.tab === tab);
  if (tab === 'keys') { buildKeys(body, { redraw }); return; }
  const col = el('div', 'opt-narrow');
  body.appendChild(col);
  if (tab === 'gfx') buildGraphics(col, { inGame, redraw });
  else if (tab === 'att') buildAttach(col, { inGame, redraw });
  else if (tab === 'load') buildLoadout(col, { inGame, redraw });
  else if (tab === 'career') { buildCareer(col); if (!inGame) transfer(col); }
  else buildGame(col);
}

function setTab(t) { cancelCapture(); tab = t; redraw(); }

/** Show the screen. `game` = opened from the pause menu (notes: graphics apply at the next match start). */
export function openOptions({ game = false, tab: want } = {}) {
  inGame = game;
  if (TABS.some(([id]) => id === want)) tab = want;
  $('options').classList.remove('hidden');
  redraw();
}

export function closeOptions() {
  cancelCapture();
  $('options').classList.add('hidden');
}

const isOpen = () => !$('options').classList.contains('hidden');

function init() {
  const tabs = $('opt-tabs');
  for (const [id, text] of TABS) {
    const b = el('button', '', text);
    b.type = 'button'; b.dataset.tab = id;
    b.addEventListener('click', () => setTab(id));
    tabs.appendChild(b);
  }
  $('opt-back').addEventListener('click', closeOptions);
  $('btn-options')?.addEventListener('click', () => openOptions());
  $('btn-options-pause')?.addEventListener('click', () => openOptions({ game: true }));
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && isOpen()) { e.preventDefault(); closeOptions(); } });
  const hint = () => { const h = $('controls-hint'); if (h) h.textContent = controlsHint(); };
  onOptionsChange(hint);
  loadLayoutLabels(() => { hint(); if (isOpen()) redraw(); });
  hint();
}
init();

// Test / debug access (same pattern as window.__game)
if (new URLSearchParams(location.search).has('test')) window.__options = { openOptions, closeOptions, opts };
