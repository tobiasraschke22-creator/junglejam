// Havelheide roads (Bauplan 19 E5): three lanes Basis A -> Basis B (the AI knows west / center / east), cross roads, railway and fire-break
// trails. Every road crosses the river / canal only at a CROSSINGS node (checked by tools/havelheide-nav.mjs --roads).
import { crossing, FLAGS, BASES } from './plan.js';

const at = (id) => { const c = crossing(id); return [c.x, c.z]; };
const off = (id, dx, dz = 0) => { const c = crossing(id); return [c.x + dx, c.z + dz]; };
const flag = (id) => { const f = FLAGS.find((q) => q.id === id); return [f.x, f.z]; };
const BA = [BASES.A.x, BASES.A.z], BB = [BASES.B.x, BASES.B.z];

/** Nordroute (key west): Basis A -> Elsenbruch -> Birkenfelde -> Schleusentor (Eulenwehr) -> Kanalstrasse -> Kanalbruecke -> Windpark -> Basis B. */
const NORTH = [BA, [-1170, -300], [-1050, -600], [-900, -780], [-660, -510], [-480, -240], [-240, -345], [-110, -372], at('schleuse'), flag('D'), [270, -420], [560, -490], off('kanal', -12, 45), at('kanal'), off('kanal', 12, -48), [760, -700], flag('F'), [950, -770], [1100, -710], [1160, -450], [1140, -250], [1130, -100], BB];
/** Hauptstrasse (key center): Basis A -> Kasernenstrasse -> Strassenbruecke -> Sandkrug -> Basis B. */
const CENTER = [BA, [-1110, 60], [-1080, 150], [-900, 220], [-720, 240], [-540, 205], [-360, 165], [-200, 95], off('strasse', -50, 18), at('strasse'), off('strasse', 50, 6), [150, 45], [300, 60], [510, 0], [840, 0], [1080, 0], BB];
/** Suedroute (key east): Basis A -> Kasernenruine -> Moorlinde -> Dorfbruecke -> Lindenhain -> Basis B. */
const SOUTH = [BA, [-1110, 60], [-1080, 150], [-960, 290], flag('A'), [-690, 540], [-600, 660], [-420, 780], [-240, 850], off('dorf', -60, -10), at('dorf'), off('dorf', 60, 10), [360, 900], [600, 750], flag('G'), [1000, 400], [1100, 200], BB];
export const LANES = { west: NORTH, center: CENTER, east: SOUTH };

export const CROSS_PATHS = [
  [flag('D'), [100, -300], [130, -170], [110, -40], [60, 20], off('strasse', 50, 6)],            // east bank: Schleuse -> Strassenbruecke
  [[-900, -780], [-600, -1020], [-420, -1085], flag('C')],                                   // Elsenbruch -> Schluchtuebergang -> Aussichtsturm
  [[-480, -240], [-390, 0], [-360, 165]],                                                        // Birkenfelde -> Hauptstrasse
  [[470, -330], [500, -200], [510, 0]],                                                          // Kraehenhorst -> Sandkrug
  [[470, -330], [400, -400], [270, -420]],                                                       // Kraehenhorst -> Kanalstrasse
  [flag('G'), [720, 300], [510, 0]],                                                             // Lindenhain -> Sandkrug
  [off('strasse', 50, 6), [80, 140], flag('E')],                                                 // Hauptstrasse -> Bahnhof (Ostufer)
  [flag('E'), off('bahn', 45, 10), at('bahn'), off('bahn', -45, 15), [-120, 480], [-150, 690], [-110, 820], off('dorf', -60, -10)],   // Bahnhof -> Bahnbruecke -> Westufer -> Dorfbruecke
  [off('dorf', -60, -10), [-170, 1010], flag('B')],                                              // Dorfbruecke -> Tagebau (Terrasse, Foerderbruecke)
  [flag('F'), [900, -980], [960, -1140]],                                                        // Windpark -> Hirschkamm
];

/** Ost-West-Bahntrasse (Gleis, in E6 gebaut): flach abgeflacht wie eine Strasse, kreuzt den Fluss an der Bahnbruecke. */
export const RAILS = [[[-1500, 500], [-900, 480], [-450, 420], off('bahn', -200, 80), off('bahn', -60, 12), at('bahn'), off('bahn', 60, 12), [450, 380], [900, 470], [1500, 440]]];

/** Brandschneisen und Waldwege (kein Strassenbelag, nur Wegekosten und Waldfreihaltung in E6). */
export const TRAILS = [
  [[-1200, -600], [-900, -440], [-600, -480]], [[300, 600], [420, 360], [660, 400]], [[-780, 600], [-600, 780], [-300, 900]],
  [[240, -900], [360, -540], [600, -300]], [[-660, -150], [-600, 120]], [[240, 1260], [600, 1140], [900, 1260]],
];
export const ROADS = [...Object.values(LANES), ...CROSS_PATHS];
