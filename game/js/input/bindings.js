// Key bindings: action list, defaults, validation, conflict handling and key labels.
// A binding is a KeyboardEvent.code ('KeyW', 'Space', ...) or a mouse button ('Mouse0' left, 'Mouse1' middle, 'Mouse2' right, ...).
// '' means unbound. The defaults equal the keys the game always used. Stored in localStorage 'js-settings' (field `keys`).
//   mode: '' = always, 'n' = only without Realismus, 'r' = only with Realismus (two such actions may share a key).
export const SECTIONS = ['Bewegung', 'Kampf', 'Waffen', 'Sonstiges'];

export const ACTIONS = [
  { id: 'forward', label: 'Vorwärts', sec: 0, def: 'KeyW' },
  { id: 'back', label: 'Rückwärts', sec: 0, def: 'KeyS' },
  { id: 'left', label: 'Links', sec: 0, def: 'KeyA' },
  { id: 'right', label: 'Rechts', sec: 0, def: 'KeyD' },
  { id: 'jump', label: 'Springen', sec: 0, def: 'Space' },
  { id: 'crouch', label: 'Ducken', sec: 0, def: 'KeyC' },
  { id: 'prone', label: 'Hinlegen / Aufstehen', sec: 0, def: 'KeyN' },
  { id: 'sprint', label: 'Sprinten', sec: 0, def: 'ShiftLeft' },
  { id: 'leanLeft', label: 'Lehnen links', note: 'Realismus', sec: 0, def: 'KeyQ', mode: 'r' },
  { id: 'leanRight', label: 'Lehnen rechts', note: 'Realismus', sec: 0, def: 'KeyE', mode: 'r' },
  { id: 'fire', label: 'Feuer', sec: 1, def: 'Mouse0' },
  { id: 'aim', label: 'Zielen', sec: 1, def: 'Mouse2' },
  { id: 'reload', label: 'Nachladen', sec: 1, def: 'KeyR' },
  { id: 'grenade', label: 'Granate', sec: 1, def: 'KeyG' },
  { id: 'melee', label: 'Messer', sec: 1, def: 'KeyV' },
  { id: 'inspect', label: 'Waffe ansehen', sec: 1, def: 'KeyI' },
  { id: 'slot1', label: 'Waffe 1', sec: 2, def: 'Digit1' },
  { id: 'slot2', label: 'Waffe 2', sec: 2, def: 'Digit2' },
  { id: 'slot3', label: 'Waffe 3', sec: 2, def: 'Digit3' },
  { id: 'slot4', label: 'Waffe 4', sec: 2, def: 'Digit4' },
  { id: 'nextWeapon', label: 'Nächste Waffe', sec: 2, def: 'KeyQ', mode: 'n' },
  { id: 'nextWeaponReal', label: 'Nächste Waffe', note: 'Realismus', sec: 2, def: 'Tab', mode: 'r' },
  { id: 'use', label: 'Benutzen / Einsteigen', sec: 3, def: 'KeyF' },
  { id: 'use2', label: 'Benutzen, zweite Taste', note: 'ohne Realismus', sec: 3, def: 'KeyE', mode: 'n' },
  { id: 'ability', label: 'Klassenfähigkeit', sec: 3, def: 'KeyZ' },
  { id: 'gadget', label: 'Gadget einsetzen', sec: 3, def: 'KeyH' },
  { id: 'gadgetNext', label: 'Gadget wechseln', sec: 3, def: 'KeyJ' },
  { id: 'special', label: 'Spezial (Artillerie)', sec: 3, def: 'KeyB' },
  { id: 'lamp', label: 'Taschenlampe', sec: 3, def: 'KeyL' },
  { id: 'charge', label: 'Sprengladung setzen', sec: 1, def: 'KeyT' },
  { id: 'orderAttack', label: 'Befehl: Angriff', sec: 3, def: 'Digit5' },
  { id: 'orderCover', label: 'Befehl: Deckung', sec: 3, def: 'Digit6' },
  { id: 'orderRally', label: 'Befehl: Sammeln', sec: 3, def: 'Digit7' },
  { id: 'supportArtillery', label: 'Unterstützung: Artillerie', note: 'Frontlinie', sec: 3, def: 'Digit8' },
  { id: 'supportSmoke', label: 'Unterstützung: Rauch', note: 'Frontlinie', sec: 3, def: 'Digit9' },
  { id: 'supportSupply', label: 'Unterstützung: Versorgung', note: 'Frontlinie', sec: 3, def: 'Digit0' },
  { id: 'commandMap', label: 'Kommandokarte', note: 'Frontlinie', sec: 3, def: 'KeyM' },
  { id: 'rtsView', label: 'Draufsicht (RTS)', note: 'Frontlinie', sec: 3, def: 'Tab', mode: 'n' },
  { id: 'rtsViewReal', label: 'Draufsicht (RTS)', note: 'Frontlinie, Realismus', sec: 3, def: 'KeyY', mode: 'r' },
  { id: 'takeOver', label: 'In Bot springen', note: 'in der Draufsicht', sec: 3, def: 'KeyF', rts: true },
  { id: 'flares', label: 'Täuschkörper (Flares)', note: 'Jet, Hubschrauber', sec: 1, def: 'KeyK' },
  { id: 'pause', label: 'Pause', sec: 3, def: 'Escape' },
];

/** Fixed second keys that always work in addition to the binding (as before the options menu existed). */
export const ALT = {
  forward: ['ArrowUp'], back: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  crouch: ['ControlLeft'], sprint: ['ShiftRight'], special: ['KeyX'], pause: ['KeyP'],
};
const RESERVED = new Set(Object.values(ALT).flat());

export const DEFAULT_BINDINGS = Object.freeze(Object.fromEntries(ACTIONS.map((a) => [a.id, a.def])));
const BY_ID = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));
const CODE_RE = /^[A-Za-z0-9]{1,24}$/;

export function defaultBindings() { return { ...DEFAULT_BINDINGS }; }

/** Old or broken saves: every action gets a valid value, unknown fields are dropped. */
export function normalizeBindings(saved) {
  const out = defaultBindings();
  if (saved && typeof saved === 'object') {
    for (const id of Object.keys(out)) {
      const v = saved[id];
      if (v === '' || (typeof v === 'string' && CODE_RE.test(v))) out[id] = v;
    }
    // seit dem Speichern neu hinzugekommene Aktion, deren Standardtaste schon vergeben ist: unbelegt lassen
    for (const a of ACTIONS) if (saved[a.id] === undefined && ACTIONS.some((o) => saved[o.id] === out[a.id] && overlap(a, o))) out[a.id] = '';
  }
  return out;
}

// rts: only active in the top-down view, so it may share a key with normal actions.
const overlap = (a, b) => !!a.rts === !!b.rts && (!a.mode || !b.mode || a.mode === b.mode);

/** Which other action already uses this code (and is active at the same time)? */
function holderOf(keys, action, code) {
  return ACTIONS.find((o) => o.id !== action && keys[o.id] === code && overlap(BY_ID[action], o));
}

/** Codes that cannot be assigned: fixed second keys, F-keys (browser / FPS counter), Windows key, menu key, Escape (= cancel). */
export function isForbidden(code, action) {
  if (code === 'Escape') return true;
  if (/^F\d{1,2}$/.test(code) || /^Meta/.test(code) || code === 'ContextMenu') return true;
  return RESERVED.has(code) && !(ALT[action] || []).includes(code);
}

/**
 * Give `code` to `action`. A conflicting action receives the old key of `action` (swap); if that would conflict again
 * it is left unbound. Returns a short message for the screen, or '' if nothing special happened.
 */
export function assignBinding(keys, action, code) {
  if (!BY_ID[action] || isForbidden(code, action)) return code === 'Escape' ? '' : 'Diese Taste ist fest belegt.';
  const old = keys[action];
  const other = holderOf(keys, action, code);
  keys[action] = code;
  if (!other) return '';
  const o = other.id;
  keys[o] = '';
  if (old && !isForbidden(old, o) && !holderOf(keys, o, old)) { keys[o] = old; return `${other.label} bekommt jetzt ${codeLabel(old)} (getauscht).`; }
  return `${other.label} ist jetzt unbelegt.`;
}

// ---- labels
const NAMES = {
  Space: 'Leertaste', ShiftLeft: 'Shift links', ShiftRight: 'Shift rechts', ControlLeft: 'Strg links', ControlRight: 'Strg rechts',
  AltLeft: 'Alt links', AltRight: 'Alt rechts', Tab: 'Tab', Escape: 'Esc', Enter: 'Enter', Backspace: 'Rücktaste', CapsLock: 'Feststelltaste',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backquote: '`', Minus: '-', Equal: '=',
  BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', IntlBackslash: '<',
  Insert: 'Einfg', Delete: 'Entf', Home: 'Pos1', End: 'Ende', PageUp: 'Bild ↑', PageDown: 'Bild ↓',
  Mouse0: 'Linksklick', Mouse1: 'Mausrad-Klick', Mouse2: 'Rechtsklick', Mouse3: 'Maustaste 4', Mouse4: 'Maustaste 5',
};
let layout = null; // KeyboardLayoutMap (Chromium): real letter on the player's keyboard, e.g. Z on a QWERTZ keyboard

/** Optional: learn the keyboard layout so labels match the printed keys. Calls `done` once it is known. */
export function loadLayoutLabels(done) {
  try { navigator.keyboard?.getLayoutMap?.().then((m) => { layout = m; done?.(); }).catch(() => {}); } catch (e) { /* no layout info */ }
}

export function codeLabel(code) {
  if (!code) return '—';
  const real = layout && /^(Key|Digit|Backquote|Minus|Equal|Bracket|Semicolon|Quote|Comma|Period|Slash|Backslash|IntlBackslash)/.test(code) ? layout.get(code) : null;
  if (real) return real.length === 1 ? real.toUpperCase() : real;
  if (NAMES[code]) return NAMES[code];
  let m = /^Key([A-Z])$/.exec(code); if (m) return m[1];
  m = /^Digit(\d)$/.exec(code); if (m) return m[1];
  m = /^Numpad(.+)$/.exec(code); if (m) return 'Num ' + m[1].replace('Multiply', '*').replace('Divide', '/').replace('Subtract', '-').replace('Add', '+').replace('Decimal', ',');
  return code;
}

/** Code for a mouse button event. */
export const mouseCode = (e) => 'Mouse' + e.button;
