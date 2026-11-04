// Options, tab "Steuerung": every action with its key. Click a key, press the new key (or a mouse button) to change it;
// Esc cancels. Bindings are stored in localStorage 'js-settings' (field `keys`), the running game reads them live.
import { opts, saveOptions, notifyOptions } from './options-store.js';
import { el } from './options-ui.js';
import { ACTIONS, SECTIONS, defaultBindings, assignBinding, codeLabel, mouseCode } from '../input/bindings.js';

let cap = null;      // { action, btn, stop } while waiting for a key
let message = '';    // result of the last change (swap notice, "fest belegt", ...)
let redrawFn = null;

export function cancelCapture() {
  if (!cap) return;
  const { btn, action } = cap;
  cap.stop();
  cap = null;
  btn.classList.remove('wait');
  btn.textContent = codeLabel(opts.keys[action]);
}

function finish(code) {
  const { action } = cap;
  cancelCapture();
  message = assignBinding(opts.keys, action, code);
  saveOptions(); notifyOptions();
  redrawFn?.();
}

function startCapture(action, btn) {
  cancelCapture();
  message = '';
  btn.classList.add('wait');
  btn.textContent = 'Taste drücken …';
  const onKey = (e) => {
    e.preventDefault(); e.stopImmediatePropagation(); // the game must not react to this key press
    if (e.repeat) return;
    if (e.code === 'Escape') { cancelCapture(); return; }
    finish(e.code);
  };
  const onMouse = (e) => {
    const row = e.target.closest?.('.keybtn');
    if (e.button === 0 && row !== btn) { cancelCapture(); return; } // left click elsewhere: cancel (a key button starts its own capture)
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.button === 0) window.addEventListener('click', (c) => c.stopImmediatePropagation(), { capture: true, once: true }); // do not restart
    else { // no browser context menu after a right click (it arrives on mouse-up, a moment later)
      window.addEventListener('contextmenu', onMenu, true);
      setTimeout(() => window.removeEventListener('contextmenu', onMenu, true), 800);
    }
    finish(mouseCode(e));
  };
  const onMenu = (e) => e.preventDefault();
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('mousedown', onMouse, true);
  cap = {
    action, btn,
    stop() {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onMouse, true);
    },
  };
}

export function buildKeys(root, { redraw }) {
  redrawFn = redraw;
  root.appendChild(el('p', 'opt-note', 'Auf eine Taste klicken, dann die neue Taste oder eine Maustaste drücken. Esc bricht ab. Pfeiltasten, Strg links, Shift rechts, X und P funktionieren zusätzlich.'));
  const grid = el('div', 'keys-grid');
  SECTIONS.forEach((title, si) => {
    const sec = el('div', 'keys-sec');
    sec.appendChild(el('h3', 'opt-h', title));
    for (const a of ACTIONS.filter((x) => x.sec === si)) {
      const row = el('div', 'key-row');
      const name = el('span', 'kl', a.label);
      if (a.note) name.appendChild(el('small', '', ' ' + a.note));
      const btn = el('button', 'keybtn' + (opts.keys[a.id] ? '' : ' unset'), codeLabel(opts.keys[a.id]));
      btn.type = 'button';
      btn.dataset.action = a.id;
      btn.addEventListener('click', () => startCapture(a.id, btn));
      row.append(name, btn);
      sec.appendChild(row);
    }
    grid.appendChild(sec);
  });
  root.appendChild(grid);
  const foot = el('div', 'keys-foot');
  foot.appendChild(el('p', 'opt-note warn keys-msg', message));
  const reset = el('button', 'reset', 'Standard-Tasten');
  reset.type = 'button';
  reset.addEventListener('click', () => {
    cancelCapture();
    Object.assign(opts.keys, defaultBindings()); // same object: the running game sees it
    message = 'Alle Tasten sind wieder auf Standard.';
    saveOptions(); notifyOptions(); redraw();
  });
  foot.appendChild(reset);
  root.appendChild(foot);
}

/** One line for the main menu: the most important keys as currently bound. */
export function controlsHint() {
  const k = opts.keys, L = (a) => codeLabel(k[a]);
  return `${L('forward')}${L('left')}${L('back')}${L('right')} laufen · ${L('fire')} Feuer · ${L('aim')} zielen · ${L('reload')} nachladen · ${L('jump')} springen · ${L('pause')} Pause. Alle Tasten unter Optionen.`;
}
