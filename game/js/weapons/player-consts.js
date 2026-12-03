// Player weapon handling: shared constants (slot order, timings, field of view) and small helpers.
import { WEAPONS } from '../config.js';

export const ORDER = Object.keys(WEAPONS).filter((k) => !WEAPONS[k].vehicleOnly).sort((a, b) => WEAPONS[a].slot - WEAPONS[b].slot);
export const DEFAULT_LOADOUT = ['rifle', 'sniper', 'pistol', 'rpg'];   // without the class system: keys 1-4
export let BASE_FOV = 75;   // user field of view (options 70..100); live binding, set via setBaseFov
export let TAN_BASE = Math.tan((BASE_FOV * Math.PI) / 360);
export function setBaseFov(v) { BASE_FOV = Math.max(70, Math.min(110, Number.isFinite(v) ? v : 75)); TAN_BASE = Math.tan((BASE_FOV * Math.PI) / 360); }
export const ADS_LOOK_EXP = 0.8;   // look speed while zoomed = (tan ratio)^exp: 1 = pixel-exact (felt sluggish at 4x), 0 = same angle per mouse count (twitchy)
/** Field of view for aim progress e (0..1): zoom grows evenly (interpolated in tan space, not in degrees). */
export const aimFovAt = (aimFov, e) => (2 * Math.atan(TAN_BASE * Math.pow(Math.tan((aimFov * Math.PI) / 360) / TAN_BASE, e)) * 180) / Math.PI;
/** Mouse / look factor for the current field of view. */
export const lookScaleFor = (fov) => Math.pow(Math.tan((fov * Math.PI) / 360) / TAN_BASE, ADS_LOOK_EXP);
export const THROW_TIME = 0.75, THROW_RELEASE = 0.34;
export const INSPECT_TIME = 2.6, TACTICAL_RELOAD = 0.72;   // tactical reload (round still chambered) is shorter
export const MELEE_TIME = 0.45, MELEE_HIT = 0.2, MELEE_CD = 0.6;

export const ease = (t) => t * t * (3 - 2 * t);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
