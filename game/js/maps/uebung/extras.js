// Feste Bauten des Übungsgeländes: Dach über dem Schützenstand und die Hindernisse des Parcours (springen, ducken, kriechen, klettern).
import { ExtraKit } from '../../world/extras-kit.js';
import { COURSE, LINE_Z, MARKS } from './layout.js';

export function buildExtras(ctx, mats) {
  const k = new ExtraKit(ctx, mats), y = k.h(0, LINE_Z), dark = [0.62, 0.56, 0.46];
  for (const x of [-12.5, -4.6, 4.6, 12.5]) for (const z of [LINE_Z - 5, LINE_Z + 0.9]) k.box('wood', x, y + 1.5, z, 0.12, 1.5, 0.12, 0, { tint: dark });
  k.box('wood', 0, y + 3.08, LINE_Z - 2.05, 13, 0.08, 3.5, 0, { tint: [0.8, 0.74, 0.62] });
  for (const m of MARKS) k.box('wood', -12.4, k.h(-12.4, LINE_Z + m) + 0.75, LINE_Z + m + 0.08, 0.05, 0.75, 0.05, 0, { tint: dark });   // Pfosten der Entfernungstafeln
  const c = COURSE, w = c.w, box = (z, y0, y1, d, kind = 'wood', half = w) => k.box(kind, c.x, y + (y0 + y1) / 2, z, half, (y1 - y0) / 2, d);
  for (const s of [-1, 1]) {
    k.box('wood', c.x + s * (w + 0.15), y + 0.45, (c.start + c.end) / 2, 0.08, 0.45, (c.end - c.start) / 2, 0, { tint: dark });   // Seitenbande
    for (const z of [c.start, c.end]) k.box('wood', c.x + s * (w + 0.15), y + 1.6, z, 0.14, 1.6, 0.14, 0, { tint: dark });
  }
  for (const z of [c.start, c.end]) box(z, 3.0, 3.3, 0.12);                                                                       // Tore
  box(-31, 0, 0.8, 0.2, 'stone'); box(-28, 0, 0.8, 0.2, 'stone');                                                              // springen
  box(-22, 1.35, 2.5, 0.8); box(-20.6, 1.35, 2.5, 0.2);                                                                              // ducken
  box(-11, 0.82, 1.5, 2.2, 'stone');                                                                                               // kriechen
  box(0, 0, 0.8, 0.5, 'stone'); box(1.6, 0, 1.55, 1.1, 'stone');                                                               // klettern
  for (const [x, z] of [[-1.3, 6], [1.2, 8], [-1.0, 10]]) k.box('wood', c.x + x, y + 0.55, z, 1.2, 0.55, 0.15, 0, { tint: dark });    // Slalom
  return k.finish();
}
