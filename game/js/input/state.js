// Shared input state. Desktop (desktop.js) writes into it; which key sets which flag comes from bindings.js (options menu).
// Gameplay code only reads it. Edge flags (jump, reload, grenade, nextWeapon, slot, crouchToggle)
// are true for exactly one frame; look deltas accumulate between frames and are reset in endFrame().
export function createInputState() {
  return {
    moveX: 0,          // -1 left .. +1 right
    moveY: 0,          // -1 back .. +1 forward
    lookX: 0,          // yaw delta in radians this frame (positive = turn right)
    lookY: 0,          // pitch delta in radians this frame (positive = look up)
    fire: false,       // held
    aim: false,        // held
    sprint: false,     // held
    crouch: false,     // held / toggled
    prone: false,      // edge: lie down / get up
    jump: false,       // edge
    jumpHeld: false,   // held (helicopter: climb)
    reload: false,     // edge
    grenade: false,    // edge
    nextWeapon: false, // edge
    slot: 0,           // edge: 1..4 to pick a weapon slot, 0 = none
    pause: false,      // edge
    use: false,        // edge: enter/leave vehicle (E key)
    special: false,    // edge: call in the earned special (artillery strike; B key)
    lamp: false,       // edge: flashlight toggle (L key LAMPE)
    ability: false,    // edge: class ability (Z key FÄHIGKEIT) – js/classes
    gadget: false,     // edge: use the active class gadget (H key / touch button GADGET) – js/classes/gadgets
    gadgetNext: false, // edge: switch to the next unlocked gadget of the class (J key / long press on the touch button)
    charge: false,     // edge: place an explosive charge (T key) – js/gameplay
    flares: false,     // edge: drop flares (K key / touch button FLARES) – jet and helicopter, js/vehicles/countermeasures.js
    order: 0,          // edge: team command 1 Angriff, 2 Deckung, 3 Sammeln (keys 5-7) – js/gameplay
    support: '',       // edge: Frontlinie support call from the touch buttons ('artillery'|'smoke'|'supply') – js/input/touch-orders.js
    lean: 0,           // realism: -1 lean left, +1 lean right (held; default Q/E)
    realism: false,    // set by main.js (settings.realism === 'tactical'): Q/E lean, Tab = next weapon, F = use
    useTouch: false,   // held: touch button "Benutzen" (js/input/touch.js)
    useHeld: false,    // held: E/F key (revive / repair)
  };
}

export function endFrame(s) {
  s.lookX = 0;
  s.lookY = 0;
  s.jump = false;
  s.prone = false;
  s.reload = false;
  s.grenade = false;
  s.nextWeapon = false;
  s.slot = 0;
  s.pause = false;
  s.use = false;
  s.special = false;
  s.ability = false;
  s.gadget = false;
  s.gadgetNext = false;
  s.lamp = false;
  s.charge = false;
  s.flares = false;
  s.order = 0;
  s.support = '';
}
