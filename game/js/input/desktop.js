// Keyboard + mouse (pointer lock) input. Which key does what comes from the bindings (bindings.js, edited in the
// options menu); the defaults are the keys the game always used. Keyboard and mouse buttons share one "held" set.
import { ACTIONS, ALT } from './bindings.js';
import { mouseInvertY } from './mouse-prefs.js';

const MOUSE_SCALE = 0.0022;

export function attachDesktop(state, canvas, getSensitivity, getBindings) {
  const keys = new Set();   // held codes: KeyboardEvent.code and 'Mouse0'.. (mouse buttons only while the pointer is locked)
  const padHeld = new Set();   // gehaltene Aktionen des Gamepads (gamepad.js)
  const bind = () => getBindings() || {};
  const down = (a) => { const k = bind()[a]; return padHeld.has(a) || (!!k && keys.has(k)) || (ALT[a] || []).some((c) => keys.has(c)); };

  const update = () => {
    state.moveY = (down('forward') ? 1 : 0) - (down('back') ? 1 : 0);
    state.moveX = (down('right') ? 1 : 0) - (down('left') ? 1 : 0);
    state.sprint = down('sprint');
    state.crouch = down('crouch');
    state.jumpHeld = down('jump');
    state.fire = down('fire');
    state.aim = down('aim');
    state.useHeld = down('use') || (!state.realism && down('use2')) || state.useTouch;
    if (state.realism) state.lean = (down('leanRight') ? 1 : 0) - (down('leanLeft') ? 1 : 0);
  };

  // One-frame actions (edge flags), by action id. Realismus switches some of them on or off.
  const EDGE = {
    jump: () => { state.jump = true; },
    prone: () => { state.prone = true; },
    reload: () => { state.reload = true; },
    grenade: () => { state.grenade = true; },
    use: () => { state.use = true; },
    use2: () => { if (!state.realism) state.use = true; },
    special: () => { state.special = true; },
    ability: () => { state.ability = true; },
    gadget: () => { state.gadget = true; },
    gadgetNext: () => { state.gadgetNext = true; },
    charge: () => { state.charge = true; },
    flares: () => { state.flares = true; },
    orderAttack: () => { state.order = 1; },
    orderCover: () => { state.order = 2; },
    orderRally: () => { state.order = 3; },
    nextWeapon: () => { if (!state.realism) state.nextWeapon = true; },
    nextWeaponReal: () => { if (state.realism) state.nextWeapon = true; },
    slot1: () => { state.slot = 1; },
    slot2: () => { state.slot = 2; },
    slot3: () => { state.slot = 3; },
    pause: () => { state.pause = true; },
  };

  /** A key or mouse button went down. */
  const press = (code) => {
    const b = bind();
    keys.add(code);
    for (const a of ACTIONS) {
      if (EDGE[a.id] && (b[a.id] === code || (ALT[a.id] || []).includes(code))) EDGE[a.id]();
    }
    update();
  };

  const onKeyDown = (e) => {
    if (e.repeat) return;
    const b = bind();
    if (e.code === 'Space' || e.code === 'Tab' || e.code === b.jump || e.code === b.nextWeaponReal) e.preventDefault();
    press(e.code);
  };
  const onKeyUp = (e) => { keys.delete(e.code); update(); };
  const onMouseMove = (e) => {
    if (document.pointerLockElement !== canvas) return;
    const s = MOUSE_SCALE * getSensitivity();
    state.lookX += e.movementX * s;
    state.lookY += (mouseInvertY() ? e.movementY : -e.movementY) * s;   // options: Y-Achse umkehren
  };
  const onMouseDown = (e) => {
    if (document.pointerLockElement !== canvas) return;
    press('Mouse' + e.button);
  };
  const onMouseUp = (e) => { keys.delete('Mouse' + e.button); update(); };
  const onWheel = (e) => { if (document.pointerLockElement === canvas && Math.abs(e.deltaY) > 2) state.nextWeapon = true; };
  const onBlur = () => { keys.clear(); update(); };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('blur', onBlur);
  window.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    lock() { canvas.requestPointerLock?.()?.catch?.(() => {}); },
    unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
    get locked() { return document.pointerLockElement === canvas; },
    /** Recompute held actions after the bindings changed (options menu while paused). */
    refresh: update,
    padHeld,
  };
}
