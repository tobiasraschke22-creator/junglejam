// Input manager: combines desktop + touch into one shared state (see state.js).
import { createInputState, endFrame } from './state.js';
import { attachDesktop } from './desktop.js';
import { attachTouch } from './touch.js';

export function isTouchDevice() {
  return ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
}

export function createInput(ctx) {
  const state = createInputState();
  const touch = isTouchDevice();
  const desktop = attachDesktop(state, ctx.renderer.domElement, () => ctx.settings.sensitivity);
  const touchCtl = touch ? attachTouch(state, document.getElementById('touch'), () => ctx.settings.sensitivity, ctx) : null;

  return {
    state,
    isTouch: touch,
    desktop,
    touch: touchCtl,
    /** Show/hide on-screen controls and grab the mouse when a match is running. */
    setActive(active) {
      if (touchCtl) touchCtl.setVisible(active);
      const mouse = !touch || matchMedia('(any-pointer: fine)').matches;
      if (mouse) { if (active) desktop.lock(); else desktop.unlock(); }
    },
    endFrame() { endFrame(state); },
  };
}
