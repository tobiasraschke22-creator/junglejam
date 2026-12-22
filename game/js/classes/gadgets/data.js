// Klassen-Erweiterung (docs/archiv Abschnitt 17.2), E1: festgeschriebene Werte der 12 Gadgets. Nur Daten, keine Logik.
// Zeiten in Sekunden, Strecken in Metern. `cooldown` zaehlt ab Einsatz, `level` = Freischaltstufe 1-8 (progress.js; Stufe 1 = frei).
// Standard ohne Wahl = erstes freigeschaltetes Gadget der Klasse (Pionier hat erst ab Stufe 2 eines, wie im Plan). Alle Gadgets sind vorerst netLocked (Plan 17.3 Netz).
// Die 13 Waffen stehen in weapons-data.js und werden hier mit durchgereicht, damit E2-E5 eine einzige Quelle importieren.

export { WEAPONS_NEW, WEAPONS_NEW_BY_CLASS } from './weapons-data.js';

export const GADGETS = {
  // ---- Sturm (assault)
  smoke: {
    cls: 'assault', name: 'Nebelkerze', level: 1, cooldown: 25, role: 'Rauchwand, blockiert Bot-Sicht', netLocked: true,
    radius: 8, duration: 12, throwSpeed: 16, maxActiveTeam: 3, blocksSight: true,
  },
  flash: {
    cls: 'assault', name: 'Blendknall', level: 3, cooldown: 30, role: 'blendet und betäubt Gegner im Radius', netLocked: true,
    radius: 6, stun: 3, fuse: 1.2, throwSpeed: 18, needsLineOfSight: true,
  },
  sprintshot: {
    cls: 'assault', name: 'Antrieb', level: 5, cooldown: 45, role: 'kurz schneller laufen und Waffe ziehen, danach Erschöpfung', netLocked: true,
    duration: 6, speedMul: 1.35, drawMul: 0.5, tired: 3, tiredSpeedMul: 0.8,
  },
  // ---- Sanitäter (medic)
  healcloud: {
    cls: 'medic', name: 'Heilnebel', level: 1, cooldown: 40, role: 'Heilzone für Verbündete', netLocked: true,
    radius: 6, duration: 8, hps: 8, throwSpeed: 15, maxActiveTeam: 2, healsSelf: true,
  },
  shield: {
    cls: 'medic', name: 'Schutzfeld', level: 4, cooldown: 50, role: 'blockiert Schüsse von vorn, nicht Granaten', netLocked: true,
    duration: 10, width: 2.4, height: 1.9, hp: 600, blocks: 'bullets', blocksExplosions: false, maxActiveTeam: 2,
  },
  defib: {
    cls: 'medic', name: 'Schnellwecker', level: 6, cooldown: 60, role: 'Wiederbeleben in halber Zeit, 1 Ladung, lädt nach', netLocked: true,
    charges: 1, reviveMul: 0.5, recharge: 60,
  },
  // ---- Pionier (engineer)
  turret: {
    cls: 'engineer', name: 'Wachturm', level: 2, cooldown: 90, role: 'kleiner Geschützturm, schießt auf Gegner', netLocked: true,
    life: 45, hp: 400, range: 40, damage: 9, rpm: 360, headMul: 1.0, maxActiveOwner: 1, maxActiveTeam: 3, repairable: true,
  },
  tripwire: {
    cls: 'engineer', name: 'Stolperdraht', level: 4, cooldown: 20, role: 'Draht mit Sprengfalle, Alarm an den Besitzer', netLocked: true,
    maxActiveOwner: 2, maxActiveTeam: 6, length: 6, damage: 90, blastRadius: 4, life: 120, alertOwner: true,
  },
  demopack: {
    cls: 'engineer', name: 'Sprengpaket', level: 7, cooldown: 60, role: 'Fernzünder-Ladung, stark gegen Wände und Fahrzeuge', netLocked: true,
    maxActiveOwner: 1, maxActiveTeam: 3, damage: 140, blastRadius: 6, structureDamage: 900, vehicleDamage: 450, crater: 1.0, life: 90,
  },
  // ---- Aufklärer (recon)
  drone: {
    cls: 'recon', name: 'Späher-Drohne', level: 1, cooldown: 45, role: 'Drohne markiert Gegner, abschießbar', netLocked: true,
    duration: 15, markRange: 50, speed: 9, hp: 40, maxActiveOwner: 1, maxActiveTeam: 2, markTime: 8,
  },
  motion: {
    cls: 'recon', name: 'Bewegungsmelder', level: 3, cooldown: 35, role: 'zeigt Bewegung auf der Minikarte', netLocked: true,
    radius: 20, duration: 40, hp: 60, minSpeed: 1.5, maxActiveOwner: 1, maxActiveTeam: 3, minimap: true,
  },
  beacon: {
    cls: 'recon', name: 'Funkbake', level: 6, cooldown: 120, role: 'eigener Spawn- und Wiederbelebungspunkt', netLocked: true,
    duration: 60, hp: 300, maxActiveOwner: 1, maxActiveTeam: 1, spawn: true, revive: true, minSpawnDistance: 40,
  },
};

/** Gadgets je Klasse in Plan-Reihenfolge (Standard = erstes freigeschaltete). */
export const GADGETS_BY_CLASS = {
  assault: ['smoke', 'flash', 'sprintshot'],
  medic: ['healcloud', 'shield', 'defib'],
  engineer: ['turret', 'tripwire', 'demopack'],
  recon: ['drone', 'motion', 'beacon'],
};

/** Bestehende Namensraeume, die nie ersetzt werden duerfen (E1-Pruefung gegen Kollision; Stand 2026-11-13). */
export const RESERVED = {
  weapons: ['rifle', 'sniper', 'pistol', 'rpg', 'smg', 'carbine', 'tank_mg', 'lmg', 'shotgun', 'dmr', 'pdw', 'ltr', 'glauncher', 'atl', 'thrown', 'heli_cannon', 'heli_mg'],
  abilities: ['heal', 'revive', 'mine', 'mark', 'repair'],
  // Frontlinie-Unterstuetzung (gameplay/frontline-support.js) ist ein eigener Namensraum; Gadget `smoke` nutzt nur dessen Rauch-System.
  support: ['artillery', 'smoke', 'supply'],
  classes: ['assault', 'medic', 'engineer', 'recon'],
};

/** Hoechste Freischaltstufe (entspricht progress.js MAX_LEVEL = LEVEL_RANK mit 8 Stufen, career/ranks.js). */
export const MAX_LEVEL = 8;
