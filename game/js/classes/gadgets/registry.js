// Gadget registry (docs/archiv 17, E2): list, lookup by class and id, unlock gate and the per-gadget use(ctx, actor).
// Data (name, class, level, cooldown, effect numbers) comes from data.js. The effects themselves arrive in E3 through
// registerUse(id, fn); until then every gadget has a placeholder that does nothing (cooldown and HUD still run).
import { GADGETS, GADGETS_BY_CLASS } from './data.js';
import { level, gadgetChoice } from '../../progress.js';

/** Effect of a gadget: fn(ctx, actor, def) -> false when nothing happened (no cooldown then), anything else = used. */
const effects = {};
const recalls = {};
const placeholder = () => true;

/** All gadgets as entries { id, cls, name, level, cooldown, def, use(ctx, actor) }, in class order of the plan. */
export const REGISTRY = Object.entries(GADGETS).map(([id, def]) => ({
  id, cls: def.cls, name: def.name, level: def.level, cooldown: def.cooldown, def,
  use: (ctx, actor) => (effects[id] || placeholder)(ctx, actor, def) !== false,
  /** Second press while a placed device exists (remote detonation): true = handled, no cooldown check. */
  recall: (ctx, actor) => !!recalls[id] && recalls[id](ctx, actor, def) === true,
}));
const BY_ID = Object.fromEntries(REGISTRY.map((g) => [g.id, g]));

/** E3 hook: install the real effect of a gadget (replaces the placeholder). */
export function registerUse(id, fn) { if (BY_ID[id] && typeof fn === 'function') effects[id] = fn; }

/** E3 hook: a second trigger press that acts on an already placed device (demopack detonator) instead of using the gadget again. */
export function registerRecall(id, fn) { if (BY_ID[id] && typeof fn === 'function') recalls[id] = fn; }

export const gadgetById = (id) => BY_ID[id] || null;
/** Gadget ids of a class in plan order. */
export const gadgetsOf = (cls) => (GADGETS_BY_CLASS[cls] || []).slice();

/** Unlock gate (same pattern as weapons/attachments-stats.js gate.check): a gadget is free from its player level on. */
export const gate = { check: (id) => !!BY_ID[id] && level() >= BY_ID[id].level };
export const isUnlocked = (id) => !!gate.check(id);
export const unlockedOf = (cls) => gadgetsOf(cls).filter(isUnlocked);

/**
 * The gadget a class uses: the saved choice when it is valid and unlocked, else the first unlocked one, else null.
 * Old saves have no choice (field `gadgets` missing) and so get the default.
 */
export function activeGadget(cls) {
  const list = unlockedOf(cls), saved = gadgetChoice(cls);
  return saved && list.includes(saved) ? saved : (list[0] || null);
}

/** What the HUD shows for a class: the active gadget, or (nothing unlocked yet) the first one of the class as locked. */
export function shownGadget(cls) {
  const id = activeGadget(cls) || gadgetsOf(cls)[0] || null;
  return id ? BY_ID[id] : null;
}

/** Next unlocked gadget after the active one (wraps); null when there is no other one. */
export function nextGadget(cls) {
  const list = unlockedOf(cls), cur = activeGadget(cls);
  if (list.length < 2 || !cur) return null;
  return list[(list.indexOf(cur) + 1) % list.length];
}

/** Message for a failed trigger (HUD toast). */
export const REASON_TEXT = {
  locked: (g) => `GESPERRT: STUFE ${g.level}`,
  net: () => 'IM MEHRSPIELER GESPERRT',
  wrongClass: () => 'NICHT FÜR DIESE KLASSE',
};
