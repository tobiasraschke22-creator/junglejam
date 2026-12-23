// Taktikkarte des Feldmörsers (weapons/mortar.js): Vollbild-Draufsicht (Gelände wie die Kommandokarte, ui/map-terrain.js) mit Stützpunkten, eigenen Leuten,
// bekannten / markierten Gegnern, Mörser-Position und Reichweitenring (40-300 m). Klick setzt das Ziel (Fadenkreuz, Entfernung, Flugzeit), das Ziel
// bleibt bis zum nächsten Klick. Das Spiel steht solange (ctx.paused, wie die Kommandokarte). Schließen: rechte Maustaste, Esc, P, FERTIG, X.
import { MAP, TEAMS } from '../config.js';
import { renderTerrain } from './map-terrain.js';

const CSS = `#mortar-map{display:none;position:fixed;inset:0;z-index:46;flex-direction:column;gap:6px;box-sizing:border-box;padding:calc(env(safe-area-inset-top,0px) + 8px) 12px calc(env(safe-area-inset-bottom,0px) + 8px);background:#0b140e;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;user-select:none;-webkit-user-select:none}
#mortar-map.on{display:flex}
#mortar-map .mm-top{display:flex;align-items:center;gap:10px;font-size:13px;letter-spacing:1.5px}
#mortar-map .mm-top b{font-weight:800}
#mortar-map .mm-info{flex:1;font-size:11px;letter-spacing:1px;color:#ffd45e}
#mortar-map .mm-x{width:44px;height:36px;border-radius:8px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);color:#fff;font-size:16px}
#mortar-map .mm-wrap{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}
#mortar-map .mm-cv{display:block;border-radius:6px;border:1px solid rgba(255,255,255,.25);touch-action:none;cursor:crosshair}
#mortar-map .mm-msg{min-height:16px;text-align:center;font-size:12px;letter-spacing:.5px;color:#7bd389}
#mortar-map .mm-msg.bad{color:#ff8a7a}
#mortar-map .mm-bar{display:flex;gap:8px;justify-content:center}
#mortar-map button.mm-b{min-height:40px;padding:0 16px;border-radius:9px;border:2px solid rgba(255,196,80,.75);background:rgba(8,14,10,.7);color:#fff;font:800 12px system-ui,sans-serif;letter-spacing:.5px}
#mortar-map button.mm-b.go{background:rgba(244,201,93,.85);color:#000}`;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtT = (t) => t.toFixed(1).replace('.', ',') + ' S';

export function createMortarMap(ctx) {
  const old = document.getElementById('mortar-map'); if (old) old.remove();
  if (!document.getElementById('mortar-map-style')) { const st = document.createElement('style'); st.id = 'mortar-map-style'; st.textContent = CSS; document.head.appendChild(st); }
  const el = document.createElement('div');
  el.id = 'mortar-map';
  el.innerHTML = `<div class="mm-top"><b>MÖRSER · TAKTIKKARTE</b><span class="mm-info"></span><button type="button" class="mm-x" aria-label="Schließen">&#10005;</button></div>
<div class="mm-wrap"><canvas class="mm-cv"></canvas></div><div class="mm-msg"></div>
<div class="mm-bar"><button type="button" class="mm-b clr">ZIEL LÖSCHEN</button><button type="button" class="mm-b go">FERTIG</button></div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s), cv = $('.mm-cv'), g = cv.getContext('2d'), wrap = $('.mm-wrap'), msgEl = $('.mm-msg'), infoEl = $('.mm-info');
  let shown = false, terrain = null, hover = null, queued = false;
  const S = () => MAP.size, M = () => ctx.weapons.mortar;
  const say = (t, bad) => { msgEl.textContent = t; msgEl.classList.toggle('bad', !!bad); };

  function layout() {
    const side = Math.max(120, Math.floor(Math.min(wrap.clientWidth, wrap.clientHeight)));
    const px = Math.min(1400, Math.round(side * Math.min(2, window.devicePixelRatio || 1)));
    cv.style.width = cv.style.height = side + 'px';
    if (cv.width !== px) cv.width = cv.height = px;
  }
  const toWorld = (e) => {
    const r = cv.getBoundingClientRect(), half = S() / 2;
    return { x: ((e.clientX - r.left) / r.width) * S() - half, z: ((e.clientY - r.top) / r.height) * S() - half };
  };

  function draw() {
    queued = false;
    if (!shown) return;
    if (!terrain) terrain = renderTerrain(ctx);
    const W = cv.width, half = S() / 2, k = W / S(), X = (v) => (v + half) * k, u = Math.max(1, W / 520), me = ctx.player ? ctx.player.team : 'A';
    const m = M(), p = m.position;
    g.clearRect(0, 0, W, W);
    g.imageSmoothingEnabled = true; g.drawImage(terrain, 0, 0, W, W);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.strokeRect(X(-half + MAP.border), X(-half + MAP.border), (S() - 2 * MAP.border) * k, (S() - 2 * MAP.border) * k);
    // Reichweitenring: Fläche zwischen Mindest- und Höchstreichweite
    g.beginPath(); g.arc(X(p.x), X(p.z), m.range.max * k, 0, 6.283); g.arc(X(p.x), X(p.z), m.range.min * k, 0, 6.283, true);
    g.fillStyle = 'rgba(255,196,80,.16)'; g.fill('evenodd');
    g.strokeStyle = 'rgba(255,196,80,.9)'; g.lineWidth = 1.6 * u; g.beginPath(); g.arc(X(p.x), X(p.z), m.range.max * k, 0, 6.283); g.stroke();
    g.setLineDash([5 * u, 4 * u]); g.beginPath(); g.arc(X(p.x), X(p.z), m.range.min * k, 0, 6.283); g.stroke(); g.setLineDash([]);
    const dot = (x, z, r, col) => { g.beginPath(); g.arc(X(x), X(z), r * u, 0, 6.283); g.fillStyle = col; g.fill(); g.lineWidth = u; g.strokeStyle = 'rgba(0,0,0,.8)'; g.stroke(); };
    const label = (t, x, y, col) => { g.font = `700 ${11 * u}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineWidth = 3 * u; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(t, x, y); g.fillStyle = col || '#fff'; g.fillText(t, x, y); };
    const posts = (ctx.match.frontline && ctx.match.frontline.posts) || (ctx.match.conquest && ctx.match.conquest.flags) || [];
    for (const f of posts) {                                                   // Stützpunkte / Flaggen
      const R = 10 * u, cx = X(f.x), cy = X(f.z);
      g.beginPath(); g.moveTo(cx, cy - R); g.lineTo(cx + R, cy); g.lineTo(cx, cy + R); g.lineTo(cx - R, cy); g.closePath();
      g.fillStyle = f.owner ? TEAMS[f.owner].css : '#aab2aa'; g.fill(); g.lineWidth = 1.6 * u; g.strokeStyle = '#000'; g.stroke();
      g.fillStyle = '#000'; g.font = `800 ${11 * u}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(f.id || f.name || '').slice(0, 2), cx, cy + 0.5 * u);
    }
    for (const a of ctx.match.actors) {                                        // eigene Leute + bekannte Gegner
      if (!a.alive || a === ctx.player) continue;
      if (a.team === me) dot(a.position.x, a.position.z, 3.2, TEAMS[me].css);
      else if (a.spottedUntil > ctx.time && a.spottedBy === me) dot(a.position.x, a.position.z, 3.6, TEAMS[a.team].css);
    }
    const pl = ctx.player;
    if (pl && pl.alive) {                                                      // Spieler: Pfeil in Blickrichtung
      g.save(); g.translate(X(pl.position.x), X(pl.position.z)); g.rotate(-pl.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#000'; g.lineWidth = 1.5 * u;
      g.beginPath(); g.moveTo(0, -9 * u); g.lineTo(6.5 * u, 7 * u); g.lineTo(0, 3 * u); g.lineTo(-6.5 * u, 7 * u); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
    g.fillStyle = '#ffc450'; g.fillRect(X(p.x) - 5 * u, X(p.z) - 5 * u, 10 * u, 10 * u); g.strokeStyle = '#000'; g.lineWidth = 1.4 * u; g.strokeRect(X(p.x) - 5 * u, X(p.z) - 5 * u, 10 * u, 10 * u);
    label('MÖRSER', X(p.x), X(p.z) + 7 * u, '#ffc450');
    const reticle = (x, z, col, r) => {
      const cx = X(x), cy = X(z), R = r * u;
      g.strokeStyle = col; g.lineWidth = 2 * u; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.stroke();
      g.beginPath(); g.moveTo(cx - R * 1.7, cy); g.lineTo(cx - R * 0.5, cy); g.moveTo(cx + R * 0.5, cy); g.lineTo(cx + R * 1.7, cy); g.moveTo(cx, cy - R * 1.7); g.lineTo(cx, cy - R * 0.5); g.moveTo(cx, cy + R * 0.5); g.lineTo(cx, cy + R * 1.7); g.stroke();
    };
    const t = m.target;
    if (t) {                                                                   // gesetztes Ziel: Linie, Streukreis, Fadenkreuz, Entfernung
      g.setLineDash([6 * u, 5 * u]); g.strokeStyle = 'rgba(255,90,74,.9)'; g.lineWidth = 1.6 * u; g.beginPath(); g.moveTo(X(p.x), X(p.z)); g.lineTo(X(t.x), X(t.z)); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.arc(X(t.x), X(t.z), 3 * k, 0, 6.283); g.fillStyle = 'rgba(255,90,74,.25)'; g.fill();
      reticle(t.x, t.z, '#ff5a4a', 7);
      const c = m.check(t.x, t.z);
      label(`${Math.round(c.dist)} M${c.ok ? ' · ' + fmtT(c.time) : ''}`, X(t.x), X(t.z) + 13 * u, '#ffd9d3');
    }
    if (hover) {                                                               // Vorschau unter dem Mauszeiger
      const c = m.check(hover.x, hover.z);
      reticle(hover.x, hover.z, c.ok ? '#7bd389' : '#ff8a7a', 5);
      label(c.ok ? `${Math.round(c.dist)} M · ${fmtT(c.time)}` : c.reason, X(hover.x), X(hover.z) + 11 * u, c.ok ? '#d6ffe0' : '#ffb3a8');
    }
    const a = ctx.weapons.hudInfo();
    infoEl.textContent = t ? `ZIEL GESETZT · GRANATEN ${a.ammo + (Number.isFinite(a.reserve) ? a.reserve : 99)}` : `KEIN ZIEL · REICHWEITE ${m.range.min}–${m.range.max} M`;
  }
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  function open() {
    if (shown || ctx.paused || !ctx.player || !M().ready) return;
    shown = true; ctx.paused = true;                                           // zuerst pausieren, dann Maus lösen (sonst öffnet main.js das Pausemenü)
    ctx.input.state.fire = false; ctx.input.setActive(false);
    el.classList.add('on'); layout(); hover = null;
    say(M().target ? 'Neuer Klick setzt ein neues Ziel. Rechte Maustaste oder FERTIG schließt.' : 'Klick auf die Karte setzt das Ziel.');
    draw();
  }
  function close() {
    if (!shown) return;
    shown = false; el.classList.remove('on'); ctx.paused = false; ctx.input.setActive(true);
  }

  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.button === 2) return close();
    const w = toWorld(e), c = M().setTarget(clamp(w.x, -S(), S()), clamp(w.z, -S(), S()));
    if (c.ok) say(`ZIEL GESETZT: ${Math.round(c.dist)} M · FLUGZEIT ${fmtT(c.time)}`);
    else say(c.reason, true);
    draw();
  });
  cv.addEventListener('pointermove', (e) => { hover = toWorld(e); redraw(); });
  cv.addEventListener('pointerleave', () => { hover = null; redraw(); });
  $('.mm-x').addEventListener('click', close);
  $('.go').addEventListener('click', close);
  $('.clr').addEventListener('click', () => { M().clearTarget(); say('Ziel gelöscht.'); draw(); });
  window.addEventListener('resize', () => { if (shown) { layout(); draw(); } });
  window.addEventListener('keydown', (e) => {
    if (!shown || e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP' || e.code === (ctx.settings.keys || {}).aim) { ctx.input.state.pause = false; close(); }
  });
  ctx.events.on('matchEnd', () => { if (shown) { shown = false; el.classList.remove('on'); ctx.paused = false; } });
  return { open, close, get shown() { return shown; }, el };
}
