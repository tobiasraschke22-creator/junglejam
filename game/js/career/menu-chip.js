// Main menu: rank chip (insignia, name, experience bar). Click opens the options screen on the tab "Karriere".
import { xp } from '../progress.js';
import { rankInfo } from './ranks.js';
import { rankBadge } from './icons.js';

function fill(chip) {
  const r = rankInfo(xp());
  chip.innerHTML = `${rankBadge(r.rank, 34)}<span class="rc-t"><b></b><span class="xp-bar"><i></i></span><small></small></span>`;
  chip.querySelector('b').textContent = `Rang ${r.rank} · ${r.name}`;
  chip.querySelector('small').textContent = r.to == null ? 'Höchster Rang' : `${r.xp.toLocaleString('de-DE')} / ${r.to.toLocaleString('de-DE')} Erfahrung`;
  requestAnimationFrame(() => { chip.querySelector('i').style.width = Math.round(r.frac * 100) + '%'; });
}

function init() {
  const chip = document.getElementById('rank-chip');
  if (!chip) return;
  fill(chip);
  chip.addEventListener('click', async () => { const o = await import('../ui/options.js'); o.openOptions({ tab: 'career' }); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fill(chip); });
}
init();
