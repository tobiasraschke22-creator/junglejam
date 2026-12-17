import {profileBlock} from './profile.js';
// Options tab "Karriere": rank + experience, today's challenges, badges, lifetime statistics, all ranks. Read-only view of progress.js / store.js.
import { xp, level } from '../progress.js';
import { career } from './store.js';
import { today, challengeDef } from './challenges.js';
import { BADGES, badgeValue, hasBadge, BADGE_XP } from './badges.js';
import { RANKS, rankInfo } from './ranks.js';
import { rankBadge, medalIcon } from './icons.js';
import { el } from '../ui/options-ui.js';
import { cosmeticBlock } from './cosmetics-ui.js';

const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const pct = (a, b) => (b > 0 ? Math.round((100 * Math.min(a, b)) / b) + ' %' : '–');
const bar = (frac) => { const b = el('div', 'xp-bar'), i = el('i'); i.style.width = Math.round(frac * 100) + '%'; b.appendChild(i); return b; };

function rankCard(root) {
  const r = rankInfo(xp()), card = el('div', 'car-rank'), t = el('div', 'cr-t');
  const ico = el('div'); ico.innerHTML = rankBadge(r.rank, 52);
  t.append(el('b', '', `Rang ${r.rank} · ${r.name}`), bar(r.frac),
    el('small', '', r.to == null ? `${fmt(r.xp)} Erfahrung · Höchster Rang` : `${fmt(r.xp)} / ${fmt(r.to)} Erfahrung · noch ${fmt(r.to - r.xp)} bis ${RANKS[r.rank][0]}`),
    el('small', '', `Ausrüstungs-Stufe ${level()} (folgt dem Rang)`));
  card.append(ico, t);
  root.appendChild(card);
}

function dailyBlock(root) {
  root.appendChild(el('div', 'opt-h', 'Tägliche Herausforderungen'));
  const d = today();
  for (const id of d.ids) {
    const def = challengeDef(id), n = d.prog[id] || 0, done = !!d.done[id];
    const c = el('div', 'car-ch' + (done ? ' done' : ''));
    const row = el('div', 'row');
    row.append(el('span', '', (done ? '✓ ' : '') + def.text), el('span', '', done ? `+${def.xp} erhalten` : `${fmt(n)} / ${fmt(def.n)} · +${def.xp}`));
    c.append(row, bar(done ? 1 : n / def.n));
    root.appendChild(c);
  }
  root.appendChild(el('p', 'opt-note', `Neue Herausforderungen jeden Tag um Mitternacht. Geschafft: ${career().totals.daily} insgesamt.`));
}

function badgeBlock(root) {
  const have = BADGES.filter((b) => hasBadge(b.id)).length, rank = rankInfo(xp()).rank;
  root.appendChild(el('div', 'opt-h', `Abzeichen (${have} von ${BADGES.length})`));
  const grid = el('div', 'car-badges');
  for (const b of BADGES) {
    const got = hasBadge(b.id), v = Math.min(b.n, badgeValue(b, rank)), item = el('div', 'car-b' + (got ? '' : ' off')), txt = el('div');
    const ico = el('span'); ico.innerHTML = medalIcon(b.glyph, b.tier, !got, 40);
    txt.append(el('b', '', b.name), el('small', '', got ? `Erreicht (+${BADGE_XP} Erfahrung)` : `${fmt(v)} / ${fmt(b.n)} ${b.stat === 'rank' ? 'Rang' : ''}`.trim()));
    item.append(ico, txt);
    grid.appendChild(item);
  }
  root.appendChild(grid);
}

function statBlock(root) {
  const t = career().totals;
  root.appendChild(el('div', 'opt-h', 'Gesamtstatistik'));
  const items = [
    ['Abschüsse', fmt(t.kills)], ['Tode', fmt(t.deaths)], ['Verhältnis', t.deaths ? (t.kills / t.deaths).toFixed(2).replace('.', ',') : fmt(t.kills)],
    ['Kopfschüsse', fmt(t.headshots)], ['Genauigkeit', pct(t.hits, t.shots)], ['Beste Serie', fmt(t.bestStreak)],
    ['Fahrzeuge zerstört', fmt(t.vehicles)], ['Gebäude zerstört', fmt(t.buildings)], ['Flaggen eingenommen', fmt(t.flags)],
    ['Wiederbelebt', fmt(t.revives)], ['Runden gespielt', fmt(t.matches)], ['Siege', fmt(t.wins)], ['Schaden verursacht', fmt(t.damage)],
  ];
  const grid = el('div', 'car-stats');
  for (const [k, v] of items) { const d = el('div'); d.append(el('b', '', v), el('small', '', k)); grid.appendChild(d); }
  root.appendChild(grid);
}

function rankList(root) {
  const cur = rankInfo(xp()).rank;
  root.appendChild(el('div', 'opt-h', 'Alle Ränge'));
  const grid = el('div', 'car-ranks');
  RANKS.forEach(([name, x], i) => {
    const d = el('div', i + 1 === cur ? 'cur' : i + 1 > cur ? 'off' : '');
    d.innerHTML = rankBadge(i + 1, 30);
    d.append(el('span', '', `${i + 1} ${name}`), el('span', '', `${fmt(x)}`));
    grid.appendChild(d);
  });
  root.appendChild(grid);
}

/** Build the tab into `root`. */
export function buildCareer(root) {
  rankCard(root); profileBlock(root); dailyBlock(root); badgeBlock(root);
  const cos = el('div'); root.appendChild(cos);
  const redo = () => { cos.replaceChildren(); cosmeticBlock(cos, redo); };
  redo();
  statBlock(root); rankList(root);
}
