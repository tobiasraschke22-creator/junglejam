// Warning system of the player's aircraft (Bauplan 19 E9): an enemy seeker on you = slow low beep + "AUFSCHALTUNG", a missile in flight
// = fast beep + "RAKETE!" (flares hint). Reads v.lockT / lockLevel (weapons/air-targets.js markLock) and v.incomingT (rocket.js steer).
// createWarn(ctx) -> { update(dt, v) }; v = the vehicle the player sits in (or null). Only helicopters and jets with flares are covered.
import '../audio/recipes-air.js';
import { codeLabel } from '../input/bindings.js';

export function createWarn(ctx) {
  let el = null, beepT = 0, shown = '';
  function show(text, hot) {
    if (text === shown) return;
    shown = text;
    if (!el) {
      el = document.createElement('div');
      el.id = 'air-warn';
      el.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);font:900 20px system-ui,sans-serif;letter-spacing:3px;text-shadow:0 0 8px #000;pointer-events:none;z-index:21;display:none;text-align:center';
      document.body.appendChild(el);
    }
    el.style.display = text ? 'block' : 'none';
    if (text) { el.textContent = text; el.style.color = hot ? '#ff3b30' : '#ffb340'; }
  }

  return {
    update(dt, v) {
      if (!v || v.flareCount === undefined || v.dead || ctx.paused) { beepT = 0; show('', false); return; }
      const missile = v.missileWarning, lock = v.lockWarning;
      if (!missile && !lock) { beepT = 0; show('', false); return; }
      const key = codeLabel((ctx.settings.keys || {}).flares || 'KeyX');
      show(missile ? `RAKETE!  ${key} = FLARES (${v.flareCount})` : lock >= 2 ? 'ZIEL ERFASST – GEGNER HAT AUFSCHALTUNG' : 'AUFSCHALTUNG', missile || lock >= 2);
      beepT -= dt;
      if (beepT <= 0) { beepT = missile ? 0.22 : lock >= 2 ? 0.35 : 0.8; ctx.audio && ctx.audio.play(missile ? 'jet_warn_missile' : 'jet_warn_lock', null); }
    },
  };
}
