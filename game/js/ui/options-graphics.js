import {profileKey} from '../render/tablet-profile.js';
// Options, tab "Grafik": quick presets (Auto / Niedrig / Mittel / Hoch / Ultra / Eigene) and five individual controls.
// Changing an individual control switches to "Eigene": fixed values, no adaptation (render/custom-quality.js).
// "Auto" keeps the adaptive logic of render/autoquality.js. Changes apply at the next match start.
import { opts, saveOptions, notifyOptions } from './options-store.js';
import { el, segField } from './options-ui.js';
import { presetValues, normalizeGfx, RES } from '../render/custom-quality.js';
import { tunedChoice } from '../render/quality.js';
import { PROFILES } from '../render/tune-core.js';
import { choiceLine } from '../app/tune-view.js';
import { detectStartPreset } from '../render/hwdetect.js';

const PRESETS = [['auto', 'Auto'], ['low', 'Niedrig'], ['medium', 'Mittel'], ['high', 'Hoch'], ['ultra', 'Ultra'], ['custom', 'Eigene']];
const HINTS = {
  auto: 'Der Computer wählt die Stufe selbst und regelt bei Rucklern nach.',
  low: 'Feste Stufe, wird nicht angepasst.', medium: 'Feste Stufe, wird nicht angepasst.', high: 'Feste Stufe, wird nicht angepasst.',
  ultra: 'Für starke Grafikkarten: weichste Schatten, Umgebungsverdeckung, 4-fache Kantenglättung, größte Sichtweite. Fest, keine Anpassung.',
  tuned: 'Auf dieses Gerät abgestimmt. Regelt die Auflösung in kleinen Schritten nach.',
  custom: 'Deine eigenen Werte. Fest, keine Anpassung.',
};

let detected = null;
function detectedKey() { // start preset of the "Auto" setting (throw-away GL context, once)
  if (!detected) { try { detected = detectStartPreset().key; } catch (e) { detected = 'medium'; } }
  return detected;
}

/** Values the five controls show: the custom values, or the values of the chosen preset. */
function shown() {
  if (opts.quality === 'tuned') { const c = tunedChoice(opts.tune, opts.tuneProfile); return c ? { ...presetValues(c.tier), shadows: c.shadows, post: c.post } : presetValues(detectedKey()); }
  return opts.quality === 'custom' ? normalizeGfx(opts.gfx) : presetValues(opts.quality === 'auto' ? detectedKey() : opts.quality);
}

export function buildGraphics(root, { inGame, redraw }) {
  const commit = () => { saveOptions(); notifyOptions(); redraw(); };
  const cur = shown();
  const setField = (field, value) => { opts.gfx = { ...cur, [field]: value }; opts.quality = 'custom'; commit(); };

  root.appendChild(segField('Voreinstellung', PRESETS, opts.quality, (k) => {
    if (k === 'custom') opts.gfx = normalizeGfx(cur);
    opts.quality = k;
    commit();
  }));
  root.appendChild(el('p', 'opt-note', HINTS[opts.quality] || ''));

  if (window.AndroidBridge && opts.quality === 'auto') {
    root.appendChild(segField('Tablet · Zielbildrate', [['speed','Flüssig · 60'],['balanced','Balance · 45'],['detail','Details · 30']],profileKey(),k=>{
      try { localStorage.setItem('js-tablet-profile',k); } catch { return; }
      redraw();
    }));
    root.appendChild(el('p','opt-note','Ab der nächsten Runde. Die erreichbaren FPS hängen von Karte und Gerät ab.'));
  }
  root.appendChild(el('h3', 'opt-h', 'Auf dein Gerät abgestimmt'));
  if (opts.tune) {
    root.appendChild(segField('Ziel', Object.entries(PROFILES).map(([k, p]) => [k, `${p.name} · ${p.target}`]), opts.quality === 'tuned' ? opts.tuneProfile : null, (k) => { opts.tuneProfile = k; opts.quality = 'tuned'; commit(); }));
    root.appendChild(el('p', 'opt-note', opts.quality === 'tuned' ? choiceLine(opts.tune, opts.tuneProfile) : `Gemessen am ${opts.tune.date}. Zum Einschalten ein Ziel wählen.`));
  } else root.appendChild(el('p', 'opt-note', 'Einmal messen, dann stellt sich die Grafik passend ein: mehr Bildrate, ausgewogen oder schönere Grafik.'));
  if (!inGame) {
    const b = el('button', '', opts.tune ? 'NEU EINMESSEN' : 'GRAFIK EINMESSEN · 3 MINUTEN');
    b.type = 'button'; b.id = 'opt-tune';
    b.addEventListener('click', () => { document.getElementById('opt-back').click(); document.getElementById('btn-tune').click(); });
    root.appendChild(b);
  }
  root.appendChild(el('h3', 'opt-h', 'Einzeln einstellen'));
  const grid = el('div', 'opt-grid');
  grid.appendChild(segField('Schatten', [[false, 'Aus'], [true, 'An']], cur.shadows, (v) => setField('shadows', v)));
  grid.appendChild(segField('Nachbearbeitung', [[false, 'Aus'], [true, 'An']], cur.post, (v) => setField('post', v)));
  grid.appendChild(segField('Sichtweite', [['short', 'Kurz'], ['normal', 'Normal'], ['far', 'Weit']], cur.view, (v) => setField('view', v)));
  grid.appendChild(segField('Pflanzen', [['few', 'Wenig'], ['normal', 'Normal'], ['many', 'Viel']], cur.veg, (v) => setField('veg', v)));
  grid.appendChild(segField('Auflösung', RES.map((r) => [r, r + ' %']), cur.res, (v) => setField('res', v)));
  root.appendChild(grid);
  root.appendChild(el('p', 'opt-note', 'Wer hier etwas ändert, schaltet die Voreinstellung auf „Eigene“. Nachbearbeitung: Leuchteffekt und Farbkorrektur.'));
  if (inGame) root.appendChild(el('p', 'opt-note warn', 'Grafik-Änderungen gelten ab dem nächsten Spielstart (Hauptmenü oder „Nochmal“).'));
}
