// User volume levels (options screen, 0..1): master, effects (sfx bus), atmosphere (ambient + rain bus).
// Engine reads them when it is built and on every change, so the sliders act at once. Defaults = 1 (unchanged sound).
const lv = { master: 1, sfx: 1, amb: 1 };
const subs = new Set();
const clamp01 = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1);

export const levels = lv;
/** patch: { master?, sfx?, amb? } in 0..1. */
export function setLevels(patch) {
  for (const k of Object.keys(lv)) if (patch && patch[k] != null) lv[k] = clamp01(patch[k]);
  subs.forEach((f) => { try { f(lv); } catch (e) { /* ignore */ } });
}
export const onLevels = (fn) => { subs.add(fn); return () => subs.delete(fn); };

// Sprachausgabe (Optionsschalter "voice", Standard an): Bot-Rufe hoerbar oder nicht.
let voiceOn = true;
export const voiceEnabled = () => voiceOn;
export const setVoiceEnabled = (on) => { voiceOn = on !== false; };
