// Eigene Klänge der Arsenal-Waffen und der Untergründe (Format: recipes.js).
import { GUN, NEAR, UI } from './recipe-kit.js';

export const RECIPES_GUNS = {
  // Maschinengewehr: schwer, metallisch ratternd
  gun_lmg: { ...GUN, ref: 16, max: 340, layers: [
    { n: 'w', ft: 'hp', f: 1700, q: 0.7, a: 0.001, d: 0.05, v: 0.5, hi: true },
    { n: 'w', ft: 'bp', f: 950, f2: 340, q: 0.6, a: 0.001, d: 0.17, v: 0.9, r: 0.08 },
    { t: 'sine', f: 140, f2: 38, a: 0.001, d: 0.16, v: 1.05, r: 0.05 },
    { t: 'tri', f: 1450, f2: 1200, a: 0.001, d: 0.04, v: 0.12, at: 0.035, r: 0.1, hi: true },
    { n: 'b', ft: 'lp', f: 800, f2: 160, a: 0.005, d: 0.6, v: 0.5, at: 0.03 },
  ] },
  // Schrotflinte: breiter, dumpfer Schlag, danach Repetieren
  gun_shotgun: { ...GUN, vol: 1.1, ref: 16, max: 300, layers: [
    { n: 'w', ft: 'bp', f: 620, f2: 190, q: 0.4, a: 0.001, d: 0.26, v: 1.1 },
    { n: 'w', ft: 'hp', f: 1800, a: 0.001, d: 0.05, v: 0.45, hi: true },
    { t: 'sine', f: 100, f2: 30, a: 0.001, d: 0.28, v: 1.2 },
    { n: 'b', ft: 'lp', f: 600, f2: 110, a: 0.01, d: 0.8, v: 0.5, at: 0.04 },
    { n: 'w', ft: 'bp', f: 2100, q: 3, a: 0.001, d: 0.04, v: 0.3, at: 0.34, hi: true },
    { n: 'w', ft: 'bp', f: 2700, q: 3, a: 0.001, d: 0.035, v: 0.32, at: 0.47, hi: true },
  ] },
  // Präzisionsgewehr: trocken und hart
  gun_dmr: { ...GUN, vol: 1.05, ref: 18, roll: 0.42, max: 380, layers: [
    { n: 'w', ft: 'hp', f: 2300, q: 0.7, a: 0.001, d: 0.06, v: 0.65, hi: true },
    { n: 'w', ft: 'bp', f: 1050, f2: 360, q: 0.6, a: 0.001, d: 0.2, v: 0.95 },
    { t: 'sine', f: 150, f2: 38, a: 0.001, d: 0.2, v: 1.0 },
    { n: 'b', ft: 'lp', f: 750, f2: 140, a: 0.01, d: 0.95, v: 0.5, at: 0.05 },
  ] },
  // kleine, sehr schnelle Maschinenpistole
  gun_pdw: { ...GUN, vol: 0.85, ref: 10, roll: 0.6, max: 220, layers: [
    { n: 'w', ft: 'hp', f: 3400, q: 0.7, a: 0.001, d: 0.028, v: 0.55, hi: true },
    { n: 'w', ft: 'bp', f: 2100, f2: 900, q: 0.8, a: 0.001, d: 0.075, v: 0.8, r: 0.1 },
    { t: 'sine', f: 280, f2: 90, a: 0.001, d: 0.07, v: 0.7, r: 0.06 },
    { n: 'b', ft: 'lp', f: 1100, f2: 300, a: 0.004, d: 0.24, v: 0.32, at: 0.02 },
  ] },
  // Weitschussgewehr: gewaltig, langes Rollen
  gun_heavy: { ...GUN, vol: 1.2, ref: 24, roll: 0.32, max: 460, layers: [
    { n: 'w', ft: 'hp', f: 1200, q: 0.7, a: 0.001, d: 0.08, v: 0.65, hi: true },
    { n: 'w', ft: 'bp', f: 620, f2: 180, q: 0.5, a: 0.001, d: 0.38, v: 1.0 },
    { t: 'sine', f: 96, f2: 24, a: 0.001, d: 0.45, v: 1.25 },
    { n: 'b', ft: 'lp', f: 600, f2: 90, a: 0.01, d: 1.6, v: 0.6, at: 0.04 },
    { n: 'b', ft: 'lp', f: 330, f2: 80, a: 0.08, d: 1.8, v: 0.35, at: 0.4 },
  ] },
  // die letzten Schüsse im Magazin: heller Metallklang über dem Schuss
  mag_low: { ...UI, vol: 0.5, pri: 2, layers: [
    { t: 'tri', f: 2100, f2: 1900, a: 0.001, d: 0.07, v: 0.3 },
    { n: 'w', ft: 'bp', f: 4200, q: 6, a: 0.001, d: 0.02, v: 0.4 },
  ] },
  footstep_stone: { ...NEAR, vol: 0.8, layers: [
    { n: 'b', ft: 'lp', f: 420, f2: 200, a: 0.001, d: 0.05, v: 0.8, r: 0.2 },
    { n: 'w', ft: 'bp', f: 2600, q: 1.4, a: 0.001, d: 0.028, v: 0.3, r: 0.25 },
    { n: 'w', ft: 'hp', f: 3600, a: 0.004, d: 0.05, v: 0.06, at: 0.03, hi: true },
  ] },
  footstep_wood: { ...NEAR, vol: 0.9, layers: [
    { t: 'sine', f: 165, f2: 105, a: 0.001, d: 0.09, v: 0.6, r: 0.2 },
    { n: 'b', ft: 'lp', f: 480, f2: 220, a: 0.001, d: 0.07, v: 0.8, r: 0.2 },
    { n: 'w', ft: 'bp', f: 1300, q: 2, a: 0.001, d: 0.03, v: 0.18, r: 0.3, hi: true },
  ] },
  footstep_metal: { ...NEAR, vol: 0.8, layers: [
    { t: 'sine', f: 540, a: 0.001, d: 0.16, v: 0.14, r: 0.15 },
    { t: 'sine', f: 910, a: 0.001, d: 0.1, v: 0.08, r: 0.15, hi: true },
    { n: 'b', ft: 'lp', f: 420, a: 0.001, d: 0.06, v: 0.8, r: 0.2 },
    { n: 'w', ft: 'bp', f: 3000, q: 2, a: 0.001, d: 0.02, v: 0.25, r: 0.2 },
  ] },
};
