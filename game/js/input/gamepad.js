// Gamepad im Spiel (Standardbelegung wie Xbox/PlayStation, PC und Tablet): liest den Knopfzustand je Bild und schreibt in den
// gemeinsamen Eingabezustand. Menüs bedient ui/pad-menu.js; `inGame()` sagt ihm, wann das Spiel den Gamepad hat.
import { mouseInvertY } from './mouse-prefs.js';
import { createPadAim } from './pad-aim.js';

export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, BACK: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
const DEAD = 0.15, YAW = 3.4, PITCH = 2.2, HOLD = 0.28;           // Totbereich, größte Drehung (rad/s), „lange gedrückt“ (s)
let gameAt = -1e9;
export const inGame = () => performance.now() - gameAt < 200;

/** Erster angeschlossener Gamepad oder null. */
export function firstPad() {
  const l = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of l) if (p && p.connected && p.buttons.length >= 12) return p;
  return null;
}
export const pressed = (p, i) => { const b = p.buttons[i]; return !!b && (b.pressed || b.value > 0.35); };

/** Stick mit rundem Totbereich, Länge 0..1. */
export function stick(p, i) {
  const x = p.axes[i] || 0, y = p.axes[i + 1] || 0, l = Math.hypot(x, y);
  if (l < DEAD) return [0, 0, 0];
  const k = Math.min(1, (l - DEAD) / (0.96 - DEAD));
  return [x / l * k, y / l * k, k];
}

export function createGamepad(ctx, state, desktop) {
  const prev = [], since = [], fired = [], aim = createPadAim(ctx);
  let active = false, fresh = true, crouch = false, sprint = false, moved = false, using = false, ramp = 0;
  const hold = desktop.padHeld;

  const key = (action) => {                                        // Aktionen mit eigenem Tastenhorcher (Messer, Karte, Lampe …)
    const code = action === 'seat' ? 'KeyN' : (ctx.settings.keys || {})[action];
    if (!code || code.startsWith('Mouse')) return;
    for (const t of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(t, { code, bubbles: true, cancelable: true }));
  };
  const rumble = (strong, weak, ms) => {
    if (!active || ctx.opts?.padRumble === false) return;
    try { firstPad()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => {}); } catch { /* ohne Vibration */ }
  };
  ctx.events.on('weaponFired', () => rumble(0.25, 0.45, 60));
  ctx.events.on('damage', (e) => { if (e.target === ctx.player) rumble(0.7, 0.5, 160); });
  ctx.events.on('explosion', (e) => {
    const d = ctx.player && e.position ? ctx.player.position.distanceTo(e.position) : 99;
    if (d < 25) rumble(1 - d / 28, 0.6 - d / 45, 300);
  });

  function release() {
    if (!active) return;
    active = false; fresh = true; crouch = sprint = using = false; ramp = 0;
    hold.clear(); state.moveX = state.moveY = 0; desktop.refresh();
  }

  function dead(down) {                                            // wartet auf den Einsatz: A = sofort, Steuerkreuz = Klasse
    const send = (code) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
    if (down(BTN.A)) send('Enter');
    [BTN.UP, BTN.RIGHT, BTN.DOWN, BTN.LEFT].forEach((b, i) => { if (down(b)) send('Digit' + (i + 1)); });
  }

  return {
    get active() { return active; },
    /** Je Bild vor dem Spielschritt; `on` = Spiel läuft (nicht in Pause, nicht im Menü). */
    frame(dt, on) {
      const p = on ? firstPad() : null, pl = ctx.player;
      if (!p || !pl) { release(); return; }
      gameAt = performance.now();
      const now = gameAt / 1000, is = [];
      for (let i = 0; i < 16; i++) {
        is[i] = pressed(p, i);
        if (fresh) { prev[i] = is[i]; since[i] = is[i] ? 1e9 : 0; }   // schon im Menü gedrückt: zählt erst beim nächsten Mal
        else if (is[i] && !prev[i]) { since[i] = now; fired[i] = false; }
      }
      const L = stick(p, 0), R = stick(p, 2);
      const down = (i) => is[i] && !prev[i], up = (i) => !is[i] && prev[i] && since[i] < 1e8;
      const long = (i) => is[i] && !fired[i] && since[i] < 1e8 && now - since[i] >= HOLD && (fired[i] = true);
      if (!active && (L[2] || R[2] || is.some((v, i) => v && !prev[i]))) active = true;
      fresh = false;
      if (active) {
        const veh = !!pl.vehicle, jet = veh && pl.vehicle.kind === 'jet';
        if (!pl.alive) { dead(down); crouch = sprint = using = false; }
        // --- halten
        if (down(BTN.L3)) sprint = true;
        if (L[1] > -0.3 || veh) sprint = false;
        if (sprint || down(BTN.A)) crouch = false;
        if (!veh && up(BTN.B) && !fired[BTN.B]) { if (pl.proneOn) state.prone = true; else crouch = !crouch; }
        if (!veh && long(BTN.B)) { state.prone = true; crouch = false; }
        if (veh ? down(BTN.X) : long(BTN.X)) { state.use = true; using = true; }
        if (!is[BTN.X]) using = false;
        const want = { fire: is[BTN.RT], aim: is[BTN.LT], jump: is[BTN.A], sprint: veh ? is[BTN.L3] : sprint, crouch: veh ? is[BTN.B] : crouch, use: using };
        let diff = false;
        for (const k in want) if (want[k] !== hold.has(k)) { diff = true; if (want[k]) hold.add(k); else hold.delete(k); }
        if (diff) desktop.refresh();
        // --- einmal
        if (down(BTN.A)) state.jump = true;
        if (!veh && up(BTN.X) && !fired[BTN.X]) state.reload = true;
        if (down(BTN.Y)) { if (veh && !jet) key('seat'); else state.nextWeapon = true; }
        if (down(BTN.LB)) state.grenade = true;
        if (down(BTN.RB)) state.gadget = true;
        if (down(BTN.R3)) key('melee');
        if (down(BTN.BACK)) key('commandMap');
        if (down(BTN.START)) state.pause = true;
        if (pl.alive) {
          if (down(BTN.UP)) state.ability = true;
          if (down(BTN.DOWN)) state.gadgetNext = true;
          if (down(BTN.LEFT)) key('lamp');
          if (down(BTN.RIGHT)) { if (veh) state.flares = true; else state.charge = true; }
        }
        // --- Sticks: links laufen, rechts umsehen (feine Mitte, außen schneller)
        if (L[2]) { state.moveX = L[0]; state.moveY = -L[1]; moved = true; } else if (moved) { moved = false; desktop.refresh(); }
        ramp = R[2] > 0.93 ? Math.min(1, ramp + dt * 2.5) : 0;
        if (R[2]) {
          const c = Math.pow(R[2], 0.9) * (ctx.opts?.padSens || 1) * dt * (jet ? 0.22 : veh ? 1 : aim.slow(dt));
          state.lookX += R[0] * c * YAW * (1 + ramp * 0.5);
          state.lookY += (mouseInvertY() ? R[1] : -R[1]) * c * PITCH;
        }
      }
      for (let i = 0; i < 16; i++) prev[i] = is[i];
    },
  };
}
