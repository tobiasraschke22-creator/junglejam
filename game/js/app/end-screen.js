// End-of-match screen: winner, score (tickets in conquest), own statistics and the player table.
import { TEAMS } from '../config.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function showEnd(ctx, { winner, score, tickets }) {
  if (tickets) score = tickets; // conquest: show remaining tickets
  ctx.input.setActive(false);
  Object.assign(ctx.input.state, { moveX: 0, moveY: 0, fire: false, aim: false, sprint: false, crouch: false });
  const mine = ctx.player.team;
  const end = $('end');
  end.classList.remove('win', 'lose', 'draw');
  end.classList.add(winner === null ? 'draw' : winner === mine ? 'win' : 'lose');
  $('end-title').textContent = winner === null ? 'Unentschieden' : winner === mine ? 'Sieg!' : 'Niederlage';
  $('end-score').innerHTML = `<span style="color:${TEAMS.A.css}">${TEAMS.A.name} ${score.A}</span> : <span style="color:${TEAMS.B.css}">${score.B} ${TEAMS.B.name}</span>`;
  const p = ctx.player, kd = p.deaths ? (p.kills / p.deaths).toFixed(2).replace('.', ',') : String(p.kills);
  $('end-stats').innerHTML = `<div><b>${p.kills}</b><small>Abschüsse</small></div><div><b>${p.deaths}</b><small>Tode</small></div><div><b>${kd}</b><small>Verhältnis</small></div>`;
  const rows = [...ctx.match.actors].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
    .map((a) => `<tr class="${a.team}${a.isPlayer ? ' me' : ''}"><td>${a.isPlayer ? '<b>' + esc(a.name) + '</b>' : esc(a.name)}</td><td>${a.kills}</td><td>${a.deaths}</td></tr>`).join('');
  $('end-table').innerHTML = `<table><tr><th>Name</th><th>Abschüsse</th><th>Tode</th></tr>${rows}</table>`;
  setTimeout(() => end.classList.remove('hidden'), 1200);
}
