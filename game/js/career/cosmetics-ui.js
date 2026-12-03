// Career tab block "Kosmetik": camo (global or per weapon), name-tag title, badge frame. Locked items show what unlocks them.
import { el } from '../ui/options-ui.js';
import { WEAPONS } from '../config.js';
import { CAMOS, TITLES, FRAMES, unlocked, reqText, choice, setCamo, clearWeaponCamo, setTitle, setFrame } from './cosmetics.js';
import { camoSwatch } from './cosmetics-swatch.js';

function chips(root, list, cur, pick, extra) {
  const row = el('div', 'car-cos');
  for (const d of list) {
    const ok = unlocked(d), b = el('button', 'car-chip' + (cur === d.id ? ' on' : '') + (ok ? '' : ' off'));
    b.type = 'button'; b.disabled = !ok;
    if (extra) b.prepend(extra(d));
    b.append(el('span', '', d.name), ok ? '' : el('small', '', reqText(d)));
    b.addEventListener('click', () => pick(d.id));
    row.appendChild(b);
  }
  root.appendChild(row);
}

export function cosmeticBlock(root, rebuild) {
  const c = choice();
  root.appendChild(el('div', 'opt-h', 'Kosmetik'));
  const ids = Object.keys(WEAPONS), sel = el('select', 'car-sel');
  sel.appendChild(Object.assign(el('option', '', 'Tarnung: alle Waffen'), { value: '' }));
  for (const id of ids) sel.appendChild(Object.assign(el('option', '', WEAPONS[id].name || id), { value: id }));
  sel.value = cosmeticBlock.w && ids.includes(cosmeticBlock.w) ? cosmeticBlock.w : '';
  sel.addEventListener('change', () => { cosmeticBlock.w = sel.value; rebuild(); });
  root.appendChild(sel);
  const w = sel.value, own = w && Object.prototype.hasOwnProperty.call(c.camoW, w);
  const cur = w ? (own ? (c.camoW[w] === 'none' ? '' : c.camoW[w]) : '_global') : c.camo;
  const none = { id: '', name: 'Keine', req: { rank: 1 } };
  chips(root, [none, ...CAMOS], cur, (id) => { setCamo(w || null, id); rebuild(); }, (d) => camoSwatch(d.pat));
  if (w) {
    const b = el('button', 'car-chip' + (own ? '' : ' on'), 'Wie global');
    b.type = 'button'; b.addEventListener('click', () => { clearWeaponCamo(w); rebuild(); });
    root.appendChild(b);
  }
  root.appendChild(el('div', 'opt-h', 'Namensschild-Titel'));
  chips(root, [{ id: '', name: 'Kein Titel', req: { rank: 1 } }, ...TITLES], c.title, (id) => { setTitle(id); rebuild(); });
  root.appendChild(el('div', 'opt-h', 'Abzeichen-Rahmen'));
  chips(root, FRAMES, c.frame || 'none', (id) => { setFrame(id === 'none' ? '' : id); rebuild(); }, (d) => {
    const s = el('i', 'car-frm'); if (d.color) s.style.borderColor = d.color; return s;
  });
  root.appendChild(el('p', 'opt-note', 'Tarnungen erscheinen sofort an der Waffe in der Hand. Titel und Rahmen zeigt der Endbildschirm.'));
}
