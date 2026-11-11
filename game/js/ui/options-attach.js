// Options tab "Aufsätze": pick a weapon, then one attachment per slot (Visier / Lauf / Magazin) and see what it changes.
// The choice is saved in opts.attachments { weaponId: { sight, barrel, mag } } (options-store.js, localStorage 'js-settings').
import { WEAPONS, ATTACHMENTS } from '../config.js';
import { opts, saveOptions, notifyOptions } from './options-store.js';
import { slotsFor, cleanChoice, isUnlocked, summary } from '../weapons/attachments-stats.js';
import { el } from './options-ui.js';
import { attachmentLevel } from '../weapons/unlocks.js';

const IDS = Object.keys(WEAPONS).filter((k) => !WEAPONS[k].vehicleOnly).sort((a, b) => WEAPONS[a].slot - WEAPONS[b].slot);
let sel = IDS[0];

function slotRow(slot, choice, onPick) {
  const f = el('div', 'field');
  f.appendChild(el('span', 'fl', ATTACHMENTS.slotNames[slot]));
  const seg = el('div', 'seg wrap');
  const items = [[null, 'Ohne'], ...Object.keys(ATTACHMENTS[slot]).map((k) => [k, ATTACHMENTS[slot][k].name])];
  for (const [v, text] of items) {
    const locked = v && !isUnlocked(sel, slot, v);
    const b = el('button', (v || null) === (choice[slot] || null) ? 'on' : '', locked ? text + ' (Stufe ' + attachmentLevel(v) + ')' : text);
    b.type = 'button'; b.style.flex = '1 1 30%'; b.dataset.v = String(v); b.disabled = !!locked;
    b.addEventListener('click', () => onPick(slot, v));
    seg.appendChild(b);
  }
  f.appendChild(seg);
  return f;
}

/** Build the tab into `root`. redraw = repaint the options screen after a change. */
export function buildAttach(root, { inGame, redraw }) {
  const choice = cleanChoice(sel, opts.attachments[sel]);
  const pick = el('label', 'field');
  pick.appendChild(el('span', 'fl', 'Waffe'));
  const select = el('select', 'pick');
  for (const id of IDS) { const o = el('option', '', WEAPONS[id].name); o.value = id; o.selected = id === sel; select.appendChild(o); }
  select.addEventListener('change', () => { sel = select.value; redraw(); });
  pick.appendChild(select);
  root.appendChild(pick);

  const onPick = (slot, v) => {
    const next = { ...choice, [slot]: v };
    if (next.sight || next.barrel || next.mag) opts.attachments[sel] = next; else delete opts.attachments[sel];
    saveOptions(); notifyOptions(); redraw();
  };
  const slots = slotsFor(sel);
  for (const slot of slots) root.appendChild(slotRow(slot, choice, onPick));
  if (slots.length < 3) root.appendChild(el('p', 'opt-note', 'Diese Waffe hat nur ' + slots.map((s) => ATTACHMENTS.slotNames[s]).join(' und ') + '.'));

  root.appendChild(el('div', 'opt-h', 'Wirkung'));
  const box = el('div', 'att-info');
  const lines = [];
  for (const slot of slots) { const o = choice[slot] && ATTACHMENTS[slot][choice[slot]]; if (o) lines.push(o.name + ': ' + o.info); }
  if (!lines.length) box.appendChild(el('p', 'opt-note', 'Kein Aufsatz gewählt. Wähle oben, was an die Waffe kommt.'));
  for (const l of lines) box.appendChild(el('p', 'opt-note', l));
  const sum = summary(sel, choice);
  if (sum.length) { const ul = el('ul', 'att-sum'); for (const t of sum) ul.appendChild(el('li', '', t)); box.appendChild(ul); }
  root.appendChild(box);
  root.appendChild(el('p', 'opt-note' + (inGame ? ' warn' : ''), inGame ? 'Aufsätze gelten ab der nächsten Wiederbelebung.' : 'Aufsätze gelten in jedem Modus und sind am Waffenmodell zu sehen.'));
}
