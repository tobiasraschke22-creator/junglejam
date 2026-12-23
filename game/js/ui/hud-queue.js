// HUD message queue: centre banners/toasts get fixed slots (stacked below the top HUD block) instead of lying on top of each other.
// Display only. Each pass (every 0.1 s) looks at the known banner elements, keeps their arrival order and sets `top` for the visible ones.
// Too many at once: the newest wait (hidden, CSS animations paused) until there is room again.
const SOURCES = [
  () => document.getElementById('levo-banner'),
  () => document.getElementById('career-rankup'),
  () => document.querySelector('.h-toast'),
  () => document.querySelector('.h-toast2'),
  () => document.getElementById('cls-toast'),
  () => document.querySelector('.h-msg'),
  () => document.getElementById('chute-msg'),
  () => document.querySelector('.h-incoming'),
  () => document.querySelector('body > div[style*="top: 27%"]'),   // gameplay toast (gameplay/ui.js, no id)
];
const ANCHORS = ['.h-top', '.h-flags', '.h-cap', '.h-fcount', '.h-sab'];  // top HUD block: banners start below it
const GAP = 6, MAX_FRAC = 0.46;                                         // stack may reach at most 46 % of the window height

const shown = (el) => {
  if (!el || !el.isConnected || el.classList.contains('hidden')) return false;
  const cs = getComputedStyle(el);
  if (cs.display === 'none' || cs.visibility === 'hidden') return false;
  return parseFloat(cs.opacity) > 0.02 || el.getAnimations().some((a) => a.playState === 'running');
};

export function createHudQueue() {
  const cache = SOURCES.map(() => null);
  const order = [];                 // arrival order of active elements
  const waiting = new Set();
  let acc = 0;

  const resolve = (i) => { if (!cache[i] || !cache[i].isConnected) cache[i] = SOURCES[i](); return cache[i]; };
  const hold = (el, on) => {
    if (on === waiting.has(el)) return;
    if (on) { waiting.add(el); el.style.visibility = 'hidden'; el.getAnimations().forEach((a) => a.pause()); }
    else { waiting.delete(el); el.style.visibility = ''; el.getAnimations().forEach((a) => a.play()); }
  };

  function anchorBottom() {
    let y = 0;
    for (const sel of ANCHORS) {
      const el = document.querySelector(sel);
      if (!el || el.offsetParent === null) continue;
      y = Math.max(y, el.getBoundingClientRect().bottom);
    }
    return y;
  }

  function pass() {
    for (let i = 0; i < SOURCES.length; i++) {
      const el = resolve(i);
      if (!el) continue;
      const act = waiting.has(el) || shown(el);
      const at = order.indexOf(el);
      if (act && at < 0) order.push(el);
      else if (!act && at >= 0) { order.splice(at, 1); el.style.removeProperty('top'); el.style.transition = ''; }
    }
    if (!order.length) return;
    const limit = window.innerHeight * MAX_FRAC;
    let y = anchorBottom() + 8 + 2;
    for (let k = 0; k < order.length; k++) {
      const el = order[k], z = el.currentCSSZoom || 1, h = (el.offsetHeight || 36) * z;   // große Schrift: zoom vergrößert auch das eigene top
      const fits = k === 0 || y + h <= limit;
      hold(el, !fits);
      if (!fits) { y += 0; continue; }
      el.style.transition = 'top .18s ease-out';
      el.style.setProperty('top', y / z + 'px', 'important');
      y += h + GAP;
    }
  }

  return {
    update(dt) { acc += dt; if (acc < 0.1) return; acc = 0; try { pass(); } catch (e) { /* DOM quirks: never break the HUD */ } },
    /** Test helper: number of banners currently in the stack / waiting. */
    stats: () => ({ stacked: order.length, waiting: waiting.size }),
  };
}
