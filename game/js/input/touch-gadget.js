// Touch button GADGET (#touch-gadget): short tap = state.gadget (use the active gadget, like key H),
// long press (>= 450 ms) = state.gadgetNext (switch gadget, like key J). Label/cooldown text comes from classes/gadgets/view.js.
const LONG_MS = 450;

export function attachTouchGadget(state) {
  const btn = document.getElementById('touch-gadget');
  if (!btn) return;
  let timer = 0, fired = false;
  const clear = () => { if (timer) { clearTimeout(timer); timer = 0; } };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    btn.classList.add('on'); fired = false; clear();
    timer = setTimeout(() => { timer = 0; fired = true; state.gadgetNext = true; }, LONG_MS);
  });
  btn.addEventListener('pointerup', () => {
    btn.classList.remove('on');
    if (timer) { clear(); if (!fired) state.gadget = true; }
  });
  for (const t of ['pointercancel', 'lostpointercapture']) btn.addEventListener(t, () => { clear(); btn.classList.remove('on'); });
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}
