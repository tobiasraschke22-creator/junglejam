// In-game career messages: small toasts (challenge progress / done, badge) on the left, big banner for a rank-up (top centre).
import { rankBadge } from './icons.js';
import { rankName } from './ranks.js';

let box = null, banner = null, bannerT = 0;
const MAX = 3;

function ensure() {
  if (box) return;
  box = document.createElement('div'); box.id = 'career-toasts';
  banner = document.createElement('div'); banner.id = 'career-rankup'; banner.className = 'hidden';
  document.body.append(box, banner);
}

/** kind: 'prog' (small), 'done' (challenge finished), 'badge'. */
export function careerToast(text, kind = 'prog', sub = '') {
  try {
    ensure();
    const t = document.createElement('div');
    t.className = 'ct ' + kind;
    const b = document.createElement('b'); b.textContent = text; t.appendChild(b);
    if (sub) { const s = document.createElement('small'); s.textContent = sub; t.appendChild(s); }
    box.appendChild(t);
    while (box.children.length > MAX) box.firstChild.remove();
    setTimeout(() => t.remove(), kind === 'prog' ? 2600 : 4200);
  } catch (e) { /* no DOM (tests without page): ignore */ }
}

/** Rank-up banner; `newLevel` > 0 adds the unlock note. */
export function rankUpBanner(rank, newLevel) {
  try {
    ensure();
    banner.innerHTML = `<div class="ru-badge">${rankBadge(rank, 54)}</div><div><small>RANG AUFGESTIEGEN</small><b></b>${newLevel ? `<em>STUFE ${newLevel}: NEUE AUSRÜSTUNG FREIGESCHALTET</em>` : ''}</div>`;
    banner.querySelector('b').textContent = `Rang ${rank} · ${rankName(rank)}`;
    banner.classList.remove('hidden', 'go'); void banner.offsetWidth; banner.classList.add('go');
    clearTimeout(bannerT); bannerT = setTimeout(() => banner.classList.add('hidden'), 4600);
  } catch (e) { /* ignore */ }
}
