// Pre-match intro: explains Frontlinie (rules + controls) or shows the Sandkasten controls. Shown once per page start and mode
// (sessionStorage list; Nochmal reloads the page, so it stays away), skippable (button, Esc, Enter). The checkbox "Nicht mehr zeigen"
// is saved in localStorage 'js-settings' field `hideIntro` { frontlinie?: true, sandbox?: true } (missing = show; old saves stay valid).
// Test runs (?test) skip it unless ?intro=1; ?intro=0 skips it everywhere.
import { readStored, writeStored } from './options-store.js';
import { PARAM, params, TEST } from '../settings.js';
import { introPages, LABELS } from './intro-text.js';

const SEEN_KEY = 'js-intro-seen';
const seenMem = new Set();

const hiddenFlags = () => { const h = readStored().hideIntro; return h && typeof h === 'object' && !Array.isArray(h) ? h : {}; };
const isHidden = (mode) => hiddenFlags()[mode] === true;

function seenBefore(mode) {
  if (seenMem.has(mode)) return true;
  try { return (sessionStorage.getItem(SEEN_KEY) || '').split(',').includes(mode); } catch (e) { return false; }
}
function markSeen(mode) {
  seenMem.add(mode);
  try { const l = (sessionStorage.getItem(SEEN_KEY) || '').split(',').filter(Boolean); if (!l.includes(mode)) sessionStorage.setItem(SEEN_KEY, [...l, mode].join(',')); } catch (e) { /* no storage: in-memory only */ }
}

function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function pageEl(p) {
  const box = h('div', 'intro-page');
  box.appendChild(h('h2', 'intro-h', p.h));
  if (p.lead) box.appendChild(h('p', 'intro-lead', p.lead));
  const dl = h('dl', 'intro-rows');
  for (const [k, v] of p.rows) { dl.appendChild(h('dt', '', k)); dl.appendChild(h('dd', '', v)); }
  box.appendChild(dl);
  return box;
}

/** Das Übungsgelände hat eine eigene Erklärung und merkt sich das Ausblenden getrennt vom Sandkasten. */
const introId = (mode, map) => (map === 'uebung' ? map : mode);

/** True when the intro should appear for this match (mode with intro, not hidden by the player, not shown yet this page session). */
export function wantsIntro(mode, map) {
  if (!introPages(mode, false, map)) return false;
  if (params.get(PARAM.intro) === '0') return false;
  if (TEST && params.get(PARAM.intro) !== '1') return false;
  const id = introId(mode, map);
  return !isHidden(id) && !seenBefore(id);
}

/** Shows the intro and resolves when the player closes it. Resolves at once when nothing is to be shown. */
export function showIntro(settings) {
  const mode = settings.mode;
  if (!wantsIntro(mode, settings.map)) return Promise.resolve();
  const phone = document.body.classList.contains('touch-ui');
  const pages = introPages(mode, phone, settings.map), id = introId(mode, settings.map);
  markSeen(id);
  return new Promise((resolve) => {
    const root = h('div', 'intro-ov');
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Einführung');
    const panel = h('div', 'intro-panel');
    const body = h('div', 'intro-body');
    const dots = h('div', 'intro-dots');
    const foot = h('div', 'intro-foot');
    const lab = h('label', 'intro-hide');
    const box = h('input'); box.type = 'checkbox';
    lab.append(box, h('span', '', LABELS.hide));
    const skip = h('button', 'intro-skip', LABELS.skip); skip.type = 'button';
    const next = h('button', 'intro-next', ''); next.type = 'button';
    const btns = h('div', 'intro-btns');
    btns.append(skip, next);
    foot.append(lab, btns);
    panel.append(body, dots, foot);
    root.appendChild(panel);

    let i = 0, done = false;
    const render = () => {
      body.replaceChildren(pageEl(pages[i]));
      body.scrollTop = 0;
      const last = i === pages.length - 1;
      next.textContent = last ? LABELS.go : LABELS.next;
      next.classList.toggle('go', last);
      dots.replaceChildren(...pages.map((_, n) => h('i', n === i ? 'on' : '')));
      dots.classList.toggle('hidden', pages.length < 2);
    };
    const close = () => {
      if (done) return;
      done = true;
      if (box.checked && !isHidden(id)) writeStored({ hideIntro: { ...hiddenFlags(), [id]: true } });
      document.removeEventListener('keydown', onKey, true);
      root.remove();
      resolve();
    };
    const onKey = (e) => {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.code === 'Space' && e.target === box) return;
      else e.stopPropagation();
    };
    skip.addEventListener('click', close);
    next.addEventListener('click', () => { if (i < pages.length - 1) { i++; render(); } else close(); });
    document.addEventListener('keydown', onKey, true);
    render();
    document.body.appendChild(root);
    next.focus({ preventScroll: true });
  });
}
