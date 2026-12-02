// Options tab "Ausrüstung": only a pointer. Weapons and gadgets are chosen on the class selection screen (classes/loadout-ui.js).
import { level, kills, xp, xpToNextLevel, MAX_LEVEL } from '../progress.js';
import { rankInfo } from '../career/ranks.js';
import { el } from './options-ui.js';

/** Build the tab into `root`. */
export function buildLoadout(root) {
  const lv = level(), r = rankInfo(xp());
  root.appendChild(el('div', 'opt-h', 'Stufe ' + lv + (lv >= MAX_LEVEL ? ' (Höchststufe)' : '')));
  root.appendChild(el('p', 'opt-note', 'Rang ' + r.rank + ' · ' + r.name + ', ' + kills() + ' Abschüsse' + (lv < MAX_LEVEL ? ', noch ' + xpToNextLevel() + ' Erfahrung bis Stufe ' + (lv + 1) : '') + '. Die Stufe folgt dem Rang (Tab „Karriere“).'));
  root.appendChild(el('p', 'opt-note', 'Ausrüstung (Waffen und Gadgets) wird bei der Klassenwahl gewählt. Aufsätze wählst du im Tab „Aufsätze“.'));
}
