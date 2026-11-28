// Touch "Benutzen" button (#touch-use): holds state.useTouch while pressed (sabotage plant/defuse, revive, repair).
// Visible only on touch devices (pointer: coarse) or with ?touch=1; styles in css/hud.css.
import { attachTouchOrders } from './touch-orders.js';
import { attachTouchGadget } from './touch-gadget.js';

export function attachTouch(state, refresh) {
  const btn = document.getElementById('touch-use');
  if (!btn) return;
  attachTouchOrders(state);
  attachTouchGadget(state);
  let coarse = false;
  try { coarse = (matchMedia('(pointer: coarse)').matches && !window.AndroidBridge) || /[?&]touch=1/.test(location.search); } catch { /* ignore */ }   // Android app: keyboard + mouse, touch UI only with ?touch=1
  if (coarse) document.body.classList.add('touch-ui');
  const set = (v) => { state.useTouch = v; btn.classList.toggle('on', v); if (refresh) refresh(); };
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ } set(true); state.use = true; });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(t, () => set(false));
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}
