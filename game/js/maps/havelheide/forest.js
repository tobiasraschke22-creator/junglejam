// Havelheide forest hook (streamed by world/veg-stream.js, budget table in ARCHITECTURE.md, Leistungsgrenzen): five plant kinds, decided by nature.js pick().
// 0 Kiefer (dark pine forest), 1 Birke, 2 Eiche/Erle/Linde, 3 Strauch (Heidekraut, Wacholder, Unterholz, Hecken), 4 Schilf (Ufer).
// Index of the level lists = Niedrig, Mittel, Hoch, Ultra. Cell 7 m (candidate spacing; nature.js scales the tree chance to keep the density).
import { pick, pickCover } from './nature.js';

const kind = (o) => ({ nearMul: 1, sink: 0.2, far: null, unitH: 14, unitR: 3.2, ...o });
export const FOREST = {
  tile: 126, cell: 7, seed: 0x4a7e1, scale: [0.75, 1.4], pick, budgetMs: 4,
  // Bodenbewuchs (Bauplan 19 E13): eigenes feines Raster, nur ab Mittel (Niedrig: R = 0, kostet nichts), nicht aus der Luft (> 90 m über dem Boden)
  cover: { cell: 3.4, R: [0, 150, 200, 240], budgetMs: 2, maxHeight: 90, pick: pickCover },
  closeR: [28, 48, 62, 85],   // detailed models with shadows
  nearR: [150, 220, 300, 360], farR: [700, 900, 1200, 1500],
  capNear: [1400, 2400, 3400, 4600], capFar: [9000, 13000, 19000, 26000],
  kinds: [
    kind({ geo: 'pine-card', far: 'bake', capClose: [160, 380, 560, 800], capNear: [1100, 1900, 2700, 3700], scale: [0.85, 1.45], tintA: [0.8, 0.86, 0.82], tintB: [1.12, 1.08, 0.92] }),
    kind({ geo: 'birch-card', far: 'bake', capClose: [90, 220, 320, 460], capNear: [450, 800, 1200, 1700], scale: [0.85, 1.35], tintA: [0.85, 0.92, 0.75], tintB: [1.12, 1.02, 0.8] }),
    kind({ geo: 'oak-card', far: 'bake', capClose: [90, 220, 320, 460], capNear: [450, 800, 1200, 1700], scale: [0.85, 1.4], tintA: [0.78, 0.88, 0.75], tintB: [1.15, 1.05, 0.82] }),
    kind({ geo: 'bush-card', nearMul: 0.6, sink: 0.1, capClose: [120, 320, 480, 700], capNear: [900, 1400, 2000, 2800], scale: [0.75, 1.5], tintA: [0.95, 0.72, 0.62], tintB: [0.8, 1, 0.75] }),
    kind({ geo: 'reed', nearMul: 0.7, sink: 0.05, capNear: [700, 1000, 1400, 1800], scale: [0.8, 1.3], tintA: [0.62, 0.5, 0.36], tintB: [0.5, 0.56, 0.42] }),
    // ground cover (kind 5-7, cover: true): heather / grass tuft = crossed alpha cards (12 tris, both sides), young pine = small spruce model
    kind({ geo: 'heather', cover: true, nearMul: 0.62, sink: 0.04, capNear: [1, 1800, 2700, 3600], scale: [0.7, 1.3], tintA: [0.85, 0.78, 0.9], tintB: [1.25, 1.1, 1.1], unitH: 0.6, unitR: 0.6 }),
    kind({ geo: 'tuft', cover: true, nearMul: 0.5, sink: 0.04, capNear: [1, 1800, 2700, 3600], scale: [0.8, 1.4], tintA: [0.42, 0.4, 0.3], tintB: [0.62, 0.5, 0.36], unitH: 0.85, unitR: 0.5 }),
    kind({ geo: 'spruce-card', cover: true, capClose: [1, 120, 180, 260], nearMul: 0.85, sink: 0.1, capNear: [1, 360, 520, 700], scale: [0.16, 0.34], tintA: [0.85, 1, 0.85], tintB: [1.3, 1.2, 1.0], unitH: 3, unitR: 1 }),
  ],
};
