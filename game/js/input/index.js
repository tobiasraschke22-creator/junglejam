// Input manager: keyboard + mouse (desktop.js) writing into one shared state (see state.js).
import { createInputState, endFrame } from './state.js';
import { attachDesktop } from './desktop.js';

export function createInput(ctx) {
  const state = createInputState();
  const desktop = attachDesktop(state, ctx.renderer.domElement, () => ctx.settings.sensitivity);

  return {
    state,
    desktop,
    /** Grab the mouse when a match is running, release it otherwise. */
    setActive(active) {
      if (active) desktop.lock(); else desktop.unlock();
    },
    endFrame() { endFrame(state); },
  };
}
