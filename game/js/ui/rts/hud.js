// RTS-Draufsicht: Bedienoberfläche (DOM, dunkles Militär-Design, Styles in css/rts.css). Kopfleiste (Stand, Zeit, Rolle),
// links Trupps, rechts Stützpunkte + Unterstützung, unten Befehlsleiste (Draufsicht, Übernehmen, Gruppen, Befehle), Meldungszeile.
// Die Anzeige wird 4× je Sekunde aufgefrischt; Klicks gehen über die Rückruf-Tabelle `A` an index.js.
import { TEAMS } from '../../config.js';
import { SUPPORT_LABEL } from '../../gameplay/frontline-support.js';
import { SQ_COL } from './draw.js';
import { TOOLS } from './orders.js';
import { codeLabel } from '../../input/bindings.js';

const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`;
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export function createRtsHud(ctx, st, A, orders, sel) {
  const fl = ctx.match.frontline;
  const root = document.createElement('div');
  root.id = 'rts'; root.hidden = true;
  const key = (a) => codeLabel((ctx.settings.keys || {})[a] || '');
  root.innerHTML = `
<div class="rts-top">
  <div class="rts-cell"><span>KARTE</span><b class="t-map"></b></div>
  <div class="rts-cell"><span>MODUS</span><b>Frontlinie</b></div>
  <div class="rts-score"><b class="s-a"></b><div class="sbar"><i class="sb-a"></i><i class="sb-b"></i></div><b class="s-b"></b></div>
  <div class="rts-cell"><span>STÜTZPUNKTE</span><b class="t-posts"></b></div>
  <div class="rts-cell"><span>SPIELZEIT</span><b class="t-time"></b></div>
  <div class="rts-cell role"><span>ROLLE</span><b class="t-role"></b></div>
</div>
<aside class="rts-panel rts-left"><h3>TRUPPS <small class="t-sqinfo"></small></h3><div class="rts-squads"></div></aside>
<aside class="rts-panel rts-right"><h3>STÜTZPUNKTE <small class="t-pcount"></small></h3><div class="rts-posts"></div><h3>UNTERSTÜTZUNG</h3><div class="rts-sup"></div></aside>
<div class="rts-info"></div>
<div class="rts-msg"></div>
<div class="rts-bar">
  <button type="button" class="rb-view"><kbd></kbd>Ego-Sicht</button>
  <button type="button" class="rb-take"><kbd></kbd>Übernehmen<small>in Bot springen</small></button>
  <span class="rb-sep"></span>
  <span class="rb-groups"></span>
  <span class="rb-sep"></span>
  <span class="rb-tools"></span>
  <button type="button" class="rb-cancel">Befehl aufheben</button>
  <button type="button" class="rb-desel">Abwählen</button>
  <button type="button" class="rb-box">Rahmen</button>
  <span class="rb-hint"></span>
</div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const T = (s, v) => { const e = $(s); if (e.__v !== v) { e.__v = v; e.textContent = v; } return e; };
  const msg = $('.rts-msg');
  let msgT = 0;

  $('.t-map').textContent = String(ctx.settings.map).startsWith('havelheide') ? 'HAVELHEIDE' : String(ctx.settings.map || '').toUpperCase();
  const viewBtn = $('.rb-view'), takeBtn = $('.rb-take');
  viewBtn.addEventListener('click', () => A.close());
  takeBtn.addEventListener('click', () => A.takeSelected());
  $('.rb-cancel').addEventListener('click', () => orders.cancel());
  $('.rb-desel').addEventListener('click', () => A.deselect());
  const boxBtn = $('.rb-box');
  boxBtn.addEventListener('click', () => { st.boxMode = !st.boxMode; boxBtn.classList.toggle('sel', st.boxMode); });

  const tools = $('.rb-tools');                                    // Befehle
  for (const t of TOOLS) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.tool = t.id; b.className = 'rb-tool'; b.innerHTML = `<kbd>${t.key}</kbd>${t.label}`;
    b.addEventListener('click', () => A.tool(st.tool === t.id ? '' : t.id));
    tools.appendChild(b);
  }
  const groups = $('.rb-groups');                                  // Gruppen 1–4 (Tippen = wählen, lang drücken / Rechtsklick = speichern)
  for (let n = 1; n <= 4; n++) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.n = n; b.className = 'rb-group'; b.innerHTML = `<kbd>${n}</kbd>Gruppe ${n}<small></small>`;
    let t0 = 0, held = null, long = false;
    b.addEventListener('pointerdown', (e) => { long = false; clearTimeout(held); held = setTimeout(() => { long = true; A.group(n, true); }, 550); if (e.pointerType === 'mouse' && e.button === 2) { clearTimeout(held); long = true; A.group(n, true); } t0 = e.timeStamp; });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => clearTimeout(held));
    b.addEventListener('click', (e) => { if (long) return; A.group(n, false, e.shiftKey); void t0; });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    groups.appendChild(b);
  }
  const sup = $('.rts-sup');                                       // Unterstützung
  if (fl) for (const kind of fl.support.kinds) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.sup = kind; b.className = 'rp-sup'; b.innerHTML = `${SUPPORT_LABEL[kind]}<i></i>`;
    b.addEventListener('click', () => A.tool(st.tool === 's:' + kind ? '' : 's:' + kind));
    sup.appendChild(b);
  }
  $('.rts-squads').addEventListener('click', (e) => { const r = e.target.closest('[data-sq]'); if (r) A.squad(+r.dataset.sq, e.shiftKey); });
  $('.rts-posts').addEventListener('click', (e) => { const r = e.target.closest('[data-p]'); if (r) A.jumpPost(+r.dataset.p); });

  let sqCount = -1, postCount = -1;
  function buildSquads(list) {
    sqCount = list.length;
    $('.rts-squads').innerHTML = list.map((s, i) => `<div class="rq" data-sq="${i}" style="--c:${SQ_COL[i % SQ_COL.length]}"><i class="rq-n">${i + 1}</i><div><b class="rq-name"></b><div class="rq-bar"><u></u></div><span class="rq-ord"></span></div><em class="rq-cnt"></em></div>`).join('');
  }
  function buildPosts() {
    postCount = fl.posts.length;
    $('.rts-posts').innerHTML = fl.posts.map((p, i) => `<div class="rp" data-p="${i}"><i class="rp-id">${esc(p.id)}</i><b>${esc(p.name || p.id)}</b><span class="rp-st"></span><div class="rp-bar"><u></u></div></div>`).join('');
  }

  const api = {
    root,
    say(text, bad) { msg.textContent = text; msg.classList.toggle('bad', !!bad); msg.classList.add('on'); msgT = 3.2; },
    show(on) { root.hidden = !on; if (on) { postCount = -1; sqCount = -1; } },
    /** Anzeige auffrischen (A: Rolle, Auswahl); dt in s. */
    update(dt, ro) {
      if (msgT > 0) { msgT -= dt; if (msgT <= 0) msg.classList.remove('on'); }
      const p = ctx.player, m = ctx.match, t = p ? p.team : 'A', o = t === 'A' ? 'B' : 'A';
      T('.s-a', String(m.score[t] | 0)); T('.s-b', String(m.score[o] | 0));
      $('.s-a').style.color = TEAMS[t].css; $('.s-b').style.color = TEAMS[o].css;
      const lim = m.scoreLimit || 1;
      $('.sb-a').style.width = Math.min(100, (m.score[t] / lim) * 100) + '%'; $('.sb-a').style.background = TEAMS[t].css;
      $('.sb-b').style.width = Math.min(100, (m.score[o] / lim) * 100) + '%'; $('.sb-b').style.background = TEAMS[o].css;
      if (fl) T('.t-posts', `${fl.ownedCount(t)} : ${fl.ownedCount(o)}${fl.posts.some((x) => x.contested) ? ' · umkämpft' : ''}`);
      T('.t-time', mmss(m.timeLeft));
      T('.t-role', ro.cmdr ? 'Feldherr · Draufsicht' : p && !p.alive ? 'Gefallen · Bot wählen' : 'Nur Ansicht');
      $('.t-role').classList.toggle('view', !ro.cmdr);
      // Trupps
      const sq = fl ? fl.squads.list[t] : [];
      if (sq.length !== sqCount) buildSquads(sq);
      const rows = $('.rts-squads').children;
      T('.t-sqinfo', `${sq.length} Trupps`);
      sq.forEach((s, i) => {
        const r = rows[i]; if (!r) return;
        const bots = s.members.filter((b) => !b.isPlayer), alive = bots.filter((b) => b.alive).length, selN = bots.filter((b) => sel.has(b)).length;
        const lead = s.leader;
        const ord = ctx.ai.S.orders.squadOrder(s.key);
        r.querySelector('.rq-name').textContent = lead ? lead.name : '—';
        r.querySelector('.rq-bar u').style.width = (bots.length ? (alive / bots.length) * 100 : 0) + '%';
        r.querySelector('.rq-cnt').textContent = `${alive}/${bots.length}`;
        r.querySelector('.rq-ord').textContent = ord ? ro.orderLabel(ord) : (selN ? `${selN} gewählt` : '');
        r.classList.toggle('sel', selN > 0 && selN === alive);
        r.classList.toggle('part', selN > 0 && selN < alive);
      });
      // Stützpunkte
      if (fl) {
        if (fl.posts.length !== postCount) buildPosts();
        const pr = $('.rts-posts').children;
        fl.posts.forEach((f, i) => {
          const r = pr[i]; if (!r) return;
          const col = f.owner ? TEAMS[f.owner].css : '#aab2aa';
          r.style.setProperty('--c', col);
          r.querySelector('.rp-st').textContent = f.contested ? 'umkämpft' : f.owner ? TEAMS[f.owner].name : 'neutral';
          r.querySelector('.rp-bar u').style.width = Math.round(Math.abs(f.progress) * 100) + '%';
          r.querySelector('.rp-bar u').style.background = f.progress > 0 ? TEAMS.A.css : TEAMS.B.css;
        });
        T('.t-pcount', `${fl.posts.length} in der Karte`);
        for (const b of sup.children) {
          const left = fl.support.left(t), on = st.tool === 's:' + b.dataset.sup;
          b.classList.toggle('wait', left > 0); b.classList.toggle('sel', on);
          const i = b.querySelector('i'); const v = left > 0 ? mmss(left) : 'BEREIT'; if (i.__v !== v) { i.__v = v; i.textContent = v; }
        }
      }
      // Leiste
      viewBtn.querySelector('kbd').textContent = key(ctx.settings.realism === 'tactical' ? 'rtsViewReal' : 'rtsView');
      takeBtn.querySelector('kbd').textContent = key('takeOver');
      takeBtn.classList.toggle('off', !ro.canTake);
      for (const b of tools.children) b.classList.toggle('sel', st.tool === b.dataset.tool);
      for (const b of groups.children) { const n = +b.dataset.n, c = sel.groupSize(n); b.querySelector('small').textContent = c ? `${c} Bots` : ''; }
      T('.rb-hint', ro.touch ? 'Ziehen: Karte · 2 Finger: Zoom · Tippen: Bot wählen / Befehl' : 'WASD Karte · Q/E drehen · Rad Zoom · Rahmen ziehen · Rechtsklick Befehl · Strg/Alt+Zahl speichert Gruppe');
      // Auswahl-Info
      const n = sel.size, one = n === 1 ? sel.list[0] : null;
      $('.rts-info').innerHTML = !n ? '' : one
        ? `<b>${esc(one.name)}</b> · Trupp ${((one.squad | 0) + 1)}${one.isLeader ? ' · Führer' : ''}<br>Leben ${Math.round(one.health)} / ${one.maxHealth} · ${esc(String(one.weapon || '').toUpperCase())} ${one.mags ? one.mags[one.weapon] : ''}${one.rtsOrder ? '<br>Befehl: ' + esc(ro.orderLabel(one.rtsOrder)) : ''}`
        : `<b>${n} Bots gewählt</b><br>${ro.cmdr ? 'Rechtsklick / Tippen auf die Karte = Befehl' : 'Nur der Kommandant befiehlt'}`;
    },
  };
  return api;
}
