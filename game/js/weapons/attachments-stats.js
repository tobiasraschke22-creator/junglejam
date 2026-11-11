// Weapon attachments, pure rules (no game state): which slots a weapon has, cleaning a saved choice, the effective weapon values and the
// menu summary. Numbers live in config.js ATTACHMENTS. Used by weapons/attachments.js (game) and ui/options-attach.js (menu).
import { WEAPONS, ATTACHMENTS } from '../config.js';
import { level } from '../progress.js';
import { attachmentLevel } from './unlocks.js';

const SLOTS = ATTACHMENTS.slots;

/** Unlock gate: an option is free from its player level on (weapons/unlocks.js ATTACHMENT_LEVEL). check(weaponId, slot, optionId) -> boolean. */
export const gate = { check: (id, slot, opt) => level() >= attachmentLevel(opt) };
export const isUnlocked = (id, slot, opt) => !!gate.check(id, slot, opt);

/** Slots a weapon has, e.g. ['sight','barrel','mag']. Unknown weapon: none. */
export function slotsFor(id) {
  if (!WEAPONS[id] || WEAPONS[id].vehicleOnly) return [];
  return ATTACHMENTS.slotsFor[id] || SLOTS;
}

/** Cleaned choice { sight, barrel, mag } with null for "none": only existing slots, existing options, unlocked ones. */
export function cleanChoice(id, raw) {
  const out = { sight: null, barrel: null, mag: null };
  if (!raw || typeof raw !== 'object') return out;
  for (const slot of slotsFor(id)) {
    const o = raw[slot];
    if (typeof o === 'string' && ATTACHMENTS[slot][o] && isUnlocked(id, slot, o)) out[slot] = o;
  }
  return out;
}

const none = (c) => !c.sight && !c.barrel && !c.mag;

/** Effective weapon values for the choice. No attachment: the original WEAPONS entry itself (same object, no copy). */
export function effective(id, choice) {
  const base = WEAPONS[id];
  const c = cleanChoice(id, choice);
  if (!base || none(c)) return base;
  const m = { damage: 1, range: 1, recoil: 1, spread: 1, spreadAim: 1, reload: 1, mag: 1, adsTime: 1, soundVol: 1, flash: 1, hear: 1 };
  let zoom = 1;
  for (const slot of SLOTS) {
    const o = c[slot] && ATTACHMENTS[slot][c[slot]];
    if (!o) continue;
    for (const k in m) if (o[k] != null) m[k] *= o[k];
    if (o.zoom) zoom = base.scope ? o.zoomBuiltIn : o.zoom;
  }
  const w = { ...base, attached: c };
  w.damage = base.damage * m.damage;
  w.range = base.range * m.range;
  w.falloffStart = base.falloffStart * m.range;
  w.recoil = base.recoil * m.recoil;
  w.spread = base.spread * m.spread;
  w.spreadMove = base.spreadMove * m.spread;
  w.spreadAim = base.spreadAim * m.spreadAim * m.spread;
  w.reload = base.reload * m.reload;
  w.mag = Math.max(base.mag, Math.round(base.mag * m.mag));
  if (m.adsTime !== 1) w.adsTime = m.adsTime;
  if (m.soundVol !== 1) w.soundVol = m.soundVol;
  if (m.flash !== 1) w.flashMul = m.flash;
  if (m.hear !== 1) w.hearMul = m.hear;
  if (zoom !== 1) { w.aimFov = Math.max(6, base.aimFov * zoom); w.scope = true; }
  return w;
}

const pct = (a, b) => Math.round((b / a - 1) * 100);
const sign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n) + ' %';

/** Short menu lines "what changes" for the choice (German). Empty array = nothing attached. */
export function summary(id, choice) {
  const base = WEAPONS[id], w = effective(id, choice), out = [];
  if (!base || w === base) return out;
  if (w.mag !== base.mag) out.push('Magazin ' + base.mag + ' → ' + w.mag);
  if (Math.abs(w.reload - base.reload) > 0.04) out.push('Nachladen ' + base.reload.toFixed(1) + ' s → ' + w.reload.toFixed(1) + ' s');
  if (Math.abs(pct(base.recoil, w.recoil)) >= 1) out.push('Rückstoß ' + sign(pct(base.recoil, w.recoil)));
  if (Math.abs(pct(base.spreadAim, w.spreadAim)) >= 1) out.push('Streuung beim Zielen ' + sign(pct(base.spreadAim, w.spreadAim)));
  if (Math.abs(pct(base.spread, w.spread)) >= 1) out.push('Streuung Hüftschuss ' + sign(pct(base.spread, w.spread)));
  if (w.range !== base.range) out.push('Reichweite ' + Math.round(base.range) + ' m → ' + Math.round(w.range) + ' m');
  if (w.damage !== base.damage) out.push('Schaden ' + sign(pct(base.damage, w.damage)));
  if (w.adsTime) out.push('Zielen ' + (w.adsTime < 1 ? 'schneller' : 'langsamer') + ' (' + sign(pct(1, w.adsTime)) + ' Zeit)');
  if (w.aimFov !== base.aimFov) out.push('Zoom ' + (base.aimFov / w.aimFov).toFixed(1) + 'fach mehr (Sichtfeld ' + Math.round(base.aimFov) + '° → ' + Math.round(w.aimFov) + '°)');
  if (w.soundVol != null) out.push(w.soundVol < 1 ? 'Schuss deutlich leiser, Bots hören ihn nur nah' : 'Schuss lauter, Bots hören ihn weiter');
  return out;
}
