// Texts of the pre-match intro (ui/intro.js): Frontlinie explanation + controls, Sandkasten controls. Plain German, short.
// Pages: { h: heading, lead?: text, rows: [[label, text], ...] }. PC / phone control pages are picked by ui/intro.js.

const FRONT_RULES = {
  h: 'So läuft Frontlinie',
  rows: [
    ['Teams', 'Zwei Teams kämpfen um die Karte. Bots füllen deine Mannschaft auf.'],
    ['Trupps', 'Jedes Team besteht aus Vierergruppen. Der Truppführer kämpft mit, die anderen folgen ihm.'],
    ['Kommandant', 'Pro Team gibt einer Befehle an die Trupps und ruft alle 3 Minuten Hilfe: Artillerie, Rauch oder Versorgung. Meistens bist du das.'],
    ['Stützpunkte', 'Drei Punkte auf der Karte. Stehen bei einem Punkt mehr von deinen Leuten als vom Gegner, füllt sich die Leiste und er gehört dir. Gehaltene Punkte bringen Punkte und neue Startplätze weiter vorn.'],
    ['Sprengziel', 'Ab und zu erscheint ein Ziel. Angreifer legen eine Ladung (4 Sekunden Benutzen halten), nach 30 Sekunden knallt es. Verteidiger entschärfen sie und stoppen den Zünder.'],
    ['Sieg', 'Wer nach 25 Minuten vorn liegt oder zuerst 500 Punkte hat, gewinnt. Jeder Abschuss zählt einen Punkt.'],
  ],
};

const FRONT_PC = {
  h: 'Steuerung am PC',
  rows: [
    ['Laufen / Umsehen', 'W A S D, Maus'],
    ['Feuer / Zielen', 'Linke / rechte Maustaste'],
    ['Springen / Ducken / Hinlegen', 'Leertaste / C / N'],
    ['Sprinten / Nachladen', 'Shift / R'],
    ['Benutzen', 'E (Ladung, Entschärfen, Einsteigen; im Realismus-Modus F)'],
    ['Kommandant: Karte', 'M öffnet die Kommandokarte'],
    ['Kommandant: Befehle', '5 Angriff, 6 Deckung, 7 Sammeln (auf den anvisierten Punkt)'],
    ['Kommandant: Hilfe', '8 Artillerie, 9 Rauch, 0 Versorgung'],
  ],
};

const FRONT_PHONE = {
  h: 'Steuerung am Handy',
  rows: [
    ['Laufen', 'Stick links unten'],
    ['Umsehen', 'Mit dem Finger rechts über den Bildschirm wischen'],
    ['Kämpfen', 'Knöpfe rechts: Feuer, Springen, Ducken, Liegen, Nachladen, Waffe, Granate, Zielen'],
    ['BENUTZEN', 'Gedrückt halten: Ladung legen, entschärfen, einsteigen'],
    ['ANGRIFF / DECKUNG / SAMMELN', 'Angriff, Deckung, Sammeln für deine Trupps'],
    ['ARTILLERIE / RAUCH / VERSORGUNG', 'Artillerie, Rauch, Versorgung rufen'],
    ['KARTE', 'Öffnet die Kommandokarte'],
  ],
};

const SAND_PC = {
  h: 'Sandkasten: Steuerung',
  lead: 'Keine Gegner, kein Zeitlimit. Probier alles aus und mach kaputt, was du willst.',
  rows: [
    ['Laufen / Umsehen', 'W A S D, Maus'],
    ['Feuer / Zielen', 'Linke / rechte Maustaste'],
    ['Springen / Ducken / Hinlegen', 'Leertaste / C / N'],
    ['Nachladen / Granate', 'R / G'],
    ['Waffe wechseln', '1 bis 4 oder Q'],
    ['Benutzen / Pause', 'E (Einsteigen) / Esc'],
  ],
};

const SAND_PHONE = {
  h: 'Sandkasten: Steuerung',
  lead: 'Keine Gegner, kein Zeitlimit. Probier alles aus und mach kaputt, was du willst.',
  rows: [
    ['Laufen', 'Stick links unten'],
    ['Umsehen', 'Rechts über den Bildschirm wischen'],
    ['Kämpfen', 'Knöpfe rechts: Feuer, Springen, Ducken, Liegen, Nachladen, Waffe, Granate, Zielen'],
    ['BENUTZEN', 'Gedrückt halten zum Einsteigen'],
  ],
};

const SURVIVE = {
  h: 'Überleben',
  lead: 'Du und bis zu drei Kameraden gegen zwölf Wellen.',
  rows: [
    ['Wellen', 'Jede Welle bringt mehr und zähere Gegner'],
    ['Pause', 'Nach jeder Welle: volle Munition, volles Leben, die Kisten sind wieder gefüllt'],
    ['Gefallen?', 'Du kommst mit der nächsten Welle zurück, solange noch einer steht'],
    ['Ende', 'Liegen alle am Boden, ist die Runde vorbei. Deine beste Welle bleibt gespeichert'],
  ],
};

const RANGE = {
  h: 'Übungsgelände',
  lead: 'Keine Gegner, kein Zeitlimit, Munition ohne Ende.',
  rows: [
    ['Schießbahn', 'Vor dir: Ziele auf 10, 25, 50 und 100 Meter, zwei fahren hin und her'],
    ['Parcours', 'Links: durchs Tor laufen, dann springen, ducken, kriechen, klettern'],
    ['Trümmerhof', 'Rechts: Häuser und Mauern zum Sprengen'],
    ['Fahrzeuge', 'Eigene hinter dir, gegnerische zum Beschießen vorn links'],
  ],
};

/** Intro pages per mode id (settings.mode). */
export function introPages(mode, phone, map) {
  if (mode === 'survival') return [SURVIVE];
  if (map === 'uebung') return [RANGE, phone ? SAND_PHONE : SAND_PC];
  if (mode === 'frontlinie') return [FRONT_RULES, phone ? FRONT_PHONE : FRONT_PC];
  if (mode === 'sandbox') return [phone ? SAND_PHONE : SAND_PC];
  return null;
}

export const LABELS = { skip: 'Überspringen', next: 'Weiter', go: 'Los geht\'s', hide: 'Nicht mehr zeigen', page: 'Seite' };
