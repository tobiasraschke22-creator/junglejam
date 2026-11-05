// WebAudio recipes of the dam event (registered into the shared table, same pattern as levolution/sounds.js).
// The crack / rumble / groan are reused from the tower (levo_snap, levo_rumble, levo_groan); only the water roar is new.
import { RECIPES } from '../../audio/recipes.js';
import { registerSounds as registerTowerSounds } from '../sounds.js';

const BIG = { vol: 1.2, ref: 110, roll: 0.1, max: 1100, lp: true, pri: 3 };

export const DAM_SOUNDS = {
  // the lake rushes through the breach: deep surge that swells, then a long hiss of rolling water (about 12 s)
  dam_roar: { ...BIG, vol: 1.3, layers: [
    { t: 'sine', f: 38, f2: 26, a: 2.0, d: 10.5, v: 0.75 },
    { n: 'b', ft: 'lp', f: 260, f2: 120, a: 1.6, d: 10.5, v: 1.1 },
    { n: 'p', ft: 'bp', f: 420, f2: 260, q: 0.6, a: 2.4, d: 9.0, v: 0.5, at: 0.5 },
    { n: 'w', ft: 'bp', f: 1800, f2: 900, q: 0.5, a: 3.0, d: 8.0, v: 0.22, at: 1.0, hi: true },
    { n: 'b', ft: 'lp', f: 180, f2: 70, a: 0.8, d: 3.0, v: 0.9, at: 0.2 },
  ] },
};

let done = false;
export function registerDamSounds() {
  if (done) return;
  done = true;
  registerTowerSounds();
  Object.assign(RECIPES, DAM_SOUNDS);
}
