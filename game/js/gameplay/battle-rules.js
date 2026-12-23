// Großschlacht-Regeln (Bauplan 19 E7, Karte Havelheide). Reine Daten + kleine Rechenhilfen; die Logik steht in gameplay/battle*.js.
// Gilt nur auf Karten mit `battle: true` in maps/frontline-maps.js UND Kartendaten `FRONTLINE.battle` (maps/<id>/frontline.js).
// Alle anderen Frontlinie-Karten behalten die Werte aus frontline-rules.js (Stützpunkte, Trupps zu 4, Zug = 4 Trupps) unverändert.
import { FRONTLINE_MAPS } from '../maps/frontline-maps.js';

export const BATTLE = {
  label: 'Großschlacht',
  // Teamgrößen (Spieler + Bots je Seite): 32/48/64/80 gegen dieselbe Zahl. Gespeicherte andere Werte rasten auf die nächste Stufe darunter ein.
  steps: [32, 48, 64, 80],
  defaultSize: 32,
  // Je Seite 4 Trupps (Befehlsplätze, je mit eigenem Trupp-Kommandanten); jeder Trupp besteht aus Feuerteams zu 4
  // (die bestehenden Frontlinie-Trupps aus frontline-squads.js): bei 80 = 4 Trupps zu 20 mit 5 Feuerteams, bei 32 = 4 Trupps zu 8 mit 2.
  trupps: 4,
  // Runde: länger als die normale Frontlinie (7 Stützpunkte auf 3 × 3 km); Abschüsse zählen 1 Punkt wie sonst
  match: { timeLimit: 30 * 60, scoreLimit: 1000 },
  // Fahrzeug-Pool je Seite nach Teamgröße (Balance feinstellt E11). Transporter = vorerst Jeep-Technik (6-Sitze-Modell kommt in E11).
  // Jets: so viele wie Rollbahnen der Karte (1 je Seite); `jet` ist hier nur die Sollzahl zur Prüfung. Jets fliegen vorerst nur Spieler (Bot-Piloten E10).
  pool: {
    32: { jeep: 2, transporter: 1, tank: 1, heli: 1, jet: 1 },
    48: { jeep: 3, transporter: 1, tank: 2, heli: 1, jet: 1 },
    64: { jeep: 4, transporter: 2, tank: 2, heli: 2, jet: 1 },
    80: { jeep: 4, transporter: 2, tank: 3, heli: 2, jet: 1 },
  },
  // Wiederkehr nach Zerstörung (Sekunden nach dem Ausbrennen des Wracks), immer am eigenen Platz: Basis bzw. Flugfeld
  respawn: { jeep: 45, boat: 45, transporter: 60, tank: 120, heli: 150, jet: 180 },
  // Sprung-Wiederkehr: gefallener Spieler darf statt der Wiederkehr an der Basis in einen eigenen Bot springen (ui/rts/takeover.js)
  jump: { after: 1.2, maxDist: 900 },
  // Aufträge des KI-Feldherrn für vernachlässigte Stützpunkte (battle-front.js): alle `every` s prüfen; ein Punkt, der nicht uns gehört und
  // seit `idle` s von keinem eigenen Soldaten näher als `near` m besucht wurde, bekommt ein Feuerteam (Marschzeit = 70 s + Weg / `speed`).
  front: { start: 40, every: 15, idle: 150, near: 90, speed: 3.2, maxMissions: 3, minStrength: 0.6 },
  // Feldherr der KI (die Seite des Spielers wird vom Spieler geführt); Stil = Stil des ersten Trupps (commander-styles.js)
  feldherr: { A: 'Oberst Reinhardt', B: 'Oberst Kessler' },
};

/** Ist `mapId` eine Großschlacht-Karte? */
export const isBattleMap = (mapId) => !!(FRONTLINE_MAPS[mapId] && FRONTLINE_MAPS[mapId].battle);

/** Gültige Großschlacht-Teamgröße: größte Stufe ≤ n, kleiner als die erste Stufe = erste, ungültig = Standard. */
export function battleSize(n) {
  const s = BATTLE.steps;
  if (!Number.isFinite(n)) return BATTLE.defaultSize;
  let best = s[0];
  for (const v of s) if (n >= v) best = v;
  return best;
}

/** Fahrzeug-Pool je Seite für eine Teamgröße (Stufe ≤ n). */
export const poolFor = (teamSize) => ({ ...BATTLE.pool[battleSize(teamSize)] });
