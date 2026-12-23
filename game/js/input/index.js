import { pad, tablet } from './tablet.js';
// Input manager: keyboard + mouse (desktop.js) writing into one shared state (see state.js).
// Key bindings live in ctx.settings.keys (see bindings.js); the options menu edits that object while the game runs.
import { createInputState, endFrame } from './state.js';
import { attachDesktop } from './desktop.js';
import { attachTouch } from './touch.js';
import { createGamepad } from './gamepad.js';
import { normalizeBindings } from './bindings.js';

export function createInput(ctx) {
  const state = createInputState();
  if (!ctx.settings.keys) ctx.settings.keys = normalizeBindings(null);
  const bindings = () => ctx.settings.keys;
  const desktop = attachDesktop(state, ctx.renderer.domElement, () => ctx.settings.sensitivity, bindings);
  const activate = pad(ctx, state, desktop.refresh);
  const gamepad = createGamepad(ctx, state, desktop);
  attachTouch(state, () => {
    if (tablet()) state.useHeld = state.useTouch;
    else desktop.refresh();
  });

  return {
    state,
    desktop,
    tablet,
    gamepad,
    /** Is this KeyboardEvent the key bound to `action`? (for the few systems that listen to keydown themselves) */
    keyIs(e, action) { const k = bindings()[action]; return !!k && e.code === k; },
    /** Grab the mouse when a match is running, release it otherwise. */
    setActive(active) {
      if (tablet()) activate(active);
      else if (active) desktop.lock(); else desktop.unlock();
    },
    endFrame() { endFrame(state); },
  };
}
