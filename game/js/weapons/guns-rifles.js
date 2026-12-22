// First-person models of the arsenal and class rifles, built from the kit in guns-kit.js. Every gun has its own outline, furniture,
// magazine and sights; sight heights match ARSENAL_SET.ads (viewmodel-arsenal.js).
import { gun, bipod, drumMag } from './guns-kit.js';

/** "Hammerfeuer" LMG: long receiver with feed cover, carry handle, cooling sleeve, bipod and big drum. */
export const buildLmg = (M) => gun(M, {
  z0: -0.23, z1: 0.14, w: 0.05, y: 0.02, guard: ['round', -0.52], barrel: -0.74, br: 0.0115, muzzle: 'flash', stock: 'full', sight: 0.115, optic: ['irons', -0.54], zr: 0.07, mz: -0.07, md: 0.06, lz: -0.32, lw: 0.028, gas: false,
  mag: (m) => drumMag(m, M, -0.07, -0.112, 0.066, 0.07, 0.036),
  deco: (b) => {
    b.solid(M.dark, [[-0.21, 0.058], [0.03, 0.058], [0.03, 0.068], [0.018, 0.078], [-0.2, 0.078], [-0.21, 0.07]], 0.046, 0.003);                     // feed cover
    for (let i = 0; i < 4; i++) b.box(M.rubber, 0.03, 0.001, 0.006, 0, 0.0785, -0.18 + i * 0.016);
    b.solid(M.dark, [[-0.27, 0.05], [-0.25, 0.05], [-0.246, 0.098], [-0.15, 0.098], [-0.146, 0.11], [-0.262, 0.11], [-0.268, 0.1]], 0.012, 0.003, { x: 0.024 });   // carry handle beside the sight line
    b.solid(M.rubber, [[-0.248, 0.095], [-0.156, 0.095], [-0.156, 0.113], [-0.248, 0.113]], 0.018, 0.006, { x: 0.024, seg: 3 });
    bipod(b, M, -0.5, -0.008, 0.21);
    for (let i = 0; i < 5; i++) b.cylZ(M.brass, 0.0035, 0.0045, 0.045, -0.03, 0.036 - i * 0.012, -0.07, 8, 0, Math.PI / 2, 0);                        // belt links entering the side
  },
});

/** "Adler" marksman rifle: walnut furniture, slim long barrel, scope, short magazine. */
export const buildDmr = (M) => gun(M, {
  z0: -0.2, z1: 0.108, y: 0.012, fur: 'wood', guard: ['wood', -0.44], barrel: -0.76, br: 0.0088, muzzle: 'flash', stock: 'full', sight: 0.115, optic: ['scope', -0.045, 1], mz: -0.054, md: 0.05, lz: -0.3, lw: 0.03, ly: -0.012,
  mag: (m) => m.mag(M, M.metal, -0.054, -0.028, 0.09, 0.05, 0.024, 0.006, 2),
});

/** "Falke" long-range rifle: chassis with free-floating heavy barrel, thick suppressor, precision stock, bipod. */
export const buildLtr = (M) => gun(M, {
  z0: -0.24, z1: 0.12, w: 0.044, y: 0.026, fur: 'tan', body: 'dark', guard: ['hex', -0.5], barrel: -0.72, br: 0.0128, muzzle: 'long', stock: 'precision', sight: 0.12, optic: ['scope', -0.06, 1.2], mz: -0.08, md: 0.07, lz: -0.34, lw: 0.03, bolt: true, gas: false, rail: -0.25,
  deco: (b) => {
    b.solid(M.dark, [[-0.112, -0.05], [-0.044, -0.05], [-0.046, -0.092], [-0.108, -0.096]], 0.028, 0.003);
    b.solid(M.tan, [[-0.128, -0.014], [-0.03, -0.014], [-0.034, -0.058], [-0.124, -0.058]], 0.038, 0.004);
    bipod(b, M, -0.48, -0.012, 0.22);
    b.box(M.rubber, 0.012, 0.018, 0.07, 0.017, 0.034, -0.05);
  },
});

/** "Dreiklang": long burst rifle, ribbed handguard with three brass rings, tall iron sights. */
export const buildBurst = (M) => gun(M, {
  z0: -0.2, z1: 0.125, guard: ['round', -0.47], barrel: -0.74, muzzle: 'brake', stock: 'full', sight: 0.103, optic: ['irons', -0.495], mz: -0.075, lz: -0.34,
  mag: (m) => m.mag(M, M.metal, -0.075, -0.028, 0.145, 0.05, 0.025, 0.026),
  deco: (b) => {
    for (let i = 0; i < 3; i++) { const z = -0.33 - i * 0.045; b.turn(M.brass, [[0, z], [0.0286, z], [0.0286, z + 0.008], [0, z + 0.008]], 0.014, { seg: 14 }); }
    b.solid(M.dark, [[-0.03, 0.066], [0.06, 0.066], [0.05, 0.073], [-0.02, 0.073]], 0.024, 0.002);
  },
});

/** "Kurzschaft": bullpup, magazine behind the grip, smooth sand shell, short reflex sight. */
export const buildBullpup = (M) => ({ magRear: true, ...gun(M, {
  z0: -0.2, z1: 0.12, w: 0.044, fur: 'tan', body: 'dark', well: false, mag: (m) => m.mag(M, M.metal, 0.162, -0.03, 0.13, 0.052, 0.026, 0.022), guard: ['ribbed', -0.36], barrel: -0.58, muzzle: 'flash', sight: 0.105, optic: ['reflex', -0.05], lz: -0.27, lw: 0.026, port: -0.09,
  rearDeco: (r, z) => {
    r.solid(M.tan, [[z - 0.02, 0.056], [z + 0.16, 0.054], [z + 0.176, 0.044], [z + 0.182, -0.062], [z + 0.17, -0.072], [z + 0.085, -0.074], [z + 0.075, -0.04], [z + 0.0, -0.036], [z - 0.02, -0.016]], 0.05, 0.011, { seg: 3, crease: 1 });
    r.solid(M.rubber, [[z + 0.03, 0.05], [z + 0.15, 0.048], [z + 0.146, 0.062], [z + 0.04, 0.063]], 0.036, 0.006, { seg: 2, crease: 1 });
    for (const s of [-1, 1]) { r.box(M.rubber, 0.001, 0.022, 0.07, s * 0.0252, 0.018, z + 0.05); for (let i = 0; i < 4; i++) r.box(M.rubber, 0.0008, 0.03, 0.004, s * 0.0252, -0.02, z + 0.12 + i * 0.011, 0.2); }
    r.solid(M.rubber, [[z + 0.18, 0.05], [z + 0.194, 0.046], [z + 0.198, -0.064], [z + 0.183, -0.07]], 0.05, 0.006);
  },
}) });

/** "Nadel": round tube SMG with a long suppressor, rod stock and a straight stick magazine. */
export const buildNeedle = (M) => gun(M, {
  z0: -0.2, z1: 0.105, w: 0.04, shape: 'round', body: 'dark', y: 0.028, guard: ['round', -0.36], barrel: -0.42, br: 0.008, muzzle: 'supp', stock: 'rods', sight: 0.094, optic: ['irons', -0.335], mz: -0.066, md: 0.034, lz: -0.27, ly: 0.02, lw: 0.026, gas: false,
  mag: (m) => m.mag(M, M.dark, -0.066, -0.028, 0.185, 0.034, 0.022, 0, 2),
});

/** "Wachtel": light rifle of the medics, short scope, slim magazine, white-ringed red cross on the stock. */
export const buildCarbhealer = (M) => gun(M, {
  z0: -0.18, z1: 0.105, guard: ['ribbed', -0.4], barrel: -0.64, br: 0.0086, muzzle: 'brake', stock: 'full', sight: 0.109, optic: ['scope', -0.05, 0.8], mz: -0.066, md: 0.044, lz: -0.29,
  mag: (m) => m.mag(M, M.metal, -0.066, -0.028, 0.115, 0.044, 0.024, 0.014, 2),
  rearDeco: (r, z) => { for (const s of [-1, 1]) { r.box(M.steel, 0.002, 0.034, 0.034, s * 0.0186, 0.008, z + 0.13); r.box(M.red, 0.003, 0.024, 0.008, s * 0.0188, 0.008, z + 0.13); r.box(M.red, 0.003, 0.008, 0.024, s * 0.0188, 0.008, z + 0.13); } },
});

/** "Trommel": carbine with wooden furniture and a large drum. */
export const buildDrum = (M) => gun(M, {
  z0: -0.2, z1: 0.11, fur: 'wood', guard: ['wood', -0.4], barrel: -0.66, muzzle: 'flash', stock: 'full', sight: 0.103, optic: ['irons', -0.43], mz: -0.06, md: 0.054, lz: -0.32, ly: -0.012, lw: 0.03,
  mag: (m) => drumMag(m, M, -0.06, -0.128, 0.068, 0.066),
});

/** "Hirsch": hunting rifle, long walnut fore-end, heavy barrel, scope, turning bolt. */
export const buildBolt = (M) => gun(M, {
  z0: -0.2, z1: 0.12, w: 0.04, shape: 'round', body: 'dark', fur: 'wood', y: 0.026, guard: ['wood', -0.5], barrel: -0.86, br: 0.0112, muzzle: 'brake', stock: 'full', sight: 0.109, optic: ['scope', -0.05, 1.1], lz: -0.28, ly: -0.006, lw: 0.03, bolt: true, gas: false,
  deco: (b) => { b.solid(M.wood, [[-0.23, -0.014], [0.05, -0.012], [0.05, 0.012], [-0.23, 0.016]], 0.048, 0.009, { seg: 3, crease: 1.1 }).box(M.rubber, 0.011, 0.018, 0.07, 0.0165, 0.034, -0.05); b.solid(M.steel, [[-0.09, -0.012], [-0.02, -0.012], [-0.022, -0.02], [-0.088, -0.02]], 0.026, 0.002); },
});

/** "Schleicher": semi-automatic with a fat integral suppressor, adjustable stock and scope. */
export const buildSilencerDmr = (M) => gun(M, {
  z0: -0.2, z1: 0.105, body: 'dark', guard: ['hex', -0.36], barrel: -0.46, muzzle: 'long', stock: 'adjust', sight: 0.11, optic: ['scope', -0.045, 1], mz: -0.066, md: 0.05, lz: -0.28, gas: false,
  mag: (m) => m.mag(M, M.tan, -0.066, -0.028, 0.115, 0.05, 0.025, 0.008, 2),
});
