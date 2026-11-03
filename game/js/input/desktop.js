// Keyboard + mouse (pointer lock) input.
const MOUSE_SCALE = 0.0022;

export function attachDesktop(state, canvas, getSensitivity) {
  const keys = new Set();
  const update = () => {
    state.moveY = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    state.moveX = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    state.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    state.crouch = keys.has('KeyC') || keys.has('ControlLeft');
    state.useHeld = keys.has('KeyF') || (!state.realism && keys.has('KeyE'));
    if (state.realism) state.lean = (keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0);
  };

  const onKeyDown = (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    switch (e.code) {
      case 'Space': state.jump = true; e.preventDefault(); break;
      case 'KeyR': state.reload = true; break;
      case 'KeyG': state.grenade = true; break;
      case 'KeyE': if (!state.realism) state.use = true; break;
      case 'KeyF': state.use = true; break;
      case 'KeyB': case 'KeyX': state.special = true; break;
      case 'KeyZ': state.ability = true; break;
      case 'KeyQ': if (!state.realism) state.nextWeapon = true; break;
      case 'Tab': if (state.realism) state.nextWeapon = true; e.preventDefault(); break;
      case 'Digit1': state.slot = 1; break;
      case 'Digit2': state.slot = 2; break;
      case 'Digit3': state.slot = 3; break;
      case 'Escape': case 'KeyP': state.pause = true; break;
    }
    update();
  };
  const onKeyUp = (e) => { keys.delete(e.code); update(); };
  const onMouseMove = (e) => {
    if (document.pointerLockElement !== canvas) return;
    const s = MOUSE_SCALE * getSensitivity();
    state.lookX += e.movementX * s;
    state.lookY -= e.movementY * s;
  };
  const onMouseDown = (e) => {
    if (document.pointerLockElement !== canvas) return;
    if (e.button === 0) state.fire = true;
    if (e.button === 2) state.aim = true;
  };
  const onMouseUp = (e) => {
    if (e.button === 0) state.fire = false;
    if (e.button === 2) state.aim = false;
  };
  const onWheel = (e) => { if (document.pointerLockElement === canvas && Math.abs(e.deltaY) > 2) state.nextWeapon = true; };
  const onBlur = () => { keys.clear(); state.fire = false; state.aim = false; update(); };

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
  };
}
