// Klassen-Erweiterung (docs/archiv Abschnitt 17.1), E1: festgeschriebene Werte der 13 neuen Waffen. Nur Daten, keine Logik.
// Felder wie in config.js WEAPONS (E4 uebernimmt sie dort, `meta` wird abgetrennt). Die ersten Zeilen je Waffe sind Kernwerte,
// Sonderfelder sind unten je Waffe benannt. `meta.level` = Freischaltstufe 1-8 (progress.js), `meta.eff` = effektive Reichweite (Plan),
// `meta.loadoutSlot` = 0 Hauptwaffe / 1 Zweitwaffe in weapons/unlocks.js CHOICES. Regel: falloffStart ~ 0,6 x eff, range ~ 1,8 x eff.
// Sonderfelder: burst {shots, pause} = Salve (rpm gilt in der Salve); slow {mul, time} = Tempo-Malus; structureMul/vehicleMul = Schaden
// gegen Bauteile bzw. Fahrzeuge; beam = Dauerstrahl (damage = pro Sekunde); guided {lock, turn} = Zielsuche;
// arc = Bogenflug (Spieler: Steilwinkel wird zum Zielpunkt automatisch ergaenzt); heliMul = Zusatzschaden direkt am Helikopter. Klang/Modell nutzen vorhandene Rezepte (`sound`, `model`), keine neuen Zeichenaufrufe.

export const WEAPONS_NEW = {
  // ---- Sturm (assault)
  burst: {
    name: 'Dreiklang', slot: 1, auto: false, damage: 26, headMul: 2.2, rpm: 600, burst: { shots: 3, pause: 0.28 },
    mag: 30, reserve: 120, reload: 2.2, range: 125, falloffStart: 42, sound: 'rifle', model: 'rifle',
    spread: 0.009, spreadMove: 0.032, spreadAim: 0.0025, recoil: 0.02, aimFov: 54,
    meta: { cls: 'assault', loadoutSlot: 0, level: 2, eff: 70, role: 'Gewehr mit Dreier-Salve, präzise mittlere Distanz' },
  },
  bullpup: {
    name: 'Kurzschaft', slot: 1, auto: true, damage: 21, headMul: 2.1, rpm: 750,
    mag: 30, reserve: 120, reload: 1.7, range: 100, falloffStart: 33, sound: 'rifle', model: 'rifle',
    spread: 0.014, spreadMove: 0.033, spreadAim: 0.0035, recoil: 0.017, aimFov: 58, moveMul: 1.04,
    meta: { cls: 'assault', loadoutSlot: 0, level: 4, eff: 55, role: 'kompaktes Sturmgewehr, wendig, kurzes Nachladen' },
  },
  breacher: {
    name: 'Türöffner', slot: 1, auto: false, damage: 12, headMul: 1.5, rpm: 90, pellets: 8, pelletSpread: 0.06,
    mag: 4, reserve: 20, reload: 2.8, range: 32, falloffStart: 11, sound: 'sniper', model: 'rifle',
    spread: 0.012, spreadMove: 0.03, spreadAim: 0.008, recoil: 0.055, aimFov: 62, structureMul: 3.0,
    meta: { cls: 'assault', loadoutSlot: 0, level: 6, eff: 18, role: 'Kurzflinte für Häuserkampf, wirkt gegen Holztüren und dünne Wände' },
  },
  // ---- Sanitäter (medic)
  needle: {
    name: 'Nadel', slot: 1, auto: true, damage: 13, headMul: 1.9, rpm: 900,
    mag: 40, reserve: 160, reload: 1.8, range: 63, falloffStart: 21, sound: 'smg', model: 'rifle',
    spread: 0.015, spreadMove: 0.036, spreadAim: 0.006, recoil: 0.006, aimFov: 60, moveMul: 1.03,
    meta: { cls: 'medic', loadoutSlot: 0, level: 2, eff: 35, role: 'Hochfeuer-MP, sehr geringer Rückstoß' },
  },
  carbhealer: {
    name: 'Wachtel', slot: 1, auto: false, damage: 32, headMul: 2.2, rpm: 300,
    mag: 15, reserve: 60, reload: 2.2, range: 145, falloffStart: 48, sound: 'rifle', model: 'rifle',
    spread: 0.01, spreadMove: 0.034, spreadAim: 0.002, recoil: 0.024, aimFov: 48,
    meta: { cls: 'medic', loadoutSlot: 0, level: 4, eff: 80, role: 'halbautomatisches Leichtgewehr, sicher aus der Deckung' },
  },
  dartgun: {
    name: 'Betäuber', slot: 3, auto: false, damage: 8, headMul: 1.5, rpm: 120, noTracer: true, slow: { mul: 0.4, time: 3 },
    mag: 8, reserve: 24, reload: 1.8, range: 72, falloffStart: 24, sound: 'pistol', model: 'rifle',
    spread: 0.008, spreadMove: 0.02, spreadAim: 0.003, recoil: 0.015, aimFov: 62,
    meta: { cls: 'medic', loadoutSlot: 1, level: 6, eff: 40, role: 'Dartpistole, verlangsamt Gegner kurz (kein Tod)' },
  },
  // ---- Pionier (engineer)
  drum: {
    name: 'Trommel', slot: 1, auto: true, damage: 20, headMul: 2.0, rpm: 500,
    mag: 75, reserve: 150, reload: 3.6, range: 108, falloffStart: 36, sound: 'rifle', model: 'rifle',
    spread: 0.015, spreadMove: 0.04, spreadAim: 0.005, recoil: 0.014, aimFov: 56, vehicleMul: 0.5, moveMul: 0.95,
    meta: { cls: 'engineer', loadoutSlot: 0, level: 2, eff: 60, role: 'Karabiner mit Trommelmagazin, Dauerfeuer, gegen Fahrzeuge schwach' },
  },
  mortar_l: {
    name: 'Mörserchen', slot: 4, auto: false, damage: 95, headMul: 1, rpm: 20, projectile: true, arc: true,
    mag: 2, reserve: 8, reload: 4.0, range: 138, falloffStart: 138, sound: 'rpg', model: 'rifle',
    spread: 0.01, spreadMove: 0.03, spreadAim: 0.004, recoil: 0.05, aimFov: 50,
    speed: 44, gravity: 14, blastRadius: 6, structureDamage: 300, crater: 0.6, scale: 0.6,
    meta: { cls: 'engineer', loadoutSlot: 1, level: 5, eff: 120, role: 'Granatwerfer für Bogenschuss auf Stellungen, Flächenschaden' },
  },
  cutter: {
    name: 'Schneider', slot: 3, auto: true, damage: 60, headMul: 1, rpm: 600, beam: true, vehicleMul: 2.0, structureMul: 2.0,
    mag: 100, reserve: 100, reload: 2.5, range: 7, falloffStart: 2.4, sound: 'smg', model: 'rifle', noTracer: true,
    spread: 0, spreadMove: 0, spreadAim: 0, recoil: 0, aimFov: 64, repairRate: 40, moveMul: 0.95,
    meta: { cls: 'engineer', loadoutSlot: 1, level: 7, eff: 4, role: 'Schweißbrenner-Nahwaffe, stark gegen Fahrzeuge und Gerüste, repariert auch' },
  },
  stinger: {
    name: 'Stinger', slot: 4, auto: false, damage: 260, headMul: 1, rpm: 30, projectile: true, heliMul: 2.0, vehicleMul: 0.3,
    guided: { lock: 1.5, turn: 2.4, target: 'heli' },
    mag: 1, reserve: 1, reload: 3.4, range: 400, falloffStart: 400, sound: 'rpg', model: 'rifle',
    spread: 0.004, spreadMove: 0.03, spreadAim: 0.001, recoil: 0.07, aimFov: 36, moveMul: 0.9,
    speed: 70, gravity: 0.8, blastRadius: 5, structureDamage: 200, crater: 0.3, scale: 1.0,
    meta: { cls: 'engineer', loadoutSlot: 1, level: 5, eff: 400, modes: ['frontlinie'], role: 'Flugabwehr: Lenkrakete auf Helikopter, nur Frontlinie, 2 Schuss, Nachschub per Versorgung' },
  },
  mortar: {
    name: 'Feldmörser', slot: 4, auto: false, damage: 150, headMul: 1, rpm: 20, projectile: true,
    mag: 1, reserve: 5, reload: 3.0, range: 300, falloffStart: 300, sound: 'mortar_plop', model: 'rifle',
    spread: 0, spreadMove: 0, spreadAim: 0, recoil: 0, aimFov: 75, moveMul: 0.9,
    blastRadius: 7, structureDamage: 450, crater: 0.8, scale: 0.7,
    // Feldmörser (weapons/mortar*.js): aufstellen, Taktikkarte, Ziel setzen, Bogenschuss; Werte der Logik hier gebündelt
    mortar: { minRange: 40, maxRange: 300, setup: 1.5, scatter: 3, angle: 62, gravity: 9.81, followDelay: 0.25 },
    meta: { cls: 'engineer', loadoutSlot: 1, level: 1, eff: 300, role: 'Tragbarer Mörser: aufstellen, auf der Taktikkarte Ziel setzen (40–300 m), Bogenschuss mit Flächenschaden, Feuertaste halten = Verfolgerkamera' },
  },
  // ---- Aufklärer (recon)
  bolt: {
    name: 'Hirsch', slot: 2, auto: false, damage: 105, headMul: 2.0, rpm: 45, bolt: true,
    mag: 5, reserve: 20, reload: 3.2, range: 400, falloffStart: 220, sound: 'sniper', model: 'rifle',
    spread: 0.05, spreadMove: 0.11, spreadAim: 0.0004, recoil: 0.08, aimFov: 16, scope: true,
    meta: { cls: 'recon', loadoutSlot: 0, level: 2, eff: 220, role: 'Repetierer, ein Schuss tödlich auf Brust und Kopf' },
  },
  silencer_dmr: {
    name: 'Schleicher', slot: 2, auto: false, damage: 44, headMul: 2.2, rpm: 200,
    mag: 12, reserve: 48, reload: 2.4, range: 250, falloffStart: 84, sound: 'smg', model: 'rifle', hearMul: 0.4, flashMul: 0.15, soundVol: 0.35,
    spread: 0.012, spreadMove: 0.045, spreadAim: 0.001, recoil: 0.03, aimFov: 30, scope: true,
    meta: { cls: 'recon', loadoutSlot: 0, level: 4, eff: 140, role: 'halbautomatisches Präzisionsgewehr mit eingebautem Dämpfer, schwach hörbar' },
  },
  revolver: {
    name: 'Sechser', slot: 3, auto: false, damage: 55, headMul: 2.2, rpm: 150,
    mag: 6, reserve: 24, reload: 2.6, range: 80, falloffStart: 27, sound: 'pistol', model: 'rifle',
    spread: 0.009, spreadMove: 0.026, spreadAim: 0.003, recoil: 0.06, aimFov: 62,
    meta: { cls: 'recon', loadoutSlot: 1, level: 6, eff: 45, role: 'schwere Faustfeuerwaffe, Zweitwaffe mit hoher Wucht' },
  },
};

/** Neue Waffen je Klasse in Plan-Reihenfolge (3 je Klasse, Pionier zusaetzlich stinger = 4). */
export const WEAPONS_NEW_BY_CLASS = {
  assault: ['burst', 'bullpup', 'breacher'],
  medic: ['needle', 'carbhealer', 'dartgun'],
  engineer: ['drum', 'mortar_l', 'cutter', 'stinger', 'mortar'],
  recon: ['bolt', 'silencer_dmr', 'revolver'],
};
