// Optionen, Reiter „Steuerung“, unterer Teil: Gamepad (Empfindlichkeit, Zielhilfe, Vibration) und seine feste Belegung.
import { opts, saveOptions, notifyOptions } from './options-store.js';
import { el, segField, sliderField } from './options-ui.js';

const LAYOUT = [
  ['Linker Stick', 'Laufen · eindrücken: Sprinten'], ['Rechter Stick', 'Umsehen · eindrücken: Messer'],
  ['LT / RT', 'Zielen / Feuer'], ['LB / RB', 'Granate / Gadget'],
  ['A', 'Springen · im Hubschrauber steigen'], ['B', 'Ducken · lange drücken: Hinlegen'],
  ['X', 'Nachladen · lange drücken: Benutzen, Einsteigen'], ['Y', 'Waffe wechseln · im Fahrzeug: Platz wechseln'],
  ['Kreuz hoch / runter', 'Fähigkeit / Gadget wechseln'], ['Kreuz links / rechts', 'Lampe / Sprengladung, in der Luft Flares'],
  ['Ansicht-Taste', 'Kommandokarte'], ['Menü-Taste', 'Pause'],
];

export function buildPad(root, redraw) {
  const commit = () => { saveOptions(); notifyOptions(); redraw(); };
  root.appendChild(el('h3', 'opt-h', 'Gamepad'));
  root.appendChild(el('p', 'opt-note', 'Einfach anschließen und einen Knopf drücken. Auch die Menüs lassen sich damit bedienen: Steuerkreuz wählt, A bestätigt, B geht zurück. Die Draufsicht als Kommandant braucht Maus oder Finger.'));
  const grid = el('div', 'opt-grid');
  grid.appendChild(segField('Zielhilfe', [[true, 'An'], [false, 'Aus']], opts.padAssist, (v) => { opts.padAssist = v; commit(); }));
  grid.appendChild(segField('Vibration', [[true, 'An'], [false, 'Aus']], opts.padRumble, (v) => { opts.padRumble = v; commit(); }));
  root.appendChild(grid);
  root.appendChild(sliderField('Gamepad-Empfindlichkeit', { min: 0.4, max: 2.2, step: 0.1, fmt: (v) => v.toFixed(1) }, () => opts.padSens, (v) => { opts.padSens = v; saveOptions(); notifyOptions(); }));
  const list = el('div', 'keys-sec pad-list');
  for (const [k, t] of LAYOUT) { const r = el('div', 'key-row'); r.append(el('span', 'kl', k), el('span', 'pad-does', t)); list.appendChild(r); }
  root.appendChild(list);
}
