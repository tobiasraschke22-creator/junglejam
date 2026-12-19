// Havelheide sites (Bauplan 19 E5): villages, named places and pads for the buildings of E6, power line, airfield data. Pure data.
// E6 builds the houses, the bridge, the wind park etc. on these pads; nothing here is a structure yet.
import { FLAGS, AIRFIELD_DEFS, pitPoint, PIT } from './plan.js';

const flag = (id) => FLAGS.find((f) => f.id === id);
/** Angerdoerfer (Vorschau): r = flache Dorffläche, church = Feldsteinkirche, pond = Dorfteich. Lindenhain = Stuetzpunkt G. */
export const VILLAGES = [
  { id: 'elsenbruch', name: 'Elsenbruch', x: -900, z: -780, r: 60, church: true },
  { id: 'birkenfelde', name: 'Birkenfelde', x: -480, z: -240, r: 60, church: true },
  { id: 'moorlinde', name: 'Moorlinde', x: -600, z: 660, r: 60 },
  { id: 'kraehenhorst', name: 'Krähenhorst', x: 470, z: -330, r: 60, church: true },
  { id: 'sandkrug', name: 'Sandkrug', x: 510, z: 0, r: 60 },
  { id: 'lindenhain', name: 'Lindenhain', x: flag('G').x, z: flag('G').z, r: 70, church: true },
];

/** Benannte Orte fuer E6 (Bebauung/Landmarken); pad = flache Flaeche (Radius, Rampe), fehlt = kein Eingriff ins Gelaende. */
export const SITES = {
  kaserne: { name: 'Kasernenruine', x: -840, z: 360, pad: [42, 26] },
  bahnhof: { name: 'Bahnhof Havelfeld', x: 45, z: 262, pad: [34, 22] },
  schleuse: { name: 'Schleuse Eulenwehr', x: 18, z: -372, pad: [26, 16] },
  turm: { name: 'Aussichtsturm Moränenkamm', x: -330, z: -1235, pad: [16, 18] },
  windpark: { name: 'Windpark Heidewind', x: 850, z: -745, pad: [16, 30] },
  gutshof: { name: 'Gutshof Rohrbach mit Park', x: 1040, z: 170, pad: [48, 26] },
  solarfeld: { name: 'Solarfeld', x: 470, z: 720, pad: [85, 30] },
  kiesgrube: { name: 'Kiesgrube', x: -260, z: 590, pad: null },
  tagebau: { name: 'Tagebau-Restloch', x: PIT.x, z: PIT.z, pad: null },
};
/** Foerderbruecke: Achse ueber den Tagebau (Endpunkte auf der Kante), Stuetzpunkt B steht auf der Terrasse darunter. E6 baut sie, E5 haelt Daten. */
export const CONVEYOR = { from: [-705, 1125], to: [-135, 1005], mid: [pitPoint(0, 0).x, pitPoint(0, 0).z] };
/** Hochspannungstrasse (Masten alle ~170 m, E6). */
export const POWER_LINE = [[-1500, 900], [-900, 780], [-300, 780], [600, 780], [1500, 960]];
/** Windpark: Ringmitte und Radius, 12 Windraeder in E6 auf dem Hoehenzug nordwestlich des Hirschkamms. */
export const WINDPARK = { x: 840, z: -900, count: 12, spread: 260 };
export const AIRFIELD_SITES = AIRFIELD_DEFS.map((f) => ({ team: f.team, id: f.id, name: f.name }));
