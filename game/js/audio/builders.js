// Sound builders: create fresh random layers on every play (format: see recipes.js).
import { rnd, LOUD, MID } from './recipe-kit.js';

// Builders create fresh random layers each time.
export const BUILDERS = {
  wood_break: () => {
    const L = [
      { n: 'b', ft: 'lp', f: 210, f2: 90, a: 0.002, d: 0.28, v: 1.0 },
      { n: 'w', ft: 'hp', f: 2500, a: 0.02, d: 0.25, v: 0.28, at: 0.1, hi: true },
    ];
    for (let i = 0; i < 4; i++) {
      L.push({ n: 'w', ft: 'bp', f: rnd(800, 1800), q: 1.6, a: 0.001, d: rnd(0.05, 0.1), v: rnd(0.5, 0.9), at: i * rnd(0.04, 0.08) });
    }
    return { ...MID, ref: 8, layers: L };
  },
  stone_break: () => {
    const L = [
      { n: 'b', ft: 'lp', f: 360, f2: 100, a: 0.002, d: 0.5, v: 1.1 },
      { n: 'w', ft: 'bp', f: 1800, q: 0.8, a: 0.001, d: 0.2, v: 0.5 },
      { t: 'sine', f: 90, f2: 40, a: 0.002, d: 0.4, v: 0.7 },
    ];
    for (let i = 0; i < 5; i++) {
      L.push({ n: 'w', ft: 'bp', f: rnd(1200, 3200), q: 3, a: 0.001, d: 0.03, v: rnd(0.2, 0.4), at: rnd(0.1, 0.55), hi: true });
    }
    return { ...MID, ref: 10, roll: 0.8, layers: L };
  },
  fire_crackle: () => {
    const L = [
      { n: 'w', ft: 'hp', f: 3200, a: 0.08, d: 0.9, v: 0.12 },
      { n: 'b', ft: 'lp', f: 420, f2: 260, a: 0.06, d: 0.95, v: 0.35 },
    ];
    const n = 9 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) {
      L.push({ n: 'w', ft: 'bp', f: rnd(1400, 5200), q: 3, a: 0.0008, d: rnd(0.008, 0.03), v: rnd(0.3, 0.8), at: Math.random() * 0.95, hi: i > 5 });
      if (Math.random() < 0.4) L.push({ n: 'b', ft: 'lp', f: rnd(300, 700), a: 0.001, d: 0.04, v: rnd(0.3, 0.6), at: Math.random() * 0.95 });
    }
    return { vol: 1.1, ref: 4, roll: 1.2, max: 80, lp: true, pri: 0, layers: L };
  },
  explosion: () => {
    // crack, punch and deep pressure wave, rolling echo; close by also earth and stones raining down (different every time)
    const p = rnd(0.88, 1.12), L = [
      { n: 'w', ft: 'hp', f: 2600, a: 0.0008, d: 0.07, v: 0.7, hi: true },
      { n: 'w', ft: 'bp', f: 1500 * p, f2: 240, q: 0.5, a: 0.001, d: 0.3, v: 1.0 },
      { t: 'tri', f: 150 * p, f2: 34, a: 0.001, d: 0.34, v: 1.1 },
      { t: 'sine', f: 74 * p, f2: 23, a: 0.004, d: 1.5, v: 1.45 },
      { n: 'b', ft: 'lp', f: 2600 * p, f2: 110, q: 0.5, a: 0.002, d: 1.5, v: 1.35 },
      { n: 'b', ft: 'lp', f: 280, f2: 60, a: 0.12, d: 2.8, v: 0.6, at: 0.22 },
      { n: 'b', ft: 'lp', f: 460, f2: 90, a: 0.05, d: 1.5, v: 0.34, at: rnd(0.45, 0.65), hi: true },
    ];
    for (let i = 0; i < 6; i++) L.push({ n: i % 2 ? 'b' : 'w', ft: 'bp', f: i % 2 ? rnd(260, 520) : rnd(900, 2600), q: 1.8, a: 0.001, d: rnd(0.03, 0.08), v: rnd(0.25, 0.55), at: rnd(0.7, 1.9), hi: true });
    return { ...LOUD, layers: L };
  },
  thunder: () => {
    // sharp crack, then 3-5 rolling swells of different length / depth (3-5 s in total)
    const L = [
      { n: 'w', ft: 'bp', f: 1400, f2: 300, q: 0.6, a: 0.002, d: 0.35, v: 0.8 },
      { n: 'b', ft: 'lp', f: 900, f2: 200, a: 0.004, d: 0.8, v: 1.0 },
    ];
    const swells = 3 + Math.floor(Math.random() * 3);
    let t = 0.15;
    for (let i = 0; i < swells; i++) {
      const d = rnd(0.9, 2.0), f = rnd(260, 520);
      L.push({ n: 'b', ft: 'lp', f, f2: f * 0.3, a: rnd(0.1, 0.4), d, v: rnd(0.5, 1.0) * (1 - i * 0.12), at: t });
      L.push({ t: 'sine', f: rnd(45, 70), f2: rnd(28, 40), a: 0.2, d: d * 0.9, v: rnd(0.3, 0.6), at: t });
      t += rnd(0.3, 0.9);
    }
    return { vol: 1, ref: 1, roll: 0, max: 1e9, lp: false, pri: 3, layers: L };
  },
  debris: () => {
    const L = [];
    const n = 4 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      L.push({ n: 'w', ft: 'bp', f: rnd(700, 3200), q: 2.5, a: 0.001, d: rnd(0.02, 0.05), v: rnd(0.2, 0.5), at: rnd(0, 0.45), hi: i > 2 });
    }
    L.push({ n: 'b', ft: 'lp', f: 300, a: 0.002, d: 0.1, v: 0.5 });
    return { ...MID, vol: 0.8, ref: 6, layers: L };
  },
};
