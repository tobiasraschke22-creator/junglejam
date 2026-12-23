// Class UI: selection screen (start + death bar), HUD chip, hold prompt, toast, world markers, minimap marks.
import * as THREE from 'three';
import { CLASSES, CLASS_ORDER } from './defs.js';
import { TEAMS } from '../config.js';
import { CSS } from './style.js';
import { createLoadoutPanel, LOADOUT_CSS } from './loadout-ui.js';

const _v = new THREE.Vector3();
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

export function createClassUI(K) {
  const ctx = K.ctx;
  const style = document.createElement('style');
  style.textContent = CSS + LOADOUT_CSS;
  document.head.appendChild(style);

  // ------------------------------------------------------------ start screen
  const start = el('div'); start.id = 'cls-start';
  start.appendChild(el('h2', null, 'KLASSE WÄHLEN'));
  const cards = el('div', 'cls-cards');
  const cardEls = {};
  for (const id of CLASS_ORDER) {
    const c = CLASSES[id];
    const b = el('button', 'cls-card', `${c.icon}<div class="cls-n">${c.name}</div><div class="cls-w">${c.weaponText}</div><div class="cls-d">${c.desc}</div>`);
    b.type = 'button'; b.dataset.cls = id;
    b.addEventListener('click', () => select(id));
    cards.appendChild(b); cardEls[id] = b;
  }
  start.appendChild(cards);
  const loadout = createLoadoutPanel(ctx);
  start.appendChild(loadout.root);
  const go = el('button', null, 'EINSATZ'); go.id = 'cls-go'; go.type = 'button';
  start.appendChild(go);

  // ------------------------------------------------------------ death bar
  const death = el('div'); death.id = 'cls-death';
  death.appendChild(el('div', 'cd-title', 'KLASSE WECHSELN'));
  const row = el('div', 'cd-row');
  const dEls = {};
  CLASS_ORDER.forEach((id, i) => {
    const c = CLASSES[id];
    const b = el('button', 'cd-btn', `${c.icon}<span>${c.name}</span><small>Taste ${i + 1}</small>`);
    b.type = 'button';
    b.addEventListener('click', () => select(id));
    row.appendChild(b); dEls[id] = b;
  });
  death.appendChild(row);
  const note = el('div', 'cd-note', 'Gilt ab dem nächsten Einsatz');
  death.appendChild(note);
  const now = el('button', 'cd-now', 'JETZT EINSTEIGEN (Enter)'); now.type = 'button';
  now.addEventListener('click', () => K.skipWait());
  death.appendChild(now);

  // ------------------------------------------------------------ HUD pieces
  const chip = el('div'); chip.id = 'cls-chip';
  const chipIcon = el('span'); const chipTxt = el('div');
  const chipN = el('div', 'cc-n'), chipA = el('div', 'cc-a');
  chipTxt.append(chipN, chipA); chip.append(chipIcon, chipTxt);
  const prompt = el('div'); prompt.id = 'cls-prompt';
  const promptT = el('span'); const bar = el('i'); const barFill = el('b'); bar.appendChild(barFill); prompt.append(promptT, bar);
  const toastEl = el('div'); toastEl.id = 'cls-toast';
  const marks = el('div'); marks.id = 'cls-marks';
  document.body.append(start, death, chip, prompt, toastEl, marks);

  function select(id) {
    K.setPending(id);
    loadout.show(id);
    for (const k of CLASS_ORDER) { cardEls[k].classList.toggle('sel', k === id); dEls[k].classList.toggle('sel', k === id); }
  }
  select(K.pending);

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const pl = ctx.player;
    if (!pl || pl.alive || ctx.match.over || start.classList.contains('on')) return;
    const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (i >= 0) select(CLASS_ORDER[i]);
    if (e.code === 'Enter') K.skipWait();
  });

  let startResolve = null;
  go.addEventListener('click', () => {
    start.classList.remove('on');
    if (startResolve) { const r = startResolve; startResolve = null; r(); }
  });

  // ------------------------------------------------------------ markers
  const pool = [];
  let used = 0;
  function mark(kind) {
    let m = pool[used];
    if (!m) { m = el('div', 'cm'); m.appendChild(el('small')); pool.push(m); marks.appendChild(m); m._k = ''; }
    used++;
    if (m._k !== kind) {
      m._k = kind;
      m.className = 'cm ' + kind; m.style.background = '';
      m.firstChild.textContent = '';
    }
    return m;
  }
  function place(m, x, y, z, rot, label) {
    _v.set(x, y, z).project(ctx.camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) { m.style.display = 'none'; return; }
    m.style.display = 'block';
    m.style.transform = `translate(${((_v.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)}px, ${((-_v.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)}px)${rot ? ' rotate(45deg)' : ''}`;
    if (label !== undefined && m.firstChild.textContent !== label) m.firstChild.textContent = label;
  }

  let chipKey = '', toastT = 0, acc = 0;
  const hudHidden = () => document.getElementById('hud')?.classList.contains('hidden');

  return {
    select,
    toast(text) {
      toastEl.textContent = text;
      toastEl.classList.remove('go'); void toastEl.offsetWidth; toastEl.classList.add('go');
      toastT = 2.4;
    },
    /** Resolves when the player confirmed a class (before the first spawn). */
    pickFirst() {
      select(K.pending);
      start.classList.add('on');
      return new Promise((r) => { startResolve = r; });
    },
    showStart() { select(K.pending); start.classList.add('on'); },
    hideStart() { start.classList.remove('on'); },
    update(dt) {
      const pl = ctx.player;
      if (!pl) return;
      const hidden = hudHidden() || start.classList.contains('on');
      const dead = !pl.alive && !ctx.match.over && !hidden;
      death.classList.toggle('on', dead);
      document.body.classList.toggle('cls-dead', dead);
      if (dead) now.classList.toggle('on', pl.respawnTimer > 1.5 && !ctx.match.survival);
      // chip
      const ab = K.abilityInfo();
      const cls = CLASSES[pl.classId || K.pending];
      const showChip = pl.alive && !hidden && !!cls;
      chip.classList.toggle('on', showChip);
      if (showChip) {
        const txt = ab.show ? `Z · ${ab.text}` : (cls.ability ? '' : 'Keine Fähigkeit');
        const key = cls.id + '|' + txt + '|' + ab.ready;
        if (key !== chipKey) {
          chipKey = key;
          chipIcon.innerHTML = cls.icon; chipN.textContent = cls.name; chipA.textContent = txt;
          chipA.classList.toggle('ready', ab.show && ab.ready);
        }
      }
      // hold prompt
      const pr = K.prompt;
      prompt.classList.toggle('on', !!pr && pl.alive && !hidden);
      if (pr) { if (promptT.textContent !== pr.text) promptT.textContent = pr.text; barFill.style.width = (Math.max(0, Math.min(1, pr.progress)) * 100).toFixed(0) + '%'; }
      if (toastT > 0) toastT -= dt;
      // world markers (throttled projection is not needed: a handful of elements)
      acc += dt;
      used = 0;
      if (pl.alive && !hidden) {
        const t = ctx.time;
        for (const e of ctx.match.actors) {
          if (e.alive && e.team !== pl.team && e.spottedUntil > t && e.spottedBy === pl.team) {
            e.headCenter(_v);
            const m = mark('spot'); m.style.background = TEAMS[e.team].css; place(m, _v.x, _v.y + 0.55, _v.z, true);
          }
        }
        if (pl.classId === 'medic') {
          for (const [a, d] of K.revive.downed) {
            if (a.alive || a.team !== pl.team) continue;
            const dist = Math.hypot(d.x - pl.position.x, d.z - pl.position.z);
            place(mark('down'), d.x, d.y + 1.2, d.z, false, Math.round(dist) + ' m');
          }
        }
      }
      for (let i = used; i < pool.length; i++) pool[i].style.display = 'none';
    },
    /** Drawn by the minimap in rotated world space (player arrow points up). */
    drawMinimap(g, p, sc, rr) {
      const t = ctx.time;
      g.save();
      for (const e of ctx.match.actors) {
        if (!e.alive || e.team === p.team || !(e.spottedUntil > t) || e.spottedBy !== p.team) continue;
        const R = rr * 1.7;
        g.save(); g.translate(e.position.x, e.position.z); g.rotate(-p.yaw);
        g.beginPath(); g.moveTo(0, -R); g.lineTo(R, 0); g.lineTo(0, R); g.lineTo(-R, 0); g.closePath();
        g.fillStyle = TEAMS[e.team].css; g.fill(); g.lineWidth = 1.4 / sc; g.strokeStyle = '#fff'; g.stroke();
        g.restore();
      }
      if (p.classId === 'medic' && p.alive) {
        for (const [a, d] of K.revive.downed) {
          if (a.alive || a.team !== p.team) continue;
          const R = rr * 1.5, w = R * 0.38;
          g.save(); g.translate(d.x, d.z); g.rotate(-p.yaw);
          g.fillStyle = '#34e06c'; g.strokeStyle = '#000'; g.lineWidth = 1 / sc;
          g.beginPath(); g.rect(-w, -R, 2 * w, 2 * R); g.rect(-R, -w, 2 * R, 2 * w); g.fill();
          g.restore();
        }
      }
      g.restore();
    },
  };
}
