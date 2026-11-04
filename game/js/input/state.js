// Shared input state. Desktop (desktop.js) and touch (touch.js) both write into it.
// Gameplay code only reads it. Edge flags (jump, reload, grenade, nextWeapon, slot, crouchToggle)
// are true for exactly one frame; look deltas accumulate between frames and are reset in endFrame().
export function createInputState() {
  return {
    moveX: 0,          // -1 left .. +1 right
    moveY: 0,          // -1 back .. +1 forward
    lookX: 0,          // yaw delta in radians this frame (positive = turn right)
    lookY: 0,          // pitch delta in radians this frame (positive = look up)
    fire: false,       // held
    aim: false,        // held (desktop) or toggled (touch)
    sprint: false,     // held
    crouch: false,     // held / toggled
    jump: false,       // edge
    reload: false,     // edge
    grenade: false,    // edge
    nextWeapon: false, // edge
    slot: 0,           // edge: 1..3 to pick a weapon slot, 0 = none
    pause: false,      // edge
    use: false,        // edge: enter/leave vehicle (E key / touch button)
    special: false,    // edge: call in the earned special (artillery strike; B key / touch button)
    lamp: false,       // edge: flashlight toggle (L key / touch button LAMPE)
    ability: false,    // edge: class ability (Z key / touch button FÄHIGKEIT) – js/classes
    lean: 0,           // realism: -1 lean left, +1 lean right (held; Q/E or touch buttons)
    realism: false,    // set by main.js (settings.realism === 'tactical'): Q/E lean, Tab = next weapon, F = use
    useHeld: false,    // held: E/F key or touch use button (revive / repair)
  };
}

export function endFrame(s) {
  s.lookX = 0;
  s.lookY = 0;
  s.jump = false;
  s.reload = false;
  s.grenade = false;
  s.nextWeapon = false;
  s.slot = 0;
  s.pause = false;
  s.use = false;
  s.special = false;
  s.ability = false;
  s.lamp = false;
}
