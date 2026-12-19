// RTS-Draufsicht: Symbole auf einer 2D-Zeichenfläche über dem 3D-Bild (kein zusätzlicher Zeichenaufruf der 3D-Szene).
// Eigene Bots in Truppfarben, Auswahlringe, Befehlslinien, Stützpunkte, eigene Fahrzeuge, gesichtete Gegner, Auswahlrahmen.
import { TEAMS } from '../../config.js';
import { SUPPORT_LABEL } from '../../gameplay/frontline-support.js';
import { ORDER_LABEL } from '../../ai/orders.js';

export const SQ_COL = ['#ffd23f', '#3bceac', '#ee6c4d', '#a78bfa', '#f78fb3', '#7bd389', '#ff9f1c', '#5ec8f2', '#c4e86b', '#e0a458'];
const FONT = 'system-ui,"Segoe UI",Roboto,sans-serif';
const _p = { x: 0, y: 0, on: false }, _q = { x: 0, y: 0, on: false };

export function createRtsDraw(ctx, cam, sel, st) {
  const cv = document.createElement('canvas');
  cv.id = 'rts-cv';
  const g = cv.getContext('2d');
  let dpr = 1, W = 0, H = 0;
  const team = () => (ctx.player ? ctx.player.team : 'A');
  const fl = ctx.match.frontline;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5); W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  const dot = (x, y, r, fill, ring, lw = 1.2) => {
    g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = fill; g.fill();
    if (ring) { g.lineWidth = lw; g.strokeStyle = ring; g.stroke(); }
  };
  const label = (txt, x, y, size, col = '#fff') => {
    g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'top';
    g.lineWidth = 3; g.strokeStyle = 'rgba(4,10,16,.85)'; g.strokeText(txt, x, y); g.fillStyle = col; g.fillText(txt, x, y);
  };

  function posts(now) {
    for (const f of fl.posts) {
      cam.project(f.x, f.y !== undefined ? f.y : ctx.physics.heightAt(f.x, f.z), f.z, _p, 60);
      if (!_p.on) continue;
      const R = 13, col = f.owner ? TEAMS[f.owner].css : '#aab2aa';
      g.beginPath(); g.moveTo(_p.x, _p.y - R); g.lineTo(_p.x + R, _p.y); g.lineTo(_p.x, _p.y + R); g.lineTo(_p.x - R, _p.y); g.closePath();
      g.fillStyle = 'rgba(8,16,26,.85)'; g.fill(); g.lineWidth = f.contested ? 3.5 : 2.2; g.strokeStyle = f.contested ? (Math.sin(now * 8) > 0 ? '#fff' : col) : col; g.stroke();
      g.fillStyle = col; g.font = `800 13px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(f.id, _p.x, _p.y + 0.5);
      label(f.name || f.id, _p.x, _p.y + R + 3, 11);
    }
  }

  function vehicles() {
    const list = ctx.vehicles && ctx.vehicles.list;
    if (!list) return;
    const t = team();
    for (const v of list) {
      if (v.team !== t || v.dead || !v.pos) continue;
      cam.project(v.pos.x, v.pos.y, v.pos.z, _p, 20);
      if (!_p.on) continue;
      const big = v.kind === 'tank' ? 8 : v.kind === 'heli' ? 7 : 6;
      g.save(); g.translate(_p.x, _p.y); g.rotate(-(v.yaw || 0) + cam.C.yaw);
      g.fillStyle = TEAMS[t].css; g.strokeStyle = '#04101a'; g.lineWidth = 1.5;
      if (v.kind === 'heli') { g.fillRect(-1.5, -big, 3, big * 2); g.fillRect(-big, -1.5, big * 2, 3); } else { g.fillRect(-big * 0.6, -big, big * 1.2, big * 2); g.strokeRect(-big * 0.6, -big, big * 1.2, big * 2); }
      g.restore();
      if (v.driver && v.driver.isPlayer) label('DU', _p.x, _p.y + big + 2, 10);
    }
  }

  function orderLines(now) {
    const seen = new Set();
    let n = 0;
    g.lineWidth = 1.2; g.setLineDash([6, 5]);
    for (const b of sel.list) {
      const o = b.rtsOrder; if (!o || !o.target) continue;
      cam.project(b.position.x, b.position.y, b.position.z, _p, 400);
      cam.project(o.target.x, ctx.physics.heightAt(o.target.x, o.target.z), o.target.z, _q, 400);
      if (n++ < 60) { g.strokeStyle = 'rgba(255,210,63,.5)'; g.beginPath(); g.moveTo(_p.x, _p.y); g.lineTo(_q.x, _q.y); g.stroke(); }
      const key = (o.target.x | 0) + ',' + (o.target.z | 0) + o.kind;
      if (seen.has(key)) continue;
      seen.add(key);
      if (_q.on) { g.setLineDash([]); dot(_q.x, _q.y, 9, '#ffd23f', '#04101a', 1.6); g.fillStyle = '#04101a'; g.font = `800 10px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((o.label || ORDER_LABEL[o.kind])[0], _q.x, _q.y + 0.5); g.setLineDash([6, 5]); }
    }
    g.setLineDash([]);
    void now;
  }

  function flashes(now) {
    for (let i = st.flashes.length - 1; i >= 0; i--) {
      const f = st.flashes[i], k = (now - f.t) / 0.9;
      if (k >= 1) { st.flashes.splice(i, 1); continue; }
      cam.project(f.x, f.y, f.z, _p, 60);
      if (!_p.on) continue;
      g.beginPath(); g.arc(_p.x, _p.y, 8 + k * 26, 0, 6.2832); g.lineWidth = 2.5 * (1 - k); g.strokeStyle = `rgba(255,210,63,${1 - k})`; g.stroke();
    }
  }

  return {
    cv, resize,
    draw(now) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      if (!ctx.player) return;
      const t = team(), mpp = cam.metersPerPx(), r0 = Math.max(3.2, Math.min(7, 1.6 / mpp)), enemyCol = TEAMS[t === 'A' ? 'B' : 'A'].css;
      if (fl) posts(now);
      vehicles();
      for (const e of fl ? fl.support.active : []) {              // Unterstützung unterwegs
        if (e.team !== t) continue;
        cam.project(e.x, e.y, e.z, _p, 60);
        if (_p.on) { g.beginPath(); g.arc(_p.x, _p.y, 18, 0, 6.2832); g.setLineDash([4, 4]); g.lineWidth = 2; g.strokeStyle = '#ff9a4a'; g.stroke(); g.setLineDash([]); label(SUPPORT_LABEL[e.kind], _p.x, _p.y - 30, 10, '#ff9a4a'); }
      }
      for (const a of ctx.match.actors) {                        // gesichtete Gegner
        if (!a.alive || a.team === t || !(a.spottedUntil > ctx.time && a.spottedBy === t)) continue;
        cam.project(a.position.x, a.position.y + 1, a.position.z, _p, 10);
        if (_p.on) dot(_p.x, _p.y, r0, enemyCol, '#04101a');
      }
      const list = sel.own();
      for (const b of list) {                                     // eigene Bots
        cam.project(b.position.x, b.position.y + 1, b.position.z, _p, 10);
        if (!_p.on) continue;
        const col = SQ_COL[(b.squad | 0) % SQ_COL.length], s = sel.has(b), r = b.isLeader ? r0 + 1.6 : r0;
        if (s) dot(_p.x, _p.y, r + 3.2, 'rgba(255,255,255,.18)', '#fff', 1.6);
        dot(_p.x, _p.y, r, col, '#04101a', 1.2);
        if (b === st.hoverBot && !s) { g.beginPath(); g.arc(_p.x, _p.y, r + 3, 0, 6.2832); g.lineWidth = 1.2; g.strokeStyle = '#fff'; g.stroke(); }
        if (b.rtsOrder) { g.fillStyle = '#ffd23f'; g.fillRect(_p.x - 1.5, _p.y - r - 5, 3, 3); }
      }
      orderLines(now);
      const p = ctx.player;                                       // der Spieler: Pfeil in Blickrichtung
      if (p.alive) {
        cam.project(p.position.x, p.position.y + 1, p.position.z, _p, 30);
        if (_p.on) {
          g.save(); g.translate(_p.x, _p.y); g.rotate(-p.yaw + cam.C.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#04101a'; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(0, -11); g.lineTo(7.5, 8); g.lineTo(0, 4); g.lineTo(-7.5, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
          label('DU', _p.x, _p.y + 11, 10);
        }
      }
      flashes(now);
      if (st.hover && st.tool) {                                  // Zielring unter dem Zeiger bei aktivem Befehlswerkzeug
        cam.project(st.hover.x, st.hover.y, st.hover.z, _p, 0);
        if (_p.on) { g.beginPath(); g.arc(_p.x, _p.y, 12, 0, 6.2832); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,210,63,.9)'; g.stroke(); dot(_p.x, _p.y, 2.2, '#ffd23f'); }
      }
      if (st.rect) {                                              // Auswahlrahmen
        const r = st.rect, x = Math.min(r.x0, r.x1), y = Math.min(r.y0, r.y1), w = Math.abs(r.x1 - r.x0), h = Math.abs(r.y1 - r.y0);
        g.fillStyle = 'rgba(80,170,255,.14)'; g.fillRect(x, y, w, h); g.lineWidth = 1.5; g.strokeStyle = 'rgba(120,200,255,.95)'; g.strokeRect(x, y, w, h);
      }
    },
  };
}
