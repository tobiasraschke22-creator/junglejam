// Kommandokarte (Frontlinie, Ausbaustufe 15 E5): Vollbild-Draufsicht der ganzen Karte. Taste M (Binding `commandMap`) oder der
// Touch-Knopf KARTE öffnet sie, das Spiel steht solange (ctx.paused, ohne Pausemenü). Nur der Kommandant des Teams (Spieler, solange
// er lebt und Trupp 1 führt: frontline-squads.js) setzt Punkte: Werkzeug wählen (Angriff / Deckung / Sammeln oder Artillerie / Rauch /
// Versorgung), Trupp wählen (ALLE oder Trupp n), auf die Karte tippen -> frontline-command.js `mapOrder` / `playerSupport(kind, pt)`.
// Gelände wird einmal aus der Höhenkarte schattiert (Wasser blau), Wege + Gebäude aus den Karten-Daten.
import { MAP, TEAMS } from '../config.js';
import { ALL_PATHS, BASES, PROPS } from '../world/layout.js';
import { ORDER_LABEL } from '../ai/orders.js';
import { SUPPORT_LABEL } from '../gameplay/frontline-support.js';

const SQ_COL = ['#ffd23f', '#3bceac', '#ee6c4d', '#a78bfa', '#f78fb3', '#7bd389', '#ff9f1c', '#5ec8f2'];
const HOUSES = { townhouse: 9, barn: 11, house: 7, hut: 6, bunker: 6, tower: 5, adobe: 7 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;

/** Schattiertes Geländebild (Höhe -> Farbe, Hang -> Licht von Nordwesten), Wege, Raster und Gebäude. Einmal pro Karte. */
function renderTerrain(ctx) {
  const S = MAP.size, half = S / 2, N = Math.min(512, Math.round(S * 2)), st = S / N, ph = ctx.physics;
  const hs = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) hs[j * (N + 1) + i] = ph.heightAt(-half + i * st, -half + j * st);
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data, W = N + 1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = hs[j * W + i];
    const dx = hs[j * W + Math.min(N, i + 1)] - hs[j * W + Math.max(0, i - 1)], dz = hs[Math.min(N, j + 1) * W + i] - hs[Math.max(0, j - 1) * W + i];
    const sh = clamp(1 + 1.4 * (dx + dz) / (2 * st), 0.55, 1.4), o = (j * N + i) * 4;
    let r, gg, b;
    if (h < MAP.waterLevel) { const k = clamp((MAP.waterLevel - h) / 2, 0, 1); r = 58 - 22 * k; gg = 118 - 36 * k; b = 160 - 30 * k; }
    else { const t = clamp(h / 45, 0, 1); r = 78 + 80 * t; gg = 112 + 24 * t; b = 66 + 54 * t; }
    d[o] = clamp(r * sh, 0, 255); d[o + 1] = clamp(gg * sh, 0, 255); d[o + 2] = clamp(b * sh, 0, 255); d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const k = N / S, X = (x) => (x + half) * k;
  g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 1;                       // Raster alle 100 m
  for (let m = Math.ceil(-half / 100) * 100; m < half; m += 100) {
    g.beginPath(); g.moveTo(X(m), 0); g.lineTo(X(m), N); g.moveTo(0, X(m)); g.lineTo(N, X(m)); g.stroke();
  }
  g.strokeStyle = 'rgba(226,205,150,.8)'; g.lineWidth = Math.max(1.2, 3 * k); g.lineCap = g.lineJoin = 'round';
  for (const path of ALL_PATHS) { g.beginPath(); path.forEach(([x, z], i) => (i ? g.lineTo(X(x), X(z)) : g.moveTo(X(x), X(z)))); g.stroke(); }
  g.fillStyle = '#2a2622';
  for (const p of PROPS) { const s = HOUSES[p.type]; if (s) g.fillRect(X(p.x) - s * k / 2, X(p.z) - s * k / 2, Math.max(2, s * k), Math.max(2, s * k)); }
  return c;
}

export function createCmdMap(ctx) {
  const old = document.getElementById('cmd-map'); if (old) old.remove();
  const fl = ctx.match.frontline, S = () => MAP.size;
  const el = document.createElement('div');
  el.id = 'cmd-map';
  el.innerHTML = `<div class="cm-top"><b>KOMMANDOKARTE</b><span class="cm-state"></span><button type="button" class="cm-x" aria-label="Schließen">&#10005;</button></div>
<div class="cm-wrap"><canvas class="cm-cv"></canvas></div>
<div class="cm-msg"></div>
<div class="cm-bar"><div class="cm-row cm-tools"></div><div class="cm-row cm-squads"></div></div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s), cv = $('.cm-cv'), g = cv.getContext('2d'), wrap = $('.cm-wrap');
  const toolsEl = $('.cm-tools'), squadsEl = $('.cm-squads'), msgEl = $('.cm-msg'), stateEl = $('.cm-state');
  let shown = false, terrain = null, tool = { k: 'o', kind: 'attack' }, squad = 'all', builtFor = -1;
  const team = () => (ctx.player ? ctx.player.team : 'A');
  const isCmdr = () => !!ctx.player && fl.squads.commanderOf(team()) === ctx.player;
  const say = (t, bad) => { msgEl.textContent = t; msgEl.classList.toggle('bad', !!bad); };
  const postName = (p) => (p ? p.name || p.id : 'Kartenpunkt');

  const mkBtn = (cls, html, data) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = html; Object.assign(b.dataset, data); return b; };
  for (const kind of ['attack', 'cover', 'rally']) toolsEl.appendChild(mkBtn('cm-t', ORDER_LABEL[kind], { k: 'o', kind }));
  toolsEl.appendChild(mkBtn('cm-t', 'AUFHEBEN', { k: 'c', kind: 'cancel' }));
  for (const kind of fl.support.kinds) toolsEl.appendChild(mkBtn('cm-t sup', `${SUPPORT_LABEL[kind]}<i></i>`, { k: 's', kind }));

  function buildSquads() {                       // Trupp-Knöpfe (Zahl der Trupps ändert sich mit den Akteuren)
    const list = fl.squads.list[team()];
    if (builtFor === list.length) return;
    builtFor = list.length; squadsEl.textContent = '';
    squadsEl.appendChild(mkBtn('cm-s', 'ALLE', { sq: 'all' }));
    list.forEach((s, i) => { const b = mkBtn('cm-s', `T${i + 1}`, { sq: s.key }); b.style.setProperty('--c', SQ_COL[i % SQ_COL.length]); squadsEl.appendChild(b); });
  }
  function refreshBar() {
    for (const b of toolsEl.children) {
      b.classList.toggle('sel', b.dataset.k === tool.k && b.dataset.kind === tool.kind);
      if (b.dataset.k === 'c') b.hidden = !isCmdr();
      if (b.dataset.k === 's') { const left = fl.support.left(team()); b.querySelector('i').textContent = left > 0 ? mmss(left) : 'BEREIT'; b.classList.toggle('wait', left > 0); }
    }
    for (const b of squadsEl.children) b.classList.toggle('sel', b.dataset.sq === squad);
    squadsEl.classList.toggle('off', tool.k === 's');
    stateEl.textContent = isCmdr() ? 'DU BIST KOMMANDANT' : 'NUR ANSICHT';
    stateEl.classList.toggle('view', !isCmdr());
  }

  function layout() {
    const side = Math.max(120, Math.floor(Math.min(wrap.clientWidth, wrap.clientHeight)));
    const px = Math.min(1400, Math.round(side * Math.min(2, window.devicePixelRatio || 1)));
    cv.style.width = cv.style.height = side + 'px';
    if (cv.width !== px) cv.width = cv.height = px;
  }

  function draw() {
    if (!terrain) terrain = renderTerrain(ctx);
    const W = cv.width, half = S() / 2, k = W / S(), X = (v) => (v + half) * k, p = ctx.player, me = team();
    g.clearRect(0, 0, W, W);
    g.imageSmoothingEnabled = true; g.drawImage(terrain, 0, 0, W, W);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.strokeRect(X(-half + MAP.border), X(-half + MAP.border), (S() - 2 * MAP.border) * k, (S() - 2 * MAP.border) * k);
    const u = Math.max(1, W / 520);                                        // Zeichengröße relativ zur Kartenbreite
    const O = ctx.ai && ctx.ai.S.orders, now = ctx.ai ? ctx.ai.S.time : 0;
    for (const t of ['A', 'B']) {                                          // Basen
      const b = BASES[t]; if (!b) continue;
      g.beginPath(); g.arc(X(b.x), X(b.z), (b.radius || 20) * k, 0, 6.283);
      g.fillStyle = t === 'A' ? 'rgba(74,163,255,.28)' : 'rgba(255,90,74,.28)'; g.fill(); g.strokeStyle = TEAMS[t].css; g.lineWidth = 2 * u; g.stroke();
    }
    const dot = (x, z, r, col, ring) => { g.beginPath(); g.arc(X(x), X(z), r * u, 0, 6.283); g.fillStyle = col; g.fill(); g.lineWidth = u; g.strokeStyle = ring || 'rgba(0,0,0,.75)'; g.stroke(); };
    const list = fl.squads.list[me];                                       // eigene Leute in Truppfarben
    list.forEach((s, i) => {
      const col = SQ_COL[i % SQ_COL.length], sel = squad === s.key;
      for (const a of s.members) if (a.alive && a !== p) dot(a.position.x, a.position.z, a.isLeader ? 4.6 : 3.2, col, sel ? '#fff' : null);
      const o = O && O.squadOrder(s.key);
      if (o && o.target && s.leader) {                                     // Befehl: Linie + Marke
        g.setLineDash([6 * u, 5 * u]); g.strokeStyle = col; g.lineWidth = 1.8 * u; g.beginPath(); g.moveTo(X(s.leader.position.x), X(s.leader.position.z)); g.lineTo(X(o.target.x), X(o.target.z)); g.stroke(); g.setLineDash([]);
        mark(o.target.x, o.target.z, ORDER_LABEL[o.kind][0], col);
      }
    });
    const tm = O && O.current[me];                                         // Team-Befehl (gilt für alle ohne Trupp-Befehl)
    if (tm && tm.target && tm.until > now) mark(tm.target.x, tm.target.z, ORDER_LABEL[tm.kind][0], '#fff');
    function mark(x, z, ch, col) {
      dot(x, z, 8, col, '#000'); g.fillStyle = '#000'; g.font = `800 ${11 * u}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, X(x), X(z) + 0.5 * u);
    }
    for (const a of ctx.match.actors) if (a.alive && a.team !== me && a.spottedUntil > ctx.time && a.spottedBy === me) dot(a.position.x, a.position.z, 3.2, '#ff3b2f');
    for (const e of fl.support.active) if (e.team === me) {                // Unterstützung unterwegs
      g.beginPath(); g.arc(X(e.x), X(e.z), 12 * k, 0, 6.283); g.setLineDash([4 * u, 4 * u]); g.strokeStyle = '#ff9a4a'; g.lineWidth = 2 * u; g.stroke(); g.setLineDash([]);
      g.fillStyle = '#ff9a4a'; g.font = `800 ${10 * u}px system-ui,sans-serif`; g.textAlign = 'center'; g.fillText(SUPPORT_LABEL[e.kind], X(e.x), X(e.z) - 15 * k - 4 * u);
    }
    for (const f of fl.posts) {                                            // Stützpunkte
      const R = 11 * u, col = f.owner ? TEAMS[f.owner].css : '#aab2aa', cx = X(f.x), cy = X(f.z);
      g.beginPath(); g.moveTo(cx, cy - R); g.lineTo(cx + R, cy); g.lineTo(cx, cy + R); g.lineTo(cx - R, cy); g.closePath();
      g.fillStyle = col; g.fill(); g.lineWidth = (f.contested ? 3 : 1.6) * u; g.strokeStyle = f.contested ? '#fff' : '#000'; g.stroke();
      g.fillStyle = '#000'; g.font = `800 ${12 * u}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.id, cx, cy + 0.5 * u);
      g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 3 * u; g.font = `700 ${11 * u}px system-ui,sans-serif`; g.textBaseline = 'top';
      g.strokeText(postName(f), cx, cy + R + 2 * u); g.fillText(postName(f), cx, cy + R + 2 * u);
    }
    const sab = fl.sabotage;
    if (sab && sab.active) { const R = 7 * u; g.fillStyle = sab.armed ? '#ff3b2a' : '#ffb030'; g.fillRect(X(sab.x) - R, X(sab.z) - R, 2 * R, 2 * R); g.strokeStyle = '#000'; g.strokeRect(X(sab.x) - R, X(sab.z) - R, 2 * R, 2 * R); }
    if (p && p.alive) {                                                    // Spieler: Pfeil in Blickrichtung
      g.save(); g.translate(X(p.position.x), X(p.position.z)); g.rotate(-p.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5 * u;
      g.beginPath(); g.moveTo(0, -9 * u); g.lineTo(6.5 * u, 7 * u); g.lineTo(0, 3 * u); g.lineTo(-6.5 * u, 7 * u); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
    refreshBar();
  }

  /** Tippen auf die Karte: Werkzeug an diesem Punkt anwenden (nur Kommandant). */
  function onPick(e) {
    const r = cv.getBoundingClientRect(), half = S() / 2, lim = half - MAP.border;
    const pt = { x: clamp(((e.clientX - r.left) / r.width) * S() - half, -lim, lim), z: clamp(((e.clientY - r.top) / r.height) * S() - half, -lim, lim) };
    if (!isCmdr()) return say('NUR DER KOMMANDANT SETZT PUNKTE', true);
    pt.y = ctx.physics.heightAt(pt.x, pt.z);
    if (tool.k === 'o') {
      const o = fl.command.mapOrder(tool.kind, pt, squad === 'all' ? null : squad);
      if (!o) return say('BEFEHL NICHT MÖGLICH', true);
      const who = squad === 'all' ? 'ALLE TRUPPS' : 'TRUPP ' + (Number(squad.slice(1)) + 1);
      say(`${who}: ${ORDER_LABEL[o.kind]} · ${postName(o.post)}`);
    } else {
      const left = fl.support.left(team());
      if (left > 0) say(`UNTERSTÜTZUNG IN ${mmss(left)}`, true);
      else if (fl.command.playerSupport(tool.kind, pt)) say(`${SUPPORT_LABEL[tool.kind]} ANGEFORDERT`);
      else say('UNTERSTÜTZUNG NICHT MÖGLICH', true);
    }
    draw();
  }

  function open() {
    if (shown || ctx.paused || ctx.match.over || !ctx.player) return;
    shown = true; ctx.paused = true;                                       // zuerst pausieren, dann Maus lösen (sonst öffnet main.js das Pausemenü)
    ctx.input.state.fire = false; ctx.input.setActive(false);
    el.classList.add('on'); buildSquads(); layout();
    say(isCmdr() ? 'Werkzeug und Trupp wählen, dann auf die Karte tippen.' : 'Nur der Kommandant des Teams setzt Punkte.');
    draw();
  }
  function close() {
    if (!shown) return;
    shown = false; el.classList.remove('on'); ctx.paused = false; ctx.input.setActive(true);
  }

  toolsEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k === 'c') {                                             // Befehle aufheben: sofort, kein Kartenpunkt nötig
      if (!isCmdr()) return say('NUR DER KOMMANDANT GIBT BEFEHLE', true);
      fl.command.mapCancel(squad === 'all' ? null : squad);
      return say(`${squad === 'all' ? 'ALLE TRUPPS' : 'TRUPP ' + (Number(squad.slice(1)) + 1)}: BEFEHL AUFGEHOBEN`);
    }
    tool = { k: b.dataset.k, kind: b.dataset.kind }; refreshBar(); });
  squadsEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { squad = b.dataset.sq; draw(); } });
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); onPick(e); });
  $('.cm-x').addEventListener('click', close);
  window.addEventListener('resize', () => { if (shown) { layout(); draw(); } });
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (shown && (e.code === 'Escape' || e.code === 'KeyP')) { ctx.input.state.pause = false; close(); return; }
    if (e.code === ((ctx.settings.keys || {}).commandMap || 'KeyM') && !document.querySelector('.keybtn.wait')) { if (shown) close(); else open(); }
  });
  const tb = document.getElementById('touch-cmdmap');                      // Touch-Knopf (index.html), nur mit Frontlinie-HUD sichtbar
  if (tb) tb.addEventListener('pointerdown', (e) => { e.preventDefault(); if (shown) close(); else open(); });
  ctx.events.on('matchEnd', () => { if (shown) { shown = false; el.classList.remove('on'); ctx.paused = false; } });
  return { open, close, get shown() { return shown; }, el };
}
