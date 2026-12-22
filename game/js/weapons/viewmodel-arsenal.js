// Viewmodel data of the arsenal weapons (Ausbaustufe 12 E4): models, poses, recoil / flash scale and reload animation kind.
import * as R from './guns-rifles.js';
import { buildShotgun, buildBreacher, buildPdw, buildGlauncher, buildMortar } from './guns-close.js';
import { buildAtl, buildStinger } from './guns-launch.js';
import { buildRevolver, buildDartgun, buildCutter, buildThrown } from './guns-side.js';
import { rifleReload, sniperReload, pistolReload, rpgReload } from './reloadanim.js';
import { buildFieldMortar } from './models-mortar.js';

export function buildArsenal(M) {
  return { lmg: R.buildLmg(M), shotgun: buildShotgun(M), dmr: R.buildDmr(M), pdw: buildPdw(M), ltr: R.buildLtr(M), glauncher: buildGlauncher(M), atl: buildAtl(M), thrown: buildThrown(M),
    breacher: buildBreacher(M), burst: R.buildBurst(M), bullpup: R.buildBullpup(M), needle: R.buildNeedle(M), carbhealer: R.buildCarbhealer(M), drum: R.buildDrum(M), bolt: R.buildBolt(M), silencer_dmr: R.buildSilencerDmr(M), revolver: buildRevolver(M), dartgun: buildDartgun(M), mortar_l: buildMortar(M), cutter: buildCutter(M), stinger: buildStinger(M), mortar: buildFieldMortar(M) };   // class expansion (17 E4)
}

/** Camera-space poses like SET in viewmodel.js; fk = muzzle flash scale. */
export const ARSENAL_SET = {
  lmg:       { hip: [0.26, -0.31, -0.8], ads: [0, -0.115, -0.5], ry: 0.07, kz: 0.55, kr: 1.1, bobAds: 0.25, fk: 1.2 },
  shotgun:   { hip: [0.26, -0.3, -0.76], ads: [0, -0.09, -0.5], ry: 0.07, kz: 1.3, kr: 2.2, bobAds: 0.25, fk: 1.5 },
  dmr:       { hip: [0.26, -0.3, -0.78], ads: [0, -0.115, -0.5], ry: 0.06, kz: 0.8, kr: 1.5, bobAds: 0.2, fk: 1.0 },
  pdw:       { hip: [0.24, -0.28, -0.68], ads: [0, -0.1, -0.5], ry: 0.07, kz: 0.25, kr: 0.7, bobAds: 0.25, fk: 0.75 },
  ltr:       { hip: [0.26, -0.32, -0.82], ads: [0, -0.12, -0.5], ry: 0.06, kz: 1.6, kr: 3.0, bobAds: 0.15, fk: 1.5 },
  glauncher: { hip: [0.25, -0.27, -0.72], ads: [0, -0.0985, -0.5], ry: 0.06, kz: 1.2, kr: 1.8, bobAds: 0.2, fk: 1.0 },
  atl:       { hip: [0.24, -0.25, -0.72], ads: [0, -0.172, -0.54], ry: 0.05, kz: 1.8, kr: 2.4, bobAds: 0.2, fk: 2.2 },
  thrown:    { hip: [0.18, -0.2, -0.55], ads: [0, -0.12, -0.5], ry: 0.05, kz: 0.5, kr: 1.2, bobAds: 0.3, fk: 0 },
  // class expansion (docs/archiv 17 E4)
  burst:        { hip: [0.26, -0.3, -0.77], ads: [0, -0.103, -0.5], ry: 0.07, kz: 0.45, kr: 1.0, bobAds: 0.25, fk: 1.0 },
  bullpup:      { hip: [0.25, -0.29, -0.7], ads: [0, -0.105, -0.5], ry: 0.07, kz: 0.4, kr: 0.9, bobAds: 0.25, fk: 0.9 },
  breacher:     { hip: [0.26, -0.3, -0.74], ads: [0, -0.09, -0.5], ry: 0.07, kz: 1.3, kr: 2.2, bobAds: 0.25, fk: 1.5 },
  needle:       { hip: [0.25, -0.29, -0.7], ads: [0, -0.094, -0.5], ry: 0.07, kz: 0.2, kr: 0.6, bobAds: 0.25, fk: 0.5 },
  carbhealer:   { hip: [0.26, -0.3, -0.76], ads: [0, -0.109, -0.5], ry: 0.06, kz: 0.55, kr: 1.1, bobAds: 0.2, fk: 1.0 },
  dartgun:      { hip: [0.17, -0.19, -0.6], ads: [0, -0.083, -0.5], ry: 0.05, kz: 0.4, kr: 1.0, bobAds: 0.3, fk: 0.3 },
  drum:         { hip: [0.26, -0.3, -0.76], ads: [0, -0.103, -0.5], ry: 0.07, kz: 0.4, kr: 0.9, bobAds: 0.25, fk: 1.0 },
  mortar_l:     { hip: [0.25, -0.27, -0.72], ads: [0, -0.0985, -0.5], ry: 0.06, kz: 1.3, kr: 1.9, bobAds: 0.2, fk: 1.0 },
  cutter:       { hip: [0.25, -0.28, -0.68], ads: [0, -0.09, -0.5], ry: 0.06, kz: 0.05, kr: 0.2, bobAds: 0.3, fk: 1.2 },
  stinger:      { hip: [0.24, -0.26, -0.72], ads: [0, -0.14, -0.54], ry: 0.05, kz: 1.4, kr: 1.8, bobAds: 0.2, fk: 1.4 },
  mortar:       { hip: [0.27, -0.3, -0.7], ads: [0, -0.1, -0.5], ry: 0.2, kz: 0.2, kr: 0.4, bobAds: 0.2, fk: 0 },   // field mortar carried (weapons/mortar.js places it)
  bolt:         { hip: [0.26, -0.315, -0.8], ads: [0, -0.109, -0.5], ry: 0.06, kz: 1.4, kr: 2.6, bobAds: 0.15, fk: 1.2 },
  silencer_dmr: { hip: [0.26, -0.3, -0.78], ads: [0, -0.11, -0.5], ry: 0.06, kz: 0.7, kr: 1.3, bobAds: 0.2, fk: 0.4 },
  revolver:     { hip: [0.17, -0.19, -0.6], ads: [0, -0.052, -0.5], ry: 0.05, kz: 1.1, kr: 2.6, bobAds: 0.3, fk: 1.0 },
};

const RELOAD = { ltr: sniperReload, glauncher: rpgReload, atl: rpgReload, bolt: sniperReload, revolver: pistolReload, dartgun: pistolReload, mortar_l: rpgReload, stinger: rpgReload, mortar: rpgReload };
const INSPECT = { ltr: 'sniper', bolt: 'sniper', glauncher: 'rpg', atl: 'rpg', mortar_l: 'rpg', stinger: 'rpg', mortar: 'rpg', revolver: 'pistol', dartgun: 'pistol' };
/** Reload animation for a weapon id, or null (use the default dispatch in viewmodel.js). */
export const arsenalReload = (id) => (ARSENAL_SET[id] ? RELOAD[id] || rifleReload : null);
/** Inspect animation kind for the arsenal weapons. */
export const arsenalInspect = (id) => INSPECT[id] || 'rifle';
