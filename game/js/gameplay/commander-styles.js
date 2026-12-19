// Bauplan 19 E8: Führungsstile der KI-Trupp-Kommandanten (Daten) + Namen. Wirkung: squad-plans.js (Befehlswahl) und
// battle-commander.js (Gewichte der Sektoren). Ein Kommandanten-Platz (Trupp/Zug je Team) hat festen Stil und festen Namen;
// fällt der Kommandant, führt sein Stellvertreter nach demselben Plan weiter. Zuweisung deterministisch (kein Zufall).
//  attack/defend = Gewicht von Angriff / Verteidigung bei der Sektorverteilung des Feldherrn, cd = Sekunden zwischen Entscheidungen
//  (min, Streuung), time = Geltungsdauer eines Befehls, weak = Anteil lebender Mitglieder, ab dem ein Trupp sich neu sammelt.
export const STYLES = [
  { key: 'storm', kind: 'aggressiv', label: 'Sturm', attack: 1.45, defend: 0.7, cd: [8, 5], time: 30, weak: 0.35, say: 'Alles nach vorn!' },
  { key: 'method', kind: 'methodisch', label: 'Methodisch', attack: 1.0, defend: 1.0, cd: [12, 6], time: 40, weak: 0.5, say: 'Schritt für Schritt.' },
  { key: 'hold', kind: 'defensiv', label: 'Hartnäckig', attack: 0.7, defend: 1.5, cd: [11, 6], time: 40, weak: 0.5, say: 'Wir halten die Linie.' },
  { key: 'cunning', kind: 'flexibel', label: 'Listig', attack: 1.15, defend: 0.9, cd: [10, 6], time: 34, weak: 0.45, say: 'Über die Flanke!' },
];

const NAMES = [
  'Hauptmann Wendt', 'Oberleutnant Kraske', 'Leutnant Sommer', 'Feldwebel Hartmann', 'Hauptfeldwebel Brandt', 'Oberleutnant Voss',
  'Leutnant Albers', 'Oberfeldwebel Lindner', 'Hauptmann Seidel', 'Stabsfeldwebel Reuter', 'Leutnant Marx', 'Feldwebel Kühn',
  'Hauptmann Engel', 'Oberleutnant Bauer', 'Leutnant Falk', 'Oberfeldwebel Ostermann',
];

/** Stil und Name für Platz `index` im Team (Team B bekommt eine andere Reihenfolge als Team A). */
export function styleFor(team, index) {
  return { style: STYLES[(index + (team === 'B' ? 1 : 0)) % STYLES.length], name: NAMES[(index + (team === 'B' ? 4 : 0)) % NAMES.length] };
}
