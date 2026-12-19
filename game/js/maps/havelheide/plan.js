// Havelheide plan (Bauplan 19 E5): 3 x 3 km, Brandenburg style but hillier. Reine Daten, Meter, Mitte (0,0), x = West -> Ost (Team A West,
// Team B Ost), z = Nord (-) -> Sued (+). Namen und Lage nach der Konzept-Vorschau (CONCEPT.md); Strassen/Dorfdaten: roads.js, sites.js.
import { riverFn, smoothLine, lineLengths, nearestOn } from './geo.js';

export const SIZE = 3000;
export const HALF = SIZE / 2;

// ---- Fluss "Havel": Nord -> Sued, x(z) ueber Kontrollpunkte (Strasse/Bahn/Dorf/Schleuse liegen auf den Knoten) --------------------------
export const RIVER_PTS = [[0, -1590], [-60, -1260], [60, -960], [120, -660], [0, -390], [-90, -120], [-45, 15], [0, 285], [90, 450], [30, 720], [-30, 900], [-90, 1140], [0, 1380], [0, 1590]];
export const riverX = riverFn(RIVER_PTS);
/** Bett -3,4 m (Wasser -1,2 = 2,2 m tief: nur an den Querungen watbar), Halbbreite 9 m, Uferboeschung 14 m. */
export const RIVER = { baseX: 0, amp: 0, period: 1, halfWidth: 9, bankWidth: 14, bedY: -3.4, xAt: riverX };

// ---- Seen (rotierte Ellipsen; rx/ry in m; Seenkette liegt auf dem Fluss) --------------------------------------------------------------------
const lake = (id, name, x, z, rx, ry, rot) => ({ id, name, x, z, rx, ry, rot, cos: Math.cos(rot), sin: Math.sin(rot) });
export const LAKES = [
  lake('havelsee', 'Havelsee', 135, -735, 84, 144, 0.2),
  lake('eulenwehrsee', 'Eulenwehrsee', -45, -190, 60, 100, -0.2),
  lake('erlenbruch', 'Erlenbruchsee', 75, 585, 108, 90, 0.3),
  lake('moorsee', 'Moorsee', -600, 60, 70, 55, 0),
  lake('weiher', 'Sandkrug-Weiher', 500, 190, 85, 50, 0.4),
  lake('hafen', 'Hafenbecken', 1020, -600, 48, 30, -0.1),
];

// ---- Kanal mit Schleuse Eulenwehr: zweigt bei der Schleuse vom Fluss ab, Sackgasse mit Hafenbecken im Osten -----------------------------
export const CANAL_PTS = [[24, -393], [300, -465], [660, -540], [1020, -600]];
export const CANAL = { halfWidth: 7, bankWidth: 20, bedY: -3.4, line: smoothLine(CANAL_PTS, 10) };
CANAL.cum = lineLengths(CANAL.line);

// ---- Endmoraenen-Schlucht (Canyon 2, Norden): Schlucht von Westen (Kopf, hoch) zum Fluss (Muendung, tief) ----------------------------------
export const GORGE_PTS = [[-840, -1110], [-600, -1215], [-390, -1080], [-210, -1050], [-60, -1080], [60, -960]];
export const GORGE = { line: smoothLine(GORGE_PTS, 10), floorHead: 24, floorMouth: 3, halfFloor: 8, slope: 1.05, crossing: { x: -400, z: -1088 } };
GORGE.cum = lineLengths(GORGE.line);
/** Soll-Sohle der Schlucht bei Bogenlaenge-Anteil t (0 Kopf .. 1 Muendung). */
export const gorgeFloor = (t) => GORGE.floorMouth + (GORGE.floorHead - GORGE.floorMouth) * Math.pow(1 - t, 1.5);

// ---- Tagebau-Restloch (Canyon 1, Sueden): Ellipse mit 6 Terrassenstufen, Restsee im Grund --------------------------------------------
const pr = 0.25;
export const PIT = { x: -470, z: 1100, rx: 270, ry: 210, rot: pr, cos: Math.cos(pr), sin: Math.sin(pr), rim: 36, floor: -4, steps: 6, floorFrac: 0.28 };
/** Weltpunkt der Pit-Ellipse bei lokalen Koordinaten (ex, ey) in Einheiten von rx/ry. */
export const pitPoint = (ex, ey) => ({ x: PIT.x + ex * PIT.rx * PIT.cos - ey * PIT.ry * PIT.sin, z: PIT.z + ex * PIT.rx * PIT.sin + ey * PIT.ry * PIT.cos });

// ---- Berge: Gipfelzuschlag a (m ueber dem Grundniveau), Radius r (Gauss), Namen laut Vorschau -----------------------------------------
export const PEAKS = [
  { id: 'hirschkamm', name: 'Hirschkamm', x: 780, z: -1110, r: 360, a: 150 },
  { id: 'schwarzer-berg', name: 'Schwarzer Berg', x: -930, z: 900, r: 390, a: 145 },
  { id: 'eulenberg', name: 'Eulenberg', x: 1050, z: 960, r: 300, a: 125 },
  { id: 'moraenenkamm', name: 'Moränenkamm', x: -330, z: -1270, r: 260, a: 62 },
  { id: 'kiefernhoehe', name: 'Kiefernhöhe', x: -720, z: -600, r: 270, a: 70 },
  { id: 'sandruecken', name: 'Sandrücken', x: 420, z: 1080, r: 240, a: 85 },
];
/** Endmoraenenwall im Norden (E-W): z0 + 50 sin(x/250), Breite w, Hoehe a, laeuft an den Enden aus. */
export const MORAINE = { z0: -1180, w: 250, a: 34, x0: -1000, x1: 650 };

// ---- Basen = Flugfelder (je Fraktion eins), Rollbahn 700 x 30 m; yaw = Startrichtung (maps/airfield.js) -------------------------------------
export const BASES = { A: { x: -1150, z: -30, radius: 32, height: 0 }, B: { x: 1150, z: 30, radius: 32, height: 0 } };
export const AIRFIELD_DEFS = [
  { team: 'A', id: 'kiefernwalde', name: 'Fliegerhorst Kiefernwalde', x: -1230, z: 0, yaw: -0.1, len: 700, width: 30 },
  { team: 'B', id: 'rohrbach', name: 'Agrarflugplatz Rohrbach', x: 1230, z: -30, yaw: -(Math.PI - 0.14), len: 700, width: 30 },
];

// ---- Stuetzpunkte A-G in 3 Sektoren (Namen laut Vorschau; B steht auf einer Terrasse des Tagebaus) -----------------------------------
const pitB = pitPoint(0, -0.62);
export const FLAGS = [
  { id: 'A', name: 'Kasernenruine', sector: 'west', x: -840, z: 360 },
  { id: 'B', name: 'Förderbrücke Tagebau', sector: 'west', x: Math.round(pitB.x), z: Math.round(pitB.z) },
  { id: 'C', name: 'Aussichtsturm Moränenkamm', sector: 'mitte', x: -330, z: -1235 },
  { id: 'D', name: 'Schleuse Eulenwehr', sector: 'mitte', x: 30, z: -352 },
  { id: 'E', name: 'Bahnhof Havelfeld', sector: 'mitte', x: 45, z: 262 },
  { id: 'F', name: 'Windpark Heidewind', sector: 'ost', x: 850, z: -745 },
  { id: 'G', name: 'Lindenhain', sector: 'ost', x: 840, z: 600 },
];
export const SECTORS = [
  { id: 'west', name: 'Westsektor', flags: ['A', 'B'] },
  { id: 'mitte', name: 'Mittelsektor', flags: ['C', 'D', 'E'] },
  { id: 'ost', name: 'Ostsektor', flags: ['F', 'G'] },
];

// ---- Querungen von Fluss und Kanal: Bett wird dort auf Watttiefe angehoben (Bruecken/Wehr stehen in E6 darueber), Strassen laufen exakt hindurch
/** kind: bridge | lock | ford. z fuer Flussquerungen (x = riverX(z)); fuer den Kanal x,z des Suchpunkts (naechster Kanalpunkt). */
const RAW_CROSSINGS = [
  { id: 'strasse', kind: 'bridge', name: 'Straßenbrücke', over: 'river', z: 15, bed: -1.9 },
  { id: 'bahn', kind: 'bridge', name: 'Bahnbrücke', over: 'river', z: 285, bed: -1.9 },
  { id: 'dorf', kind: 'bridge', name: 'Dorfbrücke', over: 'river', z: 900, bed: -1.9 },
  { id: 'schleuse', kind: 'lock', name: 'Schleusentor Eulenwehr', over: 'river', z: -390, bed: -1.8 },
  { id: 'furt-nord', kind: 'ford', name: 'Furt Seenkette', over: 'river', z: -945, bed: -1.5 },
  { id: 'furt-sued', kind: 'ford', name: 'Furt Erlenbruch', over: 'river', z: 1050, bed: -1.5 },
  { id: 'kanal', kind: 'bridge', name: 'Kanalbrücke', over: 'canal', x: 700, z: -545, bed: -1.9 },
];
export const CROSSINGS = RAW_CROSSINGS.map((c) => {
  if (c.over === 'river') return { ...c, x: Math.round(riverX(c.z)) };
  const n = nearestOn(CANAL.line, CANAL.cum, c.x, c.z);
  return { ...c, x: Math.round(n.x), z: Math.round(n.z) };
});
export const crossing = (id) => CROSSINGS.find((c) => c.id === id);
