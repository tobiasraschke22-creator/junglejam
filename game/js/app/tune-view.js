// Ergebnis des Einmessens: drei Einstellungen zur Auswahl, dazu die Messwerte in Klartext.
import { el } from '../ui/options-ui.js';
import { PROFILES, describe, validTune } from '../render/tune-core.js';
import { tunedChoice } from '../render/quality.js';

export const HINTS = { fps: 'So flüssig wie möglich, dafür einfachere Grafik.', balanced: 'Gute Grafik und ruhiges Bild.', gfx: 'So schön wie möglich, dafür weniger Bilder pro Sekunde.' };

/** Eine Zeile für Menü und Ergebnis, z. B. "rund 45 FPS · Details mittel · Auflösung 85 % · ...". */
export function choiceLine(tune, profile) {
  const c = tunedChoice(tune, profile);
  return c ? `rund ${c.fps} FPS in der größten Schlacht · ${describe(c)}` : '';
}

/** pick(profile | null) schließt die Auswahl. */
export function showChoice(tune, current, pick) {
  const root = el('div', 'overlay'), panel = el('div', 'panel');
  root.id = 'tune-result';
  panel.append(el('h2', '', 'Eingemessen'));
  if (!validTune(tune)) panel.append(el('p', 'opt-note warn', 'Die Messung hat nicht geklappt. Bitte noch einmal versuchen.'));
  else {
    panel.append(el('p', 'opt-note', 'Dein Gerät ist gemessen und gespeichert. Wähle, was dir wichtiger ist. Du kannst es jederzeit unter Optionen, Grafik ändern.'));
    for (const [key, p] of Object.entries(PROFILES)) {
      const b = el('button', key === (current || 'balanced') ? 'big tune-pick' : 'tune-pick');
      b.type = 'button'; b.dataset.p = key;
      b.append(el('b', '', `${p.name.toUpperCase()} · ZIEL ${p.target} FPS`), el('span', '', HINTS[key]), el('span', '', choiceLine(tune, key)));
      b.onclick = () => pick(key);
      panel.append(b);
    }
  }
  const later = el('button', '', 'SPÄTER ENTSCHEIDEN');
  later.type = 'button'; later.dataset.p = ''; later.onclick = () => pick(null);
  panel.append(later);
  root.append(panel);
  document.exitPointerLock?.();
  document.body.append(root);
}
