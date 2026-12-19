// Regeln des Modus „Frontlinie" (Ausbaustufe 11, URL m=frontlinie, settings.mode === 'frontlinie').
// Reine Daten + zwei kleine Rechenhilfen. Alle Zahlen des Modus stehen NUR hier; die Logik liegt in
// gameplay/frontline.js (Stand, Punkte, Stützpunkte) und – ab E3 bis E5 – in den Teilen für Vorposten,
// Sprengziel und Befehlskette. Eigene Namen und Zahlen, nichts aus fremden Spielen übernommen.
import { FRONTLINE_MAPS } from '../maps/frontline-maps.js';
import { BIGTEST } from '../settings.js';
import { BATTLE, isBattleMap, battleSize } from './battle-rules.js';

export const FRONTLINE = {
  id: 'frontlinie',
  label: 'Frontlinie',

  // ---- Mannschaft -------------------------------------------------------------------------------
  // Spieler pro Team (Spieler + Bots, Bots füllen auf). Menü-Stufen = steps; ungültige Werte -> default.
  teamSize: { min: 8, max: 32, default: 16, steps: [8, 16, 24, 32] },
  // Trupps zu 4 (der erste ist Truppführer, kämpft mit); je 4 Trupps bilden einen Zug.
  squad: { size: 4, perPlatoon: 4 },

  // ---- Spielende / Punkte -----------------------------------------------------------------------
  match: {
    timeLimit: 25 * 60,   // Sekunden; danach gewinnt das Team mit mehr Punkten
    scoreLimit: 500,      // Punktelimit (sofortiger Sieg)
    killPoints: 1,        // Punkte je Abschuss (läuft über core/match.js)
    holdInterval: 10,     // alle x Sekunden bekommt ein Team Punkte für gehaltene Stützpunkte
    holdPoints: 1,        // Punkte je gehaltenem Stützpunkt und Intervall
  },

  // ---- Stützpunkte (3 je Karte) + Eroberungsleiste (E3) ----------------------------------------
  posts: {
    count: 3,             // Stützpunkte je Karte (aus den Flaggen-Daten der Karte, gleichmäßig verteilt)
    radius: 12,           // waagrechter Eroberungsradius (m)
    height: 14,           // größter senkrechter Abstand zum Fußpunkt (m)
    captureTime: 14,      // Sekunden von neutral bis voll, wenn nur ein Mehr-Mann im Radius steht
    maxRate: 4,           // mehr Leute füllen schneller, höchstens dieser Faktor
    regen: 0.04,          // Fortschritt je Sekunde zurück zum Besitzer, wenn niemand im Radius steht
    // Die Leiste füllt sich nur, solange der Angreifer MEHR Leute im Radius hat als der Verteidiger;
    // bei Gleichstand (umkämpft) bleibt sie stehen.
    needMajority: true,
  },

  // ---- Vorgeschobene Spawns (E3) ---------------------------------------------------------------
  forward: {
    minHeld: 20,          // Sekunden, die ein Stützpunkt voll gehalten sein muss, bevor er Spawn wird
    spawnRing: [6, 14],   // Abstand der Spawnpunkte um den Vorposten (m, von … bis)
    enemyClearance: 25,   // kein Spawn, wenn ein lebender Gegner näher als so viele Meter ist
    share: 0.7,           // Anteil der Spawns, die am vordersten eigenen Vorposten landen (Rest: Basis)
    outpost: {
      hp: 800,            // Lebenspunkte des zerstörbaren Vorposten-Props (je Stützpunkt einer)
      rebuild: null,      // null = wird in dieser Runde nicht neu aufgebaut; ein zerstörter Vorposten
                          // entfernt seinen Spawn, bis der Stützpunkt neu erobert wird
    },
    fallback: 'base',     // ohne freien Vorposten: normale Basis-Spawns der Karte
  },

  // ---- Sabotageziel (E4) -----------------------------------------------------------------------
  sabotage: {
    count: 1,             // gleichzeitig aktive Sabotageziele
    startDelay: 60,       // Sekunden nach Rundenstart, bis das erste Sabotageziel erscheint
    armTime: 4,           // Sekunden, die der Angreifer die Sprengladung legen muss (Benutzen-Taste halten)
    fuse: 30,             // Zünderlaufzeit (s); danach Sprengung
    defuseTime: 6,        // Sekunden, die ein Verteidiger zum Entschärfen halten muss (Benutzen-Taste halten)
    pauseWhileDefusing: true,   // Zünder steht still, solange jemand entschärft
    radius: 9,            // Reichweite zum Legen / Entschärfen (m)
    siteRing: 4.5,        // Abstand des Sprengziels zur Stützpunkt-Fahne (m, muss im Eroberungsradius liegen)
    pointsDetonate: 40,   // Punkte für den Angreifer bei Sprengung
    pointsDefuse: 20,     // Punkte für den Verteidiger bei Entschärfung
    pauseAfter: 60,       // Sekunden Pause, bevor das nächste Sabotageziel erscheint
    farAfter: 55,         // nach so vielen Sekunden ohne Angreifer naeher als farDist (m) wird das Ziel verlegt
    farDist: 110,
    relocateAfter: 160,   // Sekunden, nach denen ein nicht gelegtes Ziel an anderer Stelle neu erscheint (Angreifer kommen nicht durch)
  },

  // ---- Transportziel (optional, später) --------------------------------------------------------
  transport: { enabled: false, vehicle: 'tank', points: 60 },

  // ---- Kommandant + Befehlskette (E5) ----------------------------------------------------------
  command: {
    commander: 'playerFirst',   // pro Team: Spieler, falls im Team, sonst ein Bot (Truppführer 1)
    supportInterval: 180,       // alle 3 Minuten darf der Kommandant eine Unterstützung rufen
    supports: ['artillery', 'smoke', 'supply'],   // Artilleriemarkierung, Rauch, Versorgungsabwurf
    artilleryShots: 5,          // Serie wie bei der vorhandenen Artillerie
    smokeSeconds: 25,
    orderCooldown: 10,          // Sekunden zwischen zwei Befehlen des Kommandanten
    orderTime: 45,              // so lange gilt ein Befehl mit Zielpunkt (Trupp- oder Team-Befehl)
    aimRange: 220,              // so weit darf der Kommandant (Spieler) einen Punkt anvisieren
    support: {
      delay: 3,                 // Sekunden zwischen Ruf und Wirkung (Pfeifen / Rauchgranate / Absetzen)
      radius: 12,               // Streuradius der Artillerie, Rauchwolke 8, Versorgung 7
      smokeRadius: 8,
      supplyRadius: 7,
      supplyLife: 40,           // Sekunden, die der Versorgungsabwurf liegen bleibt
      botMinEnemies: 3,         // Bot-Kommandant ruft Artillerie ab so vielen Gegnern auf engem Raum
      keys: { artillery: 'Digit8', smoke: 'Digit9', supply: 'Digit0' },   // Spieler als Kommandant
    },
    squadLeadersFight: true,    // Führer kämpfen mit
  },
};

/** Gültige Teamgröße für Frontlinie: Werte im Bereich bleiben, alles andere wird zum Standard (16); mit Karte höchstens deren maxTeam (Berlin 16).
 *  Großschlacht-Karten (Havelheide): nur die Stufen 32/48/64/80 (gameplay/battle-rules.js). */
export function frontlineTeamSize(n, mapId) {
  if (isBattleMap(mapId)) return battleSize(n);
  const t = FRONTLINE.teamSize, cap = BIGTEST ? 80 : Math.min(t.max, (FRONTLINE_MAPS[mapId] || t).maxTeam || t.max);
  return Number.isFinite(n) && n >= t.min ? Math.min(Math.round(n), cap) : t.default;
}

/** Erlaubte Menü-Stufen der Teamgröße in Frontlinie für diese Karte. */
export function teamSteps(mapId) {
  if (isBattleMap(mapId)) return BATTLE.steps.slice();
  const t = FRONTLINE.teamSize, cap = Math.min(t.max, (FRONTLINE_MAPS[mapId] || t).maxTeam || t.max);
  return t.steps.filter((v) => v <= cap);
}

/** Wie viele Trupps und Züge ein Team dieser Größe hat (der letzte Trupp darf kleiner sein). `battle`: Großschlacht = genau 4 Befehlsplätze
 *  (Trupps) je Seite, `perPlatoon` Feuerteams zu 4 in jedem (80 Mann = 4 × 5). Sonst Standard: Zug = 4 Trupps zu 4. */
export function squadLayout(teamSize, battle = false) {
  const { size, perPlatoon } = FRONTLINE.squad;
  const squads = Math.ceil(teamSize / size);
  const per = battle ? Math.max(1, Math.ceil(squads / BATTLE.trupps)) : perPlatoon;
  return { squads, platoons: Math.ceil(squads / per), squadSize: size, perPlatoon: per };
}
