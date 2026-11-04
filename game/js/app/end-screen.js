// End-of-match screen: winner, score (tickets in conquest) and the player table.
import { TEAMS } from '../config.js';

const $ = (id) => document.getElementById(id);

export function showEnd(ctx, { winner, score, tickets }) {
  if (tickets) score = tickets; // conquest: show remaining tickets
  ctx.input.setActive(false);
  Object.assign(ctx.input.state, { moveX: 0, moveY: 0, fire: false, aim: false, sprint: false, crouch: false });
  const mine = ctx.player.team;
  $('end-title').textContent = winner === null ? 'Unentschieden' : winner === mine ? 'Sieg!' : 'Niederlage';
  $('end-score').innerHTML = `<b style="color:${TEAMS.A.css}">${TEAMS.A.name} ${score.A}</b> : <b style="color:${TEAMS.B.css}">${score.B} ${TEAMS.B.name}</b>`;
  const rows = [...ctx.match.actors].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
    .map((a) => `<tr class="${a.team}"><td>${a.isPlayer ? '<b>' + a.name + '</b>' : a.name}</td><td>${a.kills}</td><td>${a.deaths}</td></tr>`).join('');
  $('end-table').innerHTML = `<table><tr><th>Name</th><th>Abschüsse</th><th>Tode</th></tr>${rows}</table>`;
  setTimeout(() => $('end').classList.remove('hidden'), 1200);
}
