// Havelheide im Winter: Gelände, Orte, Stützpunkte und Regeln der Havelheide unter Schnee. Nur Farben, Licht und Schneefall sind anders.
import { HAVELHEIDE } from '../havelheide/index.js';

const DAY = { dir: [0.62, 0.34, -0.5], sun: 3.1, light: [1, 0.93, 0.84], hemi: 1.35, hemiSky: 0xc4d6ea, hemiGround: 0x9aa4b2, horizon: 0xdfe6ee, zenith: 0x7f9dbd, fog: 1.05 };

export const HAVELHEIDE_WINTER = {
  ...HAVELHEIDE,
  id: 'havelheide-winter', label: 'Havelheide · Winter',
  description: 'Die Großschlacht-Karte unter Schnee: weiße Felder und Wälder, geräumte Wege, vereiste Ufer, Schneefall.',
  FEATURES: { ...HAVELHEIDE.FEATURES, snow: 0.96, grassTint: [1.5, 1.15, 1.1], tod: { day: DAY } },
};
