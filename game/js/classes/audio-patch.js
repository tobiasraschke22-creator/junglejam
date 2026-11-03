// New weapon ids borrow existing gun recipes (imported once at page load, before the audio system builds sounds).
// The factors 1.9 / 2.1 are the loudness calibration (NORM) of the pistol / rifle, which new ids do not get.
import { RECIPES } from '../audio/recipes.js';

if (RECIPES.rifle && !RECIPES.smg) {
  const r = RECIPES.rifle, p = RECIPES.pistol || r;
  RECIPES.smg = { ...p, vol: (p.vol == null ? 1 : p.vol) * 1.9 * 1.15, ref: 12, max: 260 };
  RECIPES.carbine = { ...r, vol: (r.vol == null ? 1 : r.vol) * 2.1 * 0.92, ref: 13, max: 280 };
}
