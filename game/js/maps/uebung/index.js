// Übungsgelände für applyMap(): ebene Fläche im Dschungel, immer als Sandkasten (keine Gegner, keine Wertung).
import { smoothstep } from '../../core/noise.js';
import { defineVariant } from '../variant.js';
import { RANGE_LAYOUT, PAD_R, GROUND } from './layout.js';

/** Kugelfang hinter den 100-m-Zielen. */
const berm = (x, z, h) => h + 5 * smoothstep(60, 64, z) * (1 - smoothstep(66, 71, z)) * (1 - smoothstep(14, 19, Math.abs(x + 3)));
const flat = (x, z) => { const r = Math.hypot(x, z); return r < PAD_R ? { rock: 0, dirt: 0.75 * (1 - smoothstep(PAD_R - 30, PAD_R, r)) } : null; };

export const UEBUNG = {
  ...defineVariant({
    id: 'uebung', label: 'Übungsgelände', description: 'Schießbahn, Trümmerhof, Parcours und Fahrzeuge, ohne Gegner.',
    layout: RANGE_LAYOUT,
    terrain: { hillAmp: 3, baseY: GROUND, plateaus: [{ x: 0, z: 0, radius: PAD_R, height: GROUND, rampRadius: PAD_R + 10 }], mods: [berm] },
    features: { temple: false, water: false, bridges: false, piers: false, swamp: false, surface: flat, noVeg: (x, z) => Math.hypot(x, z) < PAD_R - 4, extras: () => import('./extras.js') },
  }),
  FORCE: { mode: 'sandbox' },
};
