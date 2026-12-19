// Testkarte „bigtest“ (Bauplan 19 E3): 3 x 3 km zum Messen der Großwelt-Grundlage (Höhenraster 2 m, Makro-Netz + Nav-Kacheln).
// Nur per URL (?test=1&bigtest=1&map=bigtest). Reine Daten: Basen West/Ost, 5 Flaggen, 3 Routen, Fluss Nord-Süd mit Furten,
// zwei Bergkämme Nord-Süd mit Pässen an den Routen, zwei Dörfer. x läuft West -> Ost (Team A West, Team B Ost).
export const SIZE = 3000;
export const HALF = SIZE / 2;

/** Fluss x(z) = 90 sin(z / 380), Bett -3,2 (1,8 m tief = nur an den Furten passierbar), Furt-Bett -1,35. */
export const RIVER = { baseX: 0, amp: 90, period: 380, halfWidth: 10, bankWidth: 16, bedY: -3.2 };
export const FORD_Y = -1.35;
export const riverX = (z) => RIVER.baseX + RIVER.amp * Math.sin(z / RIVER.period);

export const BASES = {
  A: { x: -1300, z: 0, radius: 30, height: 0 },
  B: { x: 1300, z: 0, radius: 30, height: 0 },
};

export const FLAGS = [
  { id: 'A', name: 'Westdorf', x: -1050, z: 350 },
  { id: 'B', name: 'Nordhang', x: -450, z: -650 },
  { id: 'C', name: 'Flussfurt', x: -60, z: 0 },
  { id: 'D', name: 'Südhang', x: 450, z: 650 },
  { id: 'E', name: 'Ostdorf', x: 1050, z: -350 },
];

/** Dörfer: flache Fläche (Radius r) mit Häusern im Ring (layout.js). */
export const VILLAGES = [{ x: -1130, z: 430, r: 70 }, { x: 1130, z: -430, r: 70 }];

/** Bergkämme Nord-Süd (x(z) = cx + 70 sin(z / 260)), Höhe ~110-150 m über Grund, Pässe an den Routen (terrain.js). */
export const RIDGES = [{ cx: -720, width: 170, height: 120 }, { cx: 720, width: 170, height: 120 }];

const center = [[-1300, 0], [-1170, 170], [-1050, 350], [-760, 260], [-420, 110], [-60, 0], [300, -90], [700, -220], [1050, -350], [1170, -170], [1300, 0]];
const north = [[-1300, 0], [-1100, -260], [-800, -520], [-450, -650], [-100, -720], [300, -660], [700, -520], [1050, -350]];
const south = [[-1050, 350], [-700, 540], [-300, 700], [100, 720], [450, 650], [800, 460], [1100, 220], [1300, 0]];
/** Routen (Bots und Straßen): die KI kennt die Namen west / center / east. */
export const LANES = { center, west: north, east: south };
export const CROSS_PATHS = [[[-450, -650], [-420, 110]], [[450, 650], [300, -90]]];
export const ROADS = [...Object.values(LANES), ...CROSS_PATHS];

/** Furten: wo eine Straße den Fluss kreuzt (einmal beim Laden ausgerechnet). */
export const FORDS = [];
for (const line of ROADS) {
  for (let i = 0; i + 1 < line.length; i++) {
    const [x0, z0] = line[i], [x1, z1] = line[i + 1], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 4);
    let prev = x0 - riverX(z0);
    for (let k = 1; k <= n; k++) {
      const t = k / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, d = x - riverX(z);
      if ((d > 0) !== (prev > 0)) FORDS.push({ x, z });
      prev = d;
    }
  }
}
