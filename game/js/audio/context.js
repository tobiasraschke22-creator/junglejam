// One shared AudioContext plus the logic that keeps it running. Browsers (and Electron) suspend or
// "interrupt" a context on tab switch, window hide or missing user gesture; it is resumed on the
// next user input, on visibility / focus change and by a throttled retry from update(). Never throws.
let sharedAC = null;
let held = false;          // the game itself paused the audio (pause menu)
let gesture = false;       // a real user input was seen
let lastTry = 0;

export function getAC(create = true) {
  if (!sharedAC && create) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      try {
        sharedAC = new AC({ latencyHint: 'interactive' });
        sharedAC.addEventListener('statechange', () => {
          const s = sharedAC && sharedAC.state;
          if (!held && (s === 'interrupted' || s === 'suspended')) setTimeout(() => wake(false), 300);
        });
      } catch (e) { sharedAC = null; }
    }
  }
  return sharedAC;
}

function activated() {
  try { return gesture || !!(navigator.userActivation && navigator.userActivation.hasBeenActive); } catch (e) { return gesture; }
}

/** Try to resume a suspended / interrupted context. `force` skips the retry throttle. */
export function wake(force) {
  const ac = sharedAC;
  if (!ac || held || ac.state === 'running' || ac.state === 'closed') return;
  const now = performance.now();
  if (!force && now - lastTry < 1500) return;
  if (!activated()) return;
  lastTry = now;
  try { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
}

export function prime() {
  gesture = true;
  if (getAC()) wake(true);
}

/** The pause menu suspends audio on purpose: do not fight it. */
export function hold(on) { held = !!on; if (!held) wake(true); }

/** Forget a closed context so the next input builds a fresh one. */
export function dropClosed() { if (sharedAC && sharedAC.state === 'closed') sharedAC = null; }

if (typeof document !== 'undefined') {
  for (const ev of ['pointerdown', 'mousedown', 'keydown', 'click', 'touchend']) {
    document.addEventListener(ev, prime, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(true); });
  window.addEventListener('focus', () => wake(true));
  window.addEventListener('pageshow', () => wake(true));
}
