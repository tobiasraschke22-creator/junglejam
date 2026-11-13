// Options tab "Ausrüstung": only a pointer. Weapons and gadgets are chosen on the class selection screen (classes/loadout-ui.js).
import { level, kills, killsToNext, MAX_LEVEL } from '../progress.js';
import { el } from './options-ui.js';

/** Build the tab into `root`. */
export function buildLoadout(root) {
  const lv = level();
  root.appendChild(el('div', 'opt-h', 'Stufe ' + lv + (lv >= MAX_LEVEL ? ' (Höchststufe)' : '')));
  root.appendChild(el('p', 'opt-note', kills() + ' Abschüsse' + (lv < MAX_LEVEL ? ', noch ' + killsToNext() + ' bis Stufe ' + (lv + 1) : '') + '.'));
  root.appendChild(el('p', 'opt-note', 'Ausrüstung (Waffen und Gadgets) wird bei der Klassenwahl gewählt. Aufsätze wählst du im Tab „Aufsätze“.'));
}
