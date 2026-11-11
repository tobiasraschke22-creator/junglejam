// Unlock rules by player level (progress.js): which weapons a class may carry in slot 1 / 2 and from which level, and from which
// level each attachment option can be used. The first entry of every list is the class default (always free).
import { CLASSES } from '../classes/defs.js';
import { level, loadoutChoice } from '../progress.js';

/** Level needed per weapon (missing = 1). */
export const WEAPON_LEVEL = { lmg: 3, shotgun: 2, dmr: 3, pdw: 2, ltr: 6, glauncher: 4, atl: 5, thrown: 2 };
/** Level needed per attachment option (missing = 1). */
export const ATTACHMENT_LEVEL = { red: 1, big: 2, scope: 3, suppressor: 4, fast: 5, brake: 6 };

/** Choosable weapons per class: [slot 1 list, slot 2 list]. */
export const CHOICES = {
  assault: [['rifle', 'lmg', 'shotgun'], ['pistol', 'thrown']],
  medic: [['smg', 'pdw', 'shotgun'], ['pistol', 'thrown']],
  engineer: [['carbine', 'lmg', 'pdw'], ['rpg', 'glauncher', 'atl']],
  recon: [['sniper', 'dmr', 'ltr'], ['pistol', 'thrown']],
};

export const weaponLevel = (id) => WEAPON_LEVEL[id] || 1;
export const attachmentLevel = (opt) => ATTACHMENT_LEVEL[opt] || 1;
export const weaponUnlocked = (id) => level() >= weaponLevel(id);

/** Weapon ids of the class for the player's saved choice; locked or unknown picks fall back to the class default. */
export function loadoutFor(classId) {
  const def = CLASSES[classId];
  if (!def) return [];
  const lists = CHOICES[classId] || [], saved = loadoutChoice(classId) || [];
  return def.weapons.map((dflt, i) => {
    const pick = saved[i];
    return pick && lists[i] && lists[i].includes(pick) && weaponUnlocked(pick) ? pick : dflt;
  });
}
