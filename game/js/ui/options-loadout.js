// Options tab "Ausrüstung": player level (kills) and, per class, the weapon of slot 1 and slot 2. Locked weapons show their level.
// Choice saved by progress.js (localStorage 'js-settings', field `loadout`); applies at the next spawn.
import { WEAPONS } from '../config.js';
import { CLASSES, CLASS_ORDER } from '../classes/defs.js';
import { level, kills, killsToNext, MAX_LEVEL, setLoadoutChoice } from '../progress.js';
import { CHOICES, loadoutFor, weaponLevel, weaponUnlocked } from '../weapons/unlocks.js';
import { el } from './options-ui.js';

let sel = 'assault';
const SLOT_NAMES = ['Hauptwaffe', 'Zweitwaffe'];

/** Build the tab into `root`. redraw = repaint the options screen after a change. */
export function buildLoadout(root, { inGame, redraw }) {
  const lv = level();
  root.appendChild(el('div', 'opt-h', 'Stufe ' + lv + (lv >= MAX_LEVEL ? ' (Höchststufe)' : '')));
  root.appendChild(el('p', 'opt-note', kills() + ' Abschüsse' + (lv < MAX_LEVEL ? ', noch ' + killsToNext() + ' bis Stufe ' + (lv + 1) : '') + '. Höhere Stufen schalten Waffen und Aufsätze frei.'));

  const pick = el('label', 'field');
  pick.appendChild(el('span', 'fl', 'Klasse'));
  const select = el('select', 'pick');
  for (const id of CLASS_ORDER) { const o = el('option', '', CLASSES[id].name); o.value = id; o.selected = id === sel; select.appendChild(o); }
  select.addEventListener('change', () => { sel = select.value; redraw(); });
  pick.appendChild(select);
  root.appendChild(pick);

  const cur = loadoutFor(sel);
  (CHOICES[sel] || []).forEach((list, i) => {
    const f = el('div', 'field');
    f.appendChild(el('span', 'fl', SLOT_NAMES[i] || 'Waffe'));
    const seg = el('div', 'seg wrap');
    for (const id of list) {
      const locked = !weaponUnlocked(id);
      const b = el('button', id === cur[i] ? 'on' : '', WEAPONS[id].name + (locked ? ' (Stufe ' + weaponLevel(id) + ')' : ''));
      b.type = 'button'; b.dataset.v = id; b.disabled = locked;
      b.addEventListener('click', () => { const next = cur.slice(); next[i] = id; setLoadoutChoice(sel, next); redraw(); });
      seg.appendChild(b);
    }
    f.appendChild(seg);
    root.appendChild(f);
  });
  root.appendChild(el('p', 'opt-note' + (inGame ? ' warn' : ''), 'Gilt ab dem nächsten Einsatz, in jedem Modus. Aufsätze wählst du im Tab „Aufsätze“.'));
}
