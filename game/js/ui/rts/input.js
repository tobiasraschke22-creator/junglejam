// RTS-Draufsicht: Eingabe. Maus (Linksklick wählt, Rahmen ziehen, Rechtsklick befiehlt, Mitteltaste schwenkt, Rad zoomt),
// Tastatur (WASD/Pfeile schwenken, Q/E drehen, Zahlen = Gruppen, B/V/H/K Befehle, F springen), Touch (Ziehen schwenkt, zwei Finger
// zoomen/drehen, Tippen wählt Bot bzw. befiehlt, Doppeltippen springt, Knopf RAHMEN für Auswahlrahmen). Solange die Draufsicht offen ist,
// verschluckt der Tastatur-Teil seine Tasten (Fang-Phase), damit der Spielerkörper nichts davon mitbekommt.
const PAN = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyD: [1, 0], ArrowRight: [1, 0], KeyA: [-1, 0], ArrowLeft: [-1, 0] };
const SWALLOW = new Set(['Space', 'KeyQ', 'KeyE', 'KeyZ', 'Delete', 'PageUp', 'PageDown', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract', 'BracketLeft', 'BracketRight',
  'KeyB', 'KeyV', 'KeyH', 'KeyK', 'KeyM', 'KeyR', 'KeyG', 'KeyT', 'KeyL', 'KeyI', 'KeyJ', 'KeyC', 'KeyX']);
const TOOL_KEY = { KeyB: 'move', KeyV: 'attack', KeyH: 'hold', KeyK: 'rally' };
const typing = (t) => !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);

export function attachRtsInput(ctx, R) {
  const { cam, sel, orders, st, cv, A } = R;
  const held = new Set(), ptrs = new Map();
  let drag = null, pinch = null, last = { t: 0, bot: null };
  const now = () => performance.now() / 1000;

  const applyAt = (x, y, tool) => {                                // Werkzeug oder Rechtsklick/Tippen auf Bildschirmpunkt
    const pt = cam.ground(x, y);
    if (!pt) return A.say('KEIN ZIEL (HIMMEL)', true);
    if (tool && tool.startsWith('s:')) orders.support(tool.slice(2), pt);
    else if (tool) { if (orders.issue(tool, pt, orders.postNear(pt))) A.flash(pt); }
    else if (orders.issueSmart(pt)) A.flash(pt);
    if (tool) A.tool('');
  };
  const hover = (x, y) => { st.hover = cam.ground(x, y); st.hoverBot = sel.pick(x, y, 16); };
  const boxDone = (shift) => { const r = st.rect; st.rect = null; if (!r) return; const l = sel.inRect(r.x0, r.y0, r.x1, r.y1); if (shift) sel.add(l); else sel.set(l); A.say(l.length ? `${sel.size} BOTS GEWÄHLT` : 'KEINE BOTS IM RAHMEN', !l.length); };
  const clickBot = (bot, shift) => {                                // Treffer auf eigenen Bot: wählen, Doppelklick springt hinein
    const t = now();
    if (last.bot === bot && t - last.t < 0.4) { last.bot = null; return A.takeOver(bot); }
    last = { t, bot };
    if (shift) sel.toggle(bot); else sel.set([bot]);
  };
  const click = (x, y, e) => {                                      // Linksklick / Tippen ohne Ziehen
    if (st.tool) return applyAt(x, y, st.tool);
    const bot = sel.pick(x, y, e.pointerType === 'touch' ? 26 : 16);
    if (bot) return clickBot(bot, e.shiftKey);
    if (e.pointerType === 'touch') { if (sel.size) applyAt(x, y, null); } else if (!e.shiftKey) sel.clear();
  };

  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType === 'touch') {
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; drag = null; st.rect = null; return; }
      drag = { kind: 'touch', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false };
      return;
    }
    drag = { kind: e.button === 0 ? 'sel' : e.button === 1 ? 'pan' : 'right', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false };
  });

  cv.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (e.pointerType !== 'touch') { st.edge.x = e.clientX; st.edge.y = e.clientY; st.edge.on = true; hover(e.clientX, e.clientY); }
    if (!p) return;
    if (pinch && ptrs.size >= 2) {
      p.x = e.clientX; p.y = e.clientY;
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      if (pinch.d > 10 && d > 10) cam.zoom(pinch.d / d);
      let da = ang - pinch.a; da = Math.atan2(Math.sin(da), Math.cos(da)); cam.rotate(-da);
      cam.panScreen(mx - pinch.mx, my - pinch.my);
      pinch = { d, a: ang, mx, my };
      return;
    }
    p.x = e.clientX; p.y = e.clientY;
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > (drag.kind === 'touch' ? 10 : 7)) drag.moved = true;
    if (drag.kind === 'pan' || (drag.kind === 'touch' && drag.moved && !st.boxMode)) cam.panScreen(e.clientX - drag.x, e.clientY - drag.y);
    if ((drag.kind === 'sel' || (drag.kind === 'touch' && st.boxMode)) && drag.moved) st.rect = { x0: drag.x0, y0: drag.y0, x1: e.clientX, y1: e.clientY };
    drag.x = e.clientX; drag.y = e.clientY;
  });

  const up = (e) => {
    ptrs.delete(e.pointerId);
    if (pinch) { if (ptrs.size < 2) pinch = null; return; }
    const d = drag; drag = null;
    if (!d || e.type === 'pointercancel') { st.rect = null; return; }
    if (d.kind === 'sel' || d.kind === 'touch') {
      if (d.moved && st.rect) boxDone(e.shiftKey);
      else if (!d.moved) click(e.clientX, e.clientY, e);
      st.rect = null;
    } else if (d.kind === 'right' && !d.moved) {
      if (st.tool) A.tool(''); else if (sel.size) applyAt(e.clientX, e.clientY, null); else A.say('ERST BOTS AUSWÄHLEN', true);
    }
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { st.edge.on = false; st.hover = null; st.hoverBot = null; } });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); if (e.shiftKey) cam.tilt(e.deltaY * 0.0012); else cam.zoom(Math.exp(e.deltaY * 0.0014)); }, { passive: false });
  cv.addEventListener('dblclick', (e) => e.preventDefault());

  // ---- Tastatur (Fang-Phase: vor allen anderen Tastenlesern)
  window.addEventListener('keydown', (e) => {
    if (!R.active() || ctx.paused || typing(e.target) || document.querySelector('.keybtn.wait')) return;
    const c = e.code, keys = ctx.settings.keys || {};
    if (c === 'Escape') { if (st.tool || sel.size || st.boxMode) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { A.tool(''); sel.clear(); } } return; }   // sonst Pause
    let handled = true;
    if (PAN[c] || c === 'ShiftLeft' || c === 'ShiftRight' || SWALLOW.has(c)) held.add(c);
    if (c === (keys.takeOver || 'KeyF')) { if (!e.repeat) A.takeSelected(); }
    else if (/^(Digit|Numpad)[1-9]$/.test(c)) { if (!e.repeat) A.group(+c.slice(-1), e.ctrlKey || e.altKey, e.shiftKey); }
    else if (/^(Digit|Numpad)0$/.test(c)) { /* 0 gehört keiner Gruppe */ }
    else if (TOOL_KEY[c]) { if (!e.repeat) A.tool(st.tool === TOOL_KEY[c] ? '' : TOOL_KEY[c]); }
    else if (c === 'KeyZ' || c === 'Delete') { if (!e.repeat) orders.cancel(); }
    else if (c === 'Space') { if (!e.repeat) A.center(); }
    else if (PAN[c] || SWALLOW.has(c) || c === 'ShiftLeft' || c === 'ShiftRight') { /* gehalten: Kamera */ }
    else handled = false;
    if (handled) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  window.addEventListener('keyup', (e) => { held.delete(e.code); });
  window.addEventListener('blur', () => { held.clear(); drag = null; pinch = null; ptrs.clear(); st.rect = null; });
  document.addEventListener('mouseleave', () => { st.edge.on = false; });

  const has = (a) => held.has(a);
  return {
    reset() { held.clear(); ptrs.clear(); drag = null; pinch = null; st.rect = null; },
    /** Kamerasteuerung für diesen Bildabschnitt. */
    keys() {
      let x = 0, z = 0;
      for (const k of held) if (PAN[k]) { x += PAN[k][0]; z += PAN[k][1]; }
      const E = st.edge;                                           // Rollen am Bildschirmrand (nur Maus, nicht beim Ziehen)
      if (E.on && !drag && document.hasFocus()) {
        const W = window.innerWidth, H = window.innerHeight;
        if (E.x < 6) x -= 1; else if (E.x > W - 7) x += 1;
        if (E.y < 6) z += 1; else if (E.y > H - 7) z -= 1;
      }
      return { pan: [Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, z))], rot: (has('KeyQ') ? 1 : 0) - (has('KeyE') ? 1 : 0),
        zoom: (has('PageDown') || has('Minus') || has('NumpadSubtract') ? 1 : 0) - (has('PageUp') || has('Equal') || has('NumpadAdd') ? 1 : 0),
        tilt: (has('BracketRight') ? 1 : 0) - (has('BracketLeft') ? 1 : 0), fast: has('ShiftLeft') || has('ShiftRight') };
    },
  };
}
