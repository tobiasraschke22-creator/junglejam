// Viewmodel data of the arsenal weapons (Ausbaustufe 12 E4): models, poses, recoil / flash scale and reload animation kind.
import { buildLmg, buildShotgun, buildDmr, buildPdw } from './models-arsenal.js';
import { buildLtr, buildGlauncher, buildAtl, buildThrown } from './models-arsenal2.js';
import { rifleReload, sniperReload, rpgReload } from './reloadanim.js';

export function buildArsenal(M) {
  return { lmg: buildLmg(M), shotgun: buildShotgun(M), dmr: buildDmr(M), pdw: buildPdw(M), ltr: buildLtr(M), glauncher: buildGlauncher(M), atl: buildAtl(M), thrown: buildThrown(M) };
}

/** Camera-space poses like SET in viewmodel.js; fk = muzzle flash scale. */
export const ARSENAL_SET = {
  lmg:       { hip: [0.26, -0.31, -0.8], ads: [0, -0.115, -0.5], ry: 0.07, kz: 0.55, kr: 1.1, bobAds: 0.25, fk: 1.2 },
  shotgun:   { hip: [0.26, -0.3, -0.76], ads: [0, -0.1, -0.5], ry: 0.07, kz: 1.3, kr: 2.2, bobAds: 0.25, fk: 1.5 },
  dmr:       { hip: [0.26, -0.3, -0.78], ads: [0, -0.125, -0.5], ry: 0.06, kz: 0.8, kr: 1.5, bobAds: 0.2, fk: 1.0 },
  pdw:       { hip: [0.24, -0.28, -0.68], ads: [0, -0.1, -0.5], ry: 0.07, kz: 0.25, kr: 0.7, bobAds: 0.25, fk: 0.75 },
  ltr:       { hip: [0.26, -0.32, -0.82], ads: [0, -0.125, -0.5], ry: 0.06, kz: 1.6, kr: 3.0, bobAds: 0.15, fk: 1.5 },
  glauncher: { hip: [0.25, -0.27, -0.72], ads: [0, -0.1, -0.5], ry: 0.06, kz: 1.2, kr: 1.8, bobAds: 0.2, fk: 1.0 },
  atl:       { hip: [0.24, -0.25, -0.72], ads: [0, -0.2, -0.54], ry: 0.05, kz: 1.8, kr: 2.4, bobAds: 0.2, fk: 2.2 },
  thrown:    { hip: [0.18, -0.2, -0.55], ads: [0, -0.12, -0.5], ry: 0.05, kz: 0.5, kr: 1.2, bobAds: 0.3, fk: 0 },
};

const RELOAD = { ltr: sniperReload, glauncher: rpgReload, atl: rpgReload };
/** Reload animation for a weapon id, or null (use the default dispatch in viewmodel.js). */
export const arsenalReload = (id) => (ARSENAL_SET[id] ? RELOAD[id] || rifleReload : null);
/** Inspect animation kind for the arsenal weapons. */
export const arsenalInspect = (id) => (id === 'ltr' ? 'sniper' : id === 'glauncher' || id === 'atl' ? 'rpg' : 'rifle');
