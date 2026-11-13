// First-person models of the class-expansion weapons (CLAUDE.md 17, E4), part 1: eight rifles / SMG / shotgun from the generic builder
// (models-gen.js). Own proportions and small details per weapon. Part 2 (sidearms, launchers, torch): models-new2.js.
import { buildGeneric } from './models-gen.js';

/** "Dreiklang": long rifle, compensator, three brass bands on the handguard (burst marker). */
const burst = (M) => buildGeneric(M, {
  rb: -0.2, rf: 0.14, top: 0.07, hg: 0.46, bz: 0.78, stock: 'full', optic: 'iron', muzzle: 'brake', mag: { kind: 'curve', len: 0.15 }, lz: -0.34,
  deco: (b) => { for (let i = 0; i < 3; i++) b.lathe(M.brass, [[0.0385, -0.3 - i * 0.045], [0.0385, -0.31 - i * 0.045]], 12, 0, 0.03, 0); },
});

/** "Kurzschaft": bullpup, receiver runs back past the grip, magazine sits behind it, no separate stock. */
const bullpup = (M) => buildGeneric(M, {
  rb: -0.14, rf: 0.3, top: 0.072, hg: 0.34, bz: 0.62, stock: 'bull', optic: 'iron', muzzle: 'flash', mag: { kind: 'curve', len: 0.15, z: 0.11 }, fgrip: true, lz: -0.22, w: 0.056,
  body: 'polymer',
});

/** "Türöffner": sawed-off breaching gun, fat short barrel with a toothed breaching muzzle, short stock, no magazine. */
const breacher = (M) => buildGeneric(M, {
  rb: -0.1, rf: 0.12, top: 0.058, hg: 0.3, bz: 0.4, br: 0.017, stock: 'short', optic: 'iron', muzzle: 'flash', mag: null, charge: false, lz: -0.2, lw: 0.034,
  deco: (b) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.rbox(M.steel, 0.01, 0.012, 0.03, 0.002, Math.cos(a) * 0.026, 0.03 + Math.sin(a) * 0.026, -0.46); } },
});

/** "Nadel": slim SMG with a long integral suppressor, wire stock and a long stick magazine. */
const needle = (M) => buildGeneric(M, {
  rb: -0.2, rf: 0.1, top: 0.06, hg: 0.4, bz: 0.5, br: 0.01, stock: 'wire', optic: 'iron', muzzle: 'supp', mag: { kind: 'stick', len: 0.2 }, fgrip: true, lz: -0.3,
});

/** "Wachtel": light semi-auto rifle with a low-power scope and a red cross on the stock (medic). */
const carbhealer = (M) => buildGeneric(M, {
  rb: -0.18, rf: 0.1, top: 0.064, hg: 0.4, bz: 0.66, stock: 'full', optic: 'scope', muzzle: 'brake', mag: { kind: 'curve', len: 0.12 }, lz: -0.3,
  deco: (b) => { for (const s of [-1, 1]) { b.rbox(M.dot, 0.004, 0.034, 0.01, 0.001, s * 0.0215, 0.01, 0.2); b.rbox(M.dot, 0.004, 0.01, 0.034, 0.001, s * 0.0215, 0.01, 0.2); } },
});

/** "Trommel": carbine with a big 75-round drum under the receiver and a foregrip. */
const drum = (M) => buildGeneric(M, {
  rb: -0.2, rf: 0.12, top: 0.07, hg: 0.42, bz: 0.7, stock: 'full', optic: 'iron', muzzle: 'flash', mag: { kind: 'drum', z: -0.05 }, fgrip: true, lz: -0.34,
});

/** "Hirsch": bolt-action hunting rifle, heavy long barrel with brake, scope, no magazine (pouch anchor), cycling bolt. */
const bolt = (M) => buildGeneric(M, {
  rb: -0.24, rf: 0.12, top: 0.064, hg: 0.3, bz: 0.86, br: 0.0115, stock: 'full', optic: 'scope', muzzle: 'brake', mag: null, bolt: true, charge: false, lz: -0.28,
  body: 'dark', deco: (b) => { b.rbox(M.wood, 0.034, 0.05, 0.3, 0.008, 0, 0.0, -0.28); },
});

/** "Schleicher": semi-auto precision rifle with a fat integral suppressor, scope and a short stick magazine. */
const silencerDmr = (M) => buildGeneric(M, {
  rb: -0.2, rf: 0.1, top: 0.064, hg: 0.3, bz: 0.5, stock: 'full', optic: 'scope', muzzle: 'long', mag: { kind: 'stick', len: 0.14 }, lz: -0.28,
});

export const buildNew1 = (M) => ({
  burst: burst(M), bullpup: bullpup(M), breacher: breacher(M), needle: needle(M), carbhealer: carbhealer(M), drum: drum(M), bolt: bolt(M), silencer_dmr: silencerDmr(M),
});
