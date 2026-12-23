import {wake} from '../audio/context.js';
// Opt-in tablet controls. Hardware-only remains available in the main menu.
const app = !!window.AndroidBridge || new URLSearchParams(location.search).has('tablet');
const key = 'js-tablet-touch';
let enabled = app && !window.AndroidBridge && !matchMedia('(any-pointer: fine)').matches;
try { if (app && localStorage.getItem(key) !== null) enabled = localStorage.getItem(key) === '1'; } catch {}
export const tablet = () => enabled;
if (app) {
  const b = document.createElement('button');
  b.type = 'button';
  const label = () => { b.textContent = enabled ? 'STEUERUNG · TOUCH' : 'STEUERUNG · MAUS'; };
  label();
  b.onclick = () => {
    enabled = !enabled;
    try { localStorage.setItem(key, enabled ? '1' : '0'); } catch {}
    label();
  };
  document.getElementById('btn-options').after(b);
}

export function pad(ctx, s, refresh) {
  if (!enabled) return () => {};
  const root = document.createElement('div');
  root.hidden = true;
  root.id = 'tablet-pad';
  root.innerHTML = '<div id="swipe"></div><div id="stick"><i></i></div><div id="pad-buttons"></div>';
  document.body.append(root);
  const held = new Map();
  function bind(el, start, move, stop) {
    el.onpointerdown = e => {
      if (e.pointerType === 'mouse' || held.has(el)) return;
      wake(false);e.preventDefault();
      el.setPointerCapture(e.pointerId);
      held.set(el, {id:e.pointerId, stop});
      start(e);
    };
    el.onpointermove = e => { if (held.get(el)?.id === e.pointerId) move(e); };
    el.onpointerup = el.onpointercancel = el.onlostpointercapture = e => {
      if (held.get(el)?.id === e.pointerId) { held.delete(el); stop(); }
    };
  }
  const stick = root.querySelector('#stick');
  const controls = new Map();
  let dx = 0, dy = 0, sx = 0, sy = 0;
  function steer(e) {
    const r = stick.getBoundingClientRect();
    const x = e.clientX-r.left-r.width/2, y = e.clientY-r.top-r.height/2;
    const d = Math.hypot(x,y), scale = Math.max(d,r.width*.35);
    sx = d < 7 ? 0 : x/scale;
    sy = d < 7 ? 0 : -y/scale;
    stick.firstChild.style.transform = 'translate('+sx*r.width*.32+'px,'+(-sy*r.width*.32)+'px)';
    sync();
  }
  function sync() {
    s.moveX = sx; s.moveY = sy; s.sprint = sy > .92 && !ctx.player?.proneOn;   // Kriechen mit vollem Stick bleibt Kriechen
    for (const k of ['fire','aim','crouch','jumpHeld']) s[k] = !!controls.get(k)?.classList.contains('down');
  }
  bind(stick, steer, steer, () => { sx = sy = 0; stick.firstChild.style.transform = ''; sync(); });
  const begin = e => { dx=e.clientX; dy=e.clientY; };
  const look = e => {
    const scale = 3.5 * ctx.settings.sensitivity / innerWidth;
    s.lookX += (e.clientX-dx)*scale; s.lookY -= (e.clientY-dy)*scale;
    begin(e);
  };
  bind(root.firstChild, begin, look, () => {});
  for (const [label,action,hold] of [['Wechsel','nextWeapon'],['Laden','reload'],['Sprung','jump','jumpHeld'],['Ducken',null,'crouch'],['Zielen',null,'aim'],['Feuer',null,'fire'],['Fähigkeit','ability'],['Flares','flares'],['Liegen','prone'],['Pause','pause']]) {
    const b = document.createElement('button');
    b.textContent = label;
    if (hold) controls.set(hold,b);
    root.lastChild.append(b);
    bind(b, e => { b.classList.add('down'); if (action) s[action]=true; if (hold==='fire') begin(e); sync(); },
      hold==='fire' ? look : () => {}, () => { b.classList.remove('down'); sync(); });
  }
  const reset = () => {
    for (const v of held.values()) v.stop();
    held.clear(); s.useTouch = false; refresh();
  };
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
  window.addEventListener('pagehide',reset);
  return active => {
    reset();
    root.hidden = !active;
    document.body.classList.toggle('touch-ui',active);
    document.body.classList.toggle('tablet-active',active);
  };
}
