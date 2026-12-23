// Lesbarkeit (Optionen, Spiel): Schriftgröße der Anzeigen und Teamfarben. ui/options-store.js ruft beides beim Laden und nach jeder Änderung auf.
// Farben: TEAMS (config.js) wird überschrieben, Anzeigen folgen sofort, Figuren, Fahnen und Fahrzeuge ab dem nächsten Spielstart.
import { TEAMS } from '../config.js';

export const TEXT_SIZES = { normal: 1, big: 1.2, huge: 1.4 };
/** Schlüssel -> [Team A, Team B]: [Farbe der Modelle, Farbe der Anzeigen]. */
export const TEAM_COLORS = {
  standard: [[TEAMS.A.color, TEAMS.A.css], [TEAMS.B.color, TEAMS.B.css]],
  orange: [[0x2f7fe6, '#4aa3ff'], [0xf09a1a, '#ffb02e']],        // auch bei Rot-Grün-Schwäche gut zu trennen
  violet: [[0x35b04a, '#5fdc6e'], [0xa844d8, '#d884ff']],
  yellow: [[0x22b8c4, '#45e0ea'], [0xe8d21c, '#ffe84a']],
};

/** Zwei ältere Schalter mit eigenem Speicherplatz (js-hit-text, js-steady-view): bleiben dort, Klasse am html-Element. */
export const COMFORT = {
  get(id) {
    let v = null;
    try { v = localStorage.getItem('js-' + id); } catch { /* ohne Speicher: Standard */ }
    return v !== null ? v === '1' : id === 'hit-text' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  },
  set(id, on) { try { localStorage.setItem('js-' + id, on ? '1' : '0'); } catch { /* gilt bis zum Neuladen */ } document.documentElement.classList.toggle(id, on); },
};
for (const id of ['hit-text', 'steady-view']) document.documentElement.classList.toggle(id, COMFORT.get(id));

export function applyReadability({ textSize, teamColors }) {
  const [a, b] = TEAM_COLORS[teamColors] || TEAM_COLORS.standard, st = document.documentElement.style, z = TEXT_SIZES[textSize] || 1;
  [TEAMS.A.color, TEAMS.A.css] = a;
  [TEAMS.B.color, TEAMS.B.css] = b;
  st.setProperty('--ta', a[1]); st.setProperty('--tb', b[1]);     // Anzeigen, Menü und Endtabelle
  st.setProperty('--tz', String(z));
  document.body.classList.toggle('txt-big', z > 1);               // css/polish.css "Lesbarkeit"
}
