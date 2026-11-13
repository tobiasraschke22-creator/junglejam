// Class selection: weapon (slot 1 + 2) and gadget choice of the selected class. Saved by progress.js (`loadout`, `gadgets`).
import { WEAPONS } from '../config.js';
import { CLASSES } from './defs.js';
import { level, kills, setLoadoutChoice, setGadgetChoice } from '../progress.js';
import { CHOICES, loadoutFor, weaponLevel, weaponUnlocked, weaponAllowed } from '../weapons/unlocks.js';
import { gadgetsOf, gadgetById, activeGadget, isUnlocked } from './gadgets/registry.js';

export const LOADOUT_CSS = `
#cls-start { justify-content: safe center; }
#cls-go { position: sticky; bottom: 0; flex: none; }
.cls-load { width: min(1000px, 100%); display: flex; flex-direction: column; gap: 6px; padding: 8px 10px; border-radius: 12px; background: rgba(14, 24, 16, 0.8); border: 1px solid rgba(255,255,255,0.18); }
.cls-load .lh { font-weight: 800; font-size: 11px; letter-spacing: 2px; color: #ffd45e; }
.cls-load .lrow { display: flex; flex-direction: column; gap: 4px; }
.cls-load .ln { font-size: 11px; color: rgba(255,255,255,0.72); }
.cls-load .lopts { display: flex; flex-wrap: wrap; gap: 6px; }
.cls-load button { min-height: 40px; padding: 6px 12px; border-radius: 9px; cursor: pointer; color: #fff; font: 700 12px system-ui, sans-serif; text-transform: none; letter-spacing: normal;
  background: rgba(8, 14, 10, 0.92); border: 2px solid rgba(255,255,255,0.25); }
.cls-load button.on { border-color: #ffd45e; background: rgba(66, 54, 10, 0.85); }
@media (max-width: 600px) {
  .cls-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .cls-card { min-height: 0; padding: 8px 10px; gap: 2px; min-width: 0; overflow: hidden; }
  .cls-card svg { width: 28px; height: 28px; }
  .cls-n { font-size: 15px; overflow-wrap: anywhere; }
  .cls-d { display: none; }
  .cls-load button { flex: 1 1 40%; min-width: 0; }
}
.cls-load button:disabled { opacity: 0.5; cursor: default; }
`;

const SLOT_NAMES = ['Hauptwaffe', 'Zweitwaffe'];
const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

/** Create the panel; returns { root, show(classId) } (show repaints it for the class). */
export function createLoadoutPanel(ctx) {
  const mode = () => ctx && ctx.settings && ctx.settings.mode;
  const root = mk('div', 'cls-load');
  root.id = 'cls-load';
  function show(cid) {
    root.replaceChildren();
    const cls = CLASSES[cid];
    if (!cls) return;
    root.appendChild(mk('div', 'lh', 'AUSRÜSTUNG ' + cls.name.toUpperCase() + ' · STUFE ' + level() + ' · ' + kills() + ' Abschüsse'));
    const cur = loadoutFor(cid, mode());
    (CHOICES[cid] || []).forEach((list, i) => {
      const row = mk('div', 'lrow');
      row.appendChild(mk('div', 'ln', SLOT_NAMES[i] || 'Waffe'));
      const opts = mk('div', 'lopts');
      for (const id of list) {
        if (!weaponAllowed(id, mode())) continue;   // e.g. stinger: only Frontlinie
        const locked = !weaponUnlocked(id);
        const b = mk('button', id === cur[i] ? 'on' : '', WEAPONS[id].name + (locked ? ' (Stufe ' + weaponLevel(id) + ')' : ''));
        b.type = 'button'; b.dataset.weapon = id; b.disabled = locked;
        b.addEventListener('click', () => { const n = loadoutFor(cid, mode()).slice(); n[i] = id; setLoadoutChoice(cid, n); show(cid); });
        opts.appendChild(b);
      }
      row.appendChild(opts); root.appendChild(row);
    });
    const gl = gadgetsOf(cid);
    if (gl.length) {
      const row = mk('div', 'lrow');
      row.appendChild(mk('div', 'ln', 'Gadget'));
      const opts = mk('div', 'lopts'), act = activeGadget(cid);
      for (const id of gl) {
        const g = gadgetById(id), locked = !isUnlocked(id);
        const b = mk('button', id === act ? 'on' : '', g.name + (locked ? ' (Stufe ' + g.level + ')' : ''));
        b.type = 'button'; b.dataset.gadget = id; b.disabled = locked;
        b.addEventListener('click', () => { setGadgetChoice(cid, id); show(cid); });
        opts.appendChild(b);
      }
      row.appendChild(opts); root.appendChild(row);
    }
  }
  return { root, show };
}
