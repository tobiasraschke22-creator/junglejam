// Small DOM overlay for the gameplay extras: toast (top), hint line (centre), status chip (bottom left), top label.
// Own elements with pointer-events none (like the artillery hint), written only on change.
const BASE = 'position:fixed;z-index:11;pointer-events:none;font:800 15px system-ui,sans-serif;letter-spacing:.08em;text-shadow:0 0 6px #000,0 0 2px #000;display:none;white-space:nowrap;';

export function createGameplayUi() {
  const mk = (css) => { const e = document.createElement('div'); e.style.cssText = BASE + css; document.body.appendChild(e); return e; };
  const toastEl = mk('left:50%;top:27%;transform:translateX(-50%);font-size:18px;padding:5px 14px;border-radius:6px;background:rgba(0,0,0,.55);');
  const hintEl = mk('left:50%;top:66%;transform:translateX(-50%);color:#ffd45e;padding:4px 14px;border-radius:6px;background:rgba(0,0,0,.5);');
  const chipEl = mk('left:24px;bottom:96px;font-size:13px;color:#e8e8e8;padding:3px 10px;border-radius:8px;background:rgba(0,0,0,.45);');
  const topEl = mk('left:50%;top:9%;transform:translateX(-50%);font-size:16px;color:#fff;padding:5px 16px;border-radius:6px;background:rgba(0,0,0,.55);');
  const last = new Map();
  const set = (el, t) => { if (last.get(el) === t) return; last.set(el, t); el.textContent = t; el.style.display = t ? 'block' : 'none'; };
  const parts = {};
  let toastT = 0, hintNow = '';
  return {
    toast(text, color = '#ffd45e') { toastEl.style.color = color; set(toastEl, text); toastT = 2.6; },
    /** Centre hint line: several modules may offer one per frame, the first one wins (applied in update). */
    hint(t) { if (t && !hintNow) hintNow = t; },
    /** Status chip made of named parts (streak, charges, ...), joined with a dot. */
    chipPart(key, t) { parts[key] = t; set(chipEl, Object.values(parts).filter(Boolean).join('  ·  ')); },
    top: (t) => set(topEl, t),
    update(dt) {
      set(hintEl, hintNow); hintNow = '';
      if (toastT > 0) { toastT -= dt; if (toastT <= 0) set(toastEl, ''); }
    },
    /** Hide everything (round over). */
    clear() { for (const k in parts) parts[k] = ''; for (const e of [toastEl, hintEl, chipEl, topEl]) set(e, ''); },
  };
}
