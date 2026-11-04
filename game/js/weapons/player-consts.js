// Player weapon handling: shared constants (slot order, timings, field of view) and small helpers.
import { WEAPONS } from '../config.js';

export const ORDER = Object.keys(WEAPONS).filter((k) => !WEAPONS[k].vehicleOnly).sort((a, b) => WEAPONS[a].slot - WEAPONS[b].slot);
export const DEFAULT_LOADOUT = ['rifle', 'sniper', 'pistol', 'rpg'];   // without the class system: keys 1-4
export const BASE_FOV = 75;
export const TAN_BASE = Math.tan((BASE_FOV * Math.PI) / 360);
export const THROW_TIME = 0.75, THROW_RELEASE = 0.34;
export const INSPECT_TIME = 2.6, TACTICAL_RELOAD = 0.72;   // tactical reload (round still chambered) is shorter
export const MELEE_TIME = 0.45, MELEE_HIT = 0.2, MELEE_CD = 0.6;

export const ease = (t) => t * t * (3 - 2 * t);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
