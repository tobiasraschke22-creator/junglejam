// RTS-Draufsicht / Kommandantenmodus (Bauplan 19 E12, nur Modus Frontlinie, `ctx.rts`). Taste `rtsView` (Standard Tab, mit Realismus Y) oder Knopf
// DRAUFSICHT wechselt zwischen Ego-Sicht und freier Schrägkamera von oben; das Spiel läuft dabei weiter (anders als die Kommandokarte M).
// Auswählen (Klick, Rahmen, Trupp-/Gruppen-Tasten), Befehle an Einzelne und Gruppen (Bewegen, Angriff, Halten, Sammeln), in einen eigenen Bot
// springen (Taste `takeOver`, Standard F) und zurück in die Draufsicht. Befehle nur für den Kommandanten. Teile: camera, select, orders,
// takeover, hud, draw, input. Verdrahtung ohne Änderungen an player/ oder weapons/: player.update und render.render werden hier umhüllt.
import { createRtsCamera } from './camera.js';
import { createSelect } from './select.js';
import { createRtsOrders } from './orders.js';
import { createTakeover } from './takeover.js';
import { createRtsDraw } from './draw.js';
import { createRtsHud } from './hud.js';
import { attachRtsInput } from './input.js';
import { createInputState } from '../../input/state.js';
import { ORDER_LABEL } from '../../ai/orders.js';

const FOG_MUL = 0.16;                       // Nebel in der Draufsicht (sonst wäre ab ~100 m alles weiß)

export function createRts(ctx) {
  const fl = ctx.match.frontline;
  if (!fl) return null;
  const link = document.createElement('link');            // Styles (css/rts.css) auch ohne Eintrag in der Startseite
  link.rel = 'stylesheet'; link.href = new URL('../../../css/rts.css', import.meta.url).href;
  if (!document.querySelector('link[href$="css/rts.css"]')) document.head.appendChild(link);

  const realState = ctx.input.state, idle = createInputState();
  const cam = createRtsCamera(ctx);
  const st = { tool: '', rect: null, hover: null, hoverBot: null, flashes: [], boxMode: false, edge: { x: 0, y: 0, on: false } };
  const sel = createSelect(ctx, cam);
  const R = { active: false, cam, sel, st };
  const say = (t, bad) => hud.say(t, bad);
  const orders = createRtsOrders(ctx, sel, say);
  const take = createTakeover(ctx);
  const draw = createRtsDraw(ctx, cam, sel, st);
  document.body.appendChild(draw.cv);
  draw.cv.hidden = true;
  const toast = (t, c) => { const u = ctx.gameplay && ctx.gameplay.ui; if (u) u.toast(t, c); };
  const nowS = () => performance.now() / 1000;
  const keyOf = () => ((ctx.settings.keys || {})[ctx.settings.realism === 'tactical' ? 'rtsViewReal' : 'rtsView'] || (ctx.settings.realism === 'tactical' ? 'KeyY' : 'Tab'));
  const touch = () => !!(ctx.input.tablet && ctx.input.tablet());

  // ---- Aktionen für Oberfläche und Eingabe
  const A = {
    say, close: () => R.close(),
    tool(id) { st.tool = id; draw.cv.style.cursor = id ? 'cell' : 'crosshair'; if (id && id[0] !== 's' && !sel.size) say('ERST BOTS AUSWÄHLEN', true); },
    flash(pt) { st.flashes.push({ x: pt.x, y: pt.y, z: pt.z, t: nowS() }); },
    deselect() { sel.clear(); A.tool(''); },
    center() { const c = sel.centroid() || (ctx.player && { x: ctx.player.position.x, z: ctx.player.position.z }); if (c) cam.jump(c.x, c.z); },
    group(n, assign, add) {
      if (assign) { const k = sel.assignGroup(n); return say(`GRUPPE ${n} GESPEICHERT · ${k} BOTS`); }
      const k = sel.recallGroup(n, add);
      if (!k) return say(`GRUPPE ${n} IST LEER`, true);
      const c = sel.centroid(); if (c) cam.jump(c.x, c.z);
      say(`GRUPPE ${n} · ${sel.size} BOTS`);
    },
    squad(i, add) { const k = sel.selectSquad(i, add); const c = sel.centroid(); if (c && !add) cam.jump(c.x, c.z); say(k ? `TRUPP ${i + 1} · ${sel.size} BOTS` : `TRUPP ${i + 1}: KEINE BOTS`, !k); },
    jumpPost(i) { const p = fl.posts[i]; if (p) cam.jump(p.x, p.z); },
    takeOver(bot) {
      const why = take.why(bot);
      if (why) return say(why, true);
      const name = bot.name;
      if (!take.run(bot)) return say('SPRUNG FEHLGESCHLAGEN', true);
      sel.clear(); R.close();
      toast(`IN ${String(name).toUpperCase()} GESPRUNGEN`, '#59d98e');
    },
    takeSelected() {
      let b = null;
      if (sel.size === 1) b = sel.list[0];
      else if (st.hoverBot) b = st.hoverBot;
      else if (sel.size > 1) { let bd = 1e18; for (const s of sel.list) { const d = (s.position.x - cam.C.x) ** 2 + (s.position.z - cam.C.z) ** 2; if (d < bd) { bd = d; b = s; } } }
      if (!b) return say('ERST EINEN EIGENEN BOT WÄHLEN', true);
      A.takeOver(b);
    },
  };
  const hud = createRtsHud(ctx, st, A, orders, sel);
  const inp = attachRtsInput(ctx, { cam, sel, orders, st, cv: draw.cv, A, active: () => R.active });

  // ---- Öffnen / Schließen
  R.why = () => {
    const p = ctx.player;
    if (!p || !ctx.match.frontline) return 'NUR IN FRONTLINIE';
    if (ctx.net && ctx.net.active) return 'IM MEHRSPIELER NICHT VERFÜGBAR';
    if (ctx.match.over || ctx.paused || (ctx.flow && !ctx.flow.is('playing')) || (ctx.cmdMap && ctx.cmdMap.shown)) return 'JETZT NICHT MÖGLICH';
    return null;
  };
  R.open = () => {
    if (R.active) return true;
    const why = R.why();
    if (why) { toast(why, '#ff8a7a'); return false; }
    const p = ctx.player;
    R.active = true;
    document.body.classList.add('rts-on');
    cam.reset(p.position.x, p.position.z, p.yaw);
    draw.cv.hidden = false; hud.show(true); hud.update(0.25, ro()); inp.reset();
    realState.fire = false; realState.aim = false;
    ctx.input.setActive(false);                         // Maus lösen / Touch-Steuerung ausblenden (das Spiel läuft weiter)
    say(orders.isCmdr() ? 'DRAUFSICHT · DU BIST KOMMANDANT' : 'DRAUFSICHT · NUR ANSICHT');
    return true;
  };
  R.close = (silent) => {
    if (!R.active) return;
    R.active = false;
    document.body.classList.remove('rts-on');
    draw.cv.hidden = true; hud.show(false); inp.reset(); st.tool = ''; st.rect = null; st.hover = null; st.hoverBot = null;
    ctx.input.state = realState;
    cam.restore();
    const vm = ctx.weapons && ctx.weapons.debug && ctx.weapons.debug.vm; if (vm) vm.setHidden(false);
    if (!silent) ctx.input.setActive(true);             // zurück in die Ego-Sicht: Maus fangen / Touch-Steuerung zeigen
  };
  R.toggle = () => (R.active ? R.close() : R.open());
  Object.defineProperty(R, 'selected', { get: () => sel.list });
  R.orders = orders; R.takeover = take;

  window.addEventListener('keydown', (e) => {          // Umschalter (Fang-Phase, damit Tab nicht zusätzlich Waffen wechselt)
    if (e.repeat || e.code !== keyOf() || ctx.paused || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) || document.querySelector('.keybtn.wait')) return;
    if (!ctx.match.frontline || (ctx.flow && !ctx.flow.is('playing'))) return;
    e.preventDefault(); e.stopImmediatePropagation(); R.toggle();
  }, true);
  const tb = document.createElement('button');          // Touch-Knopf (nur mit Touch-Steuerung und Frontlinie-HUD sichtbar, css/rts.css)
  tb.id = 'touch-rts'; tb.type = 'button'; tb.textContent = 'DRAUFSICHT'; tb.setAttribute('aria-label', 'Draufsicht');
  tb.addEventListener('pointerdown', (e) => { e.preventDefault(); R.toggle(); });
  document.body.appendChild(tb);
  ctx.events.on('matchEnd', () => R.close(true));
  ctx.events.on('resume', () => { if (R.active) ctx.input.setActive(false); });   // aus der Pause zurück: Maus bleibt frei

  // ---- Umhüllen: player.update (Eingabe stilllegen, Kamera für die KI setzen) und render.render (Kamera, Nebel, Oberfläche)
  const pl = ctx.player, upd = pl.update.bind(pl);
  pl.update = (dt, c) => {
    if (!R.active) return upd(dt, c);
    const z = createInputState(); for (const k in z) idle[k] = z[k];
    c.input.state = idle;                               // der Körper des Kommandanten steht still, solange die Draufsicht offen ist
    upd(dt, c);
    cam.place();
  };
  const render = ctx.render, origRender = render.render, origShadow = render.followShadow;
  render.followShadow = (pos) => origShadow(R.active ? cam.C : pos);
  let acc = 0, last = performance.now();
  const ro = () => {
    const sole = sel.size === 1 ? sel.list[0] : st.hoverBot;
    return { cmdr: orders.isCmdr(), canTake: !!sole && !take.why(sole), touch: touch(), orderLabel: (o) => o.label || ORDER_LABEL[o.kind] };
  };
  render.render = () => {
    if (!R.active) return origRender();
    const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t;
    ctx.input.state = realState;
    sel.prune();
    cam.update(dt, ctx.paused ? null : inp.keys());
    cam.place();
    const vm = ctx.weapons && ctx.weapons.debug && ctx.weapons.debug.vm; if (vm) vm.setHidden(true);
    acc += dt; if (acc >= 0.25) { hud.update(acc, ro()); acc = 0; }
    draw.draw(t / 1000);
    const fog = ctx.scene.fog, d0 = fog && fog.density;
    if (fog && d0 !== undefined) fog.density = d0 * FOG_MUL;
    try { origRender(); } finally { if (fog && d0 !== undefined) fog.density = d0; }
  };
  last = performance.now();
  return R;
}
