// End-of-match screen: winner, score (tickets in conquest), own statistics (career summary), experience / rank and the player table.
import { TEAMS } from '../config.js';
import { rankBadge } from '../career/icons.js';
import { rankInfo, rankName } from '../career/ranks.js';
import { bestWave } from '../core/survival.js';
import { endLayout } from './end-layout.js';
import { typeLabel } from '../ai/personality.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n) => Math.round(n).toLocaleString('de-DE');
const cell = (v, label) => `<div><b>${v}</b><small>${label}</small></div>`;

/** Statistic tiles; falls back to the actor counters when the career is not available. */
function statsHtml(ctx, s) {
  const p = ctx.player;
  const k = s ? s.kills : p.kills, d = s ? s.deaths : p.deaths, kd = d ? (k / d).toFixed(2).replace('.', ',') : String(k);
  if (!s) return cell(k, 'Abschüsse') + cell(d, 'Tode') + cell(kd, 'Verhältnis');
  return cell(k, 'Abschüsse') + cell(d, 'Tode') + cell(kd, 'Verhältnis') + cell(s.headshots, 'Kopfschüsse')
    + cell(s.accuracy == null ? '–' : Math.round(s.accuracy * 100) + ' %', 'Genauigkeit') + cell(s.bestStreak, 'Beste Serie')
    + cell(s.vehicles, 'Fahrzeuge') + cell(s.buildings, 'Gebäude') + cell(s.flags, 'Flaggen');
}

/** Experience block: gain, breakdown, rank bar (animated from the old to the new value), rank-up, finished challenges / badges. */
function xpHtml(s) {
  const a = rankInfo(s.xpFrom), b = rankInfo(s.xpTo), up = s.rankTo > s.rankFrom;
  const lines = s.lines.slice(0, 6).map(([l, n]) => `<li><span>${esc(l)}</span><span>+${num(n)}</span></li>`).join('');
  const extra = (s.challenges.length ? `<div class="ex-ch">Herausforderung geschafft: ${s.challenges.map(esc).join(' · ')}</div>` : '')
    + (s.badges.length ? `<div class="ex-ch">Neues Abzeichen: ${s.badges.map(esc).join(' · ')}</div>` : '');
  const upTxt = up ? `<div class="ex-up">RANG AUFGESTIEGEN: ${esc(rankName(s.rankTo))}${s.levelTo > s.levelFrom ? ` · STUFE ${s.levelTo}: NEUE AUSRÜSTUNG` : ''}</div>` : '';
  const to = b.to == null ? 'Höchster Rang' : `${num(b.xp)} / ${num(b.to)} Erfahrung`;
  return `<div class="ex-top">${rankBadge(b.rank, 44)}<div><span class="ex-gain">+${num(s.xp)} Erfahrung</span>`
    + `<span class="xp-bar"><i data-from="${Math.round(a.frac * 100)}" data-up="${up ? 1 : 0}" data-to="${Math.round(b.frac * 100)}" style="width:${Math.round(a.frac * 100)}%"></i></span>`
    + `<small>Rang ${b.rank} · ${esc(b.name)} · ${to}</small></div></div>${upTxt}<ul class="ex-lines">${lines}</ul>${extra}`;
}

/** Bar: on rank-up fill to 100 %, then continue from 0 to the new share. */
function animateBar(root) {
  const i = root.querySelector('i[data-to]');
  if (!i) return;
  const to = i.dataset.to, up = i.dataset.up === '1';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!up) { i.style.width = to + '%'; return; }
    i.style.width = '100%';
    setTimeout(() => { i.style.transition = 'none'; i.style.width = '0%'; void i.offsetWidth; i.style.transition = ''; i.style.width = to + '%'; }, 1200);
  }));
}

export function showEnd(ctx, e) {
  let { winner, score, tickets } = e;
  if (tickets) score = tickets; // conquest: show remaining tickets
  let s = null;
  try { s = ctx.career ? ctx.career.finish(e) : null; } catch (err) { console.error(err); }
  ctx.input.setActive(false);
  Object.assign(ctx.input.state, { moveX: 0, moveY: 0, fire: false, aim: false, sprint: false, crouch: false });
  const mine = ctx.player.team;
  const end = $('end');
  endLayout();
  end.classList.remove('win', 'lose', 'draw');
  end.classList.add(winner === null ? 'draw' : winner === mine ? 'win' : 'lose');
  $('end-title').textContent = winner === null ? 'Unentschieden' : winner === mine ? 'Sieg!' : 'Niederlage';
  $('end-score').innerHTML = `<span style="color:${TEAMS.A.css}">${TEAMS.A.name} ${score.A}</span> : <span style="color:${TEAMS.B.css}">${score.B} ${TEAMS.B.name}</span>`;
  const sv = ctx.match.survival;
  if (sv) {
    $('end-title').textContent = sv.won ? 'Alle Wellen überstanden!' : `Überrannt in Welle ${Math.max(1, sv.wave)}`;
    $('end-score').textContent = `${sv.cleared} ${sv.cleared === 1 ? 'Welle' : 'Wellen'} geschafft${sv.record ? ' · Neuer Bestwert!' : ` · Bestwert ${bestWave()}`}`;
  }
  $('end-stats').innerHTML = statsHtml(ctx, s);
  let xpBox = $('end-xp');
  if (!xpBox) { xpBox = document.createElement('div'); xpBox.id = 'end-xp'; xpBox.className = 'end-xp'; $('end-stats').after(xpBox); }
  xpBox.hidden = !s;
  if (s) xpBox.innerHTML = xpHtml(s);
  const rows = [...ctx.match.actors].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
    .map((a) => `<tr class="${a.team}${a.isPlayer ? ' me' : ''}"><td>${a.isPlayer ? '<b>' + esc(a.name) + '</b>' : esc(a.name)}${a.cmdTitle ? ' <small>' + esc(a.cmdTitle) + '</small>' : typeLabel(a) ? ' <small>' + esc(typeLabel(a)) + '</small>' : ''}</td><td>${a.kills}</td><td>${a.deaths}</td></tr>`).join('');
  $('end-table').innerHTML = `<table><tr><th>Name</th><th>Abschüsse</th><th>Tode</th></tr>${rows}</table>`;
  const hl = $('btn-replay'), n = ctx.replay.count();
  hl.hidden = !n;
  hl.textContent = n === 1 ? 'DEIN BESTER MOMENT' : `DEINE ${n} BESTEN MOMENTE`;
  hl.onclick = () => ctx.replay.open();
  setTimeout(() => { end.classList.remove('hidden'); if (s) animateBar(xpBox); }, 1200);
}
