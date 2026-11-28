// Android bridge: only active inside the Jungle Strike Android app (window.AndroidBridge is injected by the native
// WebView). There, real Pointer Lock is unreliable, so the app captures the mouse natively (View.requestPointerCapture)
// and calls into window.__androidBridge below. This file rebuilds exactly what input/desktop.js expects from a browser:
//   canvas.requestPointerLock() / document.exitPointerLock() / document.pointerLockElement / 'pointerlockchange',
//   plus mousemove (movementX/Y), mousedown/mouseup (button) and wheel events on window.
// Without window.AndroidBridge (PC browser, Electron, tests) this module does nothing.
//
// Native -> JS (all on window.__androidBridge):  captured(bool)  move(dx, dy)  button(button, down)  wheel(dy)  back()
// JS -> native (window.AndroidBridge, @JavascriptInterface):  lock()  unlock()  info() -> JSON string

const native = window.AndroidBridge;
if (native && !window.__androidBridge) install(native);

function install(nat) {
  let lockedEl = null;       // element that currently owns the (native) pointer capture
  let wantEl = null;         // element that asked for the lock (becomes lockedEl once the native side confirms)

  /** Run `fn`, never let a native-call problem reach the game. */
  const safe = (fn) => { try { return fn(); } catch (e) { console.warn('[android-bridge]', e && e.message); return undefined; } };

  // --- Pointer Lock API replacement ----------------------------------------------------------------------------
  const proto = (typeof Element !== 'undefined') ? Element.prototype : null;
  if (proto) {
    proto.requestPointerLock = function requestPointerLock() {
      wantEl = this;
      safe(() => nat.lock());
      return Promise.resolve();
    };
  }
  document.exitPointerLock = function exitPointerLock() {
    wantEl = null;
    safe(() => nat.unlock());
  };
  safe(() => Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => lockedEl }));

  const fireChange = () => document.dispatchEvent(new Event('pointerlockchange'));

  // --- Mouse events for desktop.js -------------------------------------------------------------------------------
  const target = () => window;
  const mouse = (type, init) => {
    try { target().dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, ...init })); } catch (e) { /* ignore */ }
  };

  // The synthetic mousemove carries movementX/Y; MouseEventInit supports them in Chromium. If a build ignores them,
  // fall back to defining the properties on the event object.
  const moveEvent = (dx, dy) => {
    const ev = new MouseEvent('mousemove', { bubbles: true, cancelable: true, view: window, movementX: dx, movementY: dy });
    if (ev.movementX !== dx || ev.movementY !== dy) {
      Object.defineProperty(ev, 'movementX', { value: dx });
      Object.defineProperty(ev, 'movementY', { value: dy });
    }
    return ev;
  };

  const held = new Set();    // buttons the native side reported down (released again when the capture ends)

  const bridge = {
    /** Native side confirms (true) or reports the loss (false) of the pointer capture. */
    captured(on) {
      if (on) {
        if (lockedEl) return;
        if (!wantEl) return;   // capture the game did not ask for (e.g. restored by Android after a focus change): ignored, native releases it
        lockedEl = wantEl;
        fireChange();
      } else {
        for (const b of [...held]) bridge.button(b, false);
        if (!lockedEl) { wantEl = null; return; }
        lockedEl = null; wantEl = null;
        fireChange();
      }
    },
    /** Relative mouse movement in device pixels since the last call. */
    move(dx, dy) {
      if (!lockedEl || (!dx && !dy)) return;
      try { target().dispatchEvent(moveEvent(dx, dy)); } catch (e) { /* ignore */ }
    },
    /** Mouse button: 0 left, 1 middle, 2 right, 3 back, 4 forward. */
    button(button, down) {
      if (down) { held.add(button); mouse('mousedown', { button, buttons: 1 << button }); }
      else { if (!held.delete(button) && !lockedEl) return; mouse('mouseup', { button, buttons: 0 }); }
    },
    /** Mouse wheel; positive = scroll down (same sign as WheelEvent.deltaY). */
    wheel(dy) {
      if (!dy) return;
      try { target().dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, view: window, deltaY: dy })); } catch (e) { /* ignore */ }
    },
    /** Android Back key / gesture: acts like Esc (pause), never closes the app. */
    back() {
      const init = { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true };
      window.dispatchEvent(new KeyboardEvent('keydown', init));
      window.dispatchEvent(new KeyboardEvent('keyup', init));
    },
    /** App moved to the background: drop every held button/key so nothing stays stuck. */
    blur() {
      window.dispatchEvent(new Event('blur'));
    },
  };
  window.__androidBridge = bridge;
  document.documentElement.classList.add('android-app');
  document.addEventListener('contextmenu', (e) => e.preventDefault());
}
