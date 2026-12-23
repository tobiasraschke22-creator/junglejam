// Menüs mit dem Gamepad: Steuerkreuz oder linker Stick springt zum nächsten Knopf in der Richtung, A drückt ihn, B geht zurück.
// Läuft nur, solange ein Gamepad angeschlossen ist und das Spiel ihn nicht selbst benutzt (Pause, Hauptmenü, Rundenende, Karte).
import { firstPad, pressed, stick, inGame, BTN } from '../input/gamepad.js';

const FOCUS = 'button:not([disabled]),input:not([type=hidden]):not([disabled]),select:not([disabled]),a[href]';
const BACK = ['#opt-back', '#btn-resume', '.cm-x'];               // B: erster sichtbarer Knopf, sonst Esc
let cur = null, prev = [], wait = 0, held = '', running = false;

/** Oben liegend und bedienbar? Verdeckte Knöpfe hinter einem Fenster zählen nicht. */
function free(e) {
  const r = e.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return null;
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null;
  const h = document.elementFromPoint(x, y);
  return h && (h === e || e.contains(h) || h.contains(e) && h.closest('label') === e.closest('label') && e.closest('label')) ? { e, x, y } : null;
}
const all = () => [...document.querySelectorAll(FOCUS)].map(free).filter(Boolean);

function mark(e) {
  if (cur && cur !== e) cur.classList.remove('pad-focus');
  cur = e;
  if (e) { e.classList.add('pad-focus'); e.focus?.({ preventScroll: true }); e.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); }
}

function move(dx, dy) {
  if (cur && dx && (cur.type === 'range' || cur.tagName === 'SELECT')) return adjust(dx);
  const list = all(), at = cur && cur.isConnected ? free(cur) : null;
  if (!at) { mark((list.find((o) => o.e.classList.contains('big')) || list[0] || {}).e || null); return; }
  let best = null, score = 1e9;
  for (const o of list) {
    if (o.e === cur) continue;
    const ax = o.x - at.x, ay = o.y - at.y, along = ax * dx + ay * dy, side = Math.abs(ax * dy) + Math.abs(ay * dx);
    if (along < 6) continue;
    const s = along + side * 2.2;
    if (s < score) { score = s; best = o; }
  }
  if (best) mark(best.e);
  else if (dy) for (let n = cur.parentElement; n; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY)) { n.scrollTop += dy * 160; break; }
}

function adjust(dx) {
  if (cur.type === 'range') { if (dx > 0) cur.stepUp(); else cur.stepDown(); } else cur.selectedIndex = Math.max(0, Math.min(cur.options.length - 1, cur.selectedIndex + dx));
  for (const t of ['input', 'change']) cur.dispatchEvent(new Event(t, { bubbles: true }));
}

function back() {
  for (const q of BACK) { const e = document.querySelector(q); if (e && free(e)) { e.click(); return; } }
  document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true, cancelable: true }));
}

/** Nach einem Klick baut das Menü oft neu auf: denselben Knopf (gleicher Text an gleicher Stelle) wieder markieren. */
function press() {
  if (!cur || !cur.isConnected || !free(cur)) { move(0, 1); return; }
  const at = free(cur), text = cur.textContent;
  if (cur.tagName === 'SELECT') { cur.selectedIndex = (cur.selectedIndex + 1) % cur.options.length; cur.dispatchEvent(new Event('change', { bubbles: true })); } else cur.click();
  setTimeout(() => {
    if (cur && cur.isConnected && free(cur)) return;
    const list = all().map((o) => ({ e: o.e, s: Math.hypot(o.x - at.x, o.y - at.y) + (o.e.textContent === text ? 0 : 400) })).sort((a, b) => a.s - b.s);
    mark(list[0] && list[0].s < 60 ? list[0].e : null);
    if (!cur) move(0, 1);
  }, 80);
}

function step() {
  const p = firstPad();
  if (!p) { running = false; mark(null); return; }
  requestAnimationFrame(step);
  const is = Array.from({ length: 16 }, (_, i) => pressed(p, i)), down = (i) => is[i] && !prev[i];
  if (inGame() || document.hidden) { if (cur) mark(null); prev = is; held = ''; return; }
  const [x, y, l] = stick(p, 0), now = performance.now();
  let d = is[BTN.UP] ? 'u' : is[BTN.DOWN] ? 'd' : is[BTN.LEFT] ? 'l' : is[BTN.RIGHT] ? 'r' : '';
  if (!d && l > 0.5) d = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'r' : 'l') : (y > 0 ? 'd' : 'u');
  if (d && (d !== held || now > wait)) { wait = now + (d === held ? 130 : 380); move(d === 'l' ? -1 : d === 'r' ? 1 : 0, d === 'u' ? -1 : d === 'd' ? 1 : 0); }
  held = d;
  if (down(BTN.A)) press();
  if (down(BTN.B)) back();
  if (down(BTN.START)) { const r = document.querySelector('#btn-resume'); if (r && free(r)) r.click(); }
  prev = is;
}

const go = () => { if (!running && firstPad()) { running = true; prev = Array(16).fill(true); requestAnimationFrame(step); } };
window.addEventListener('gamepadconnected', go);
go();
