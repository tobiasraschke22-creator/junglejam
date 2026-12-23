// Layout of the end screen (built once from the existing elements of index.html, which stays untouched):
// fixed head (title, score), scrolling body (statistics, experience, player table that can be folded), fixed foot (buttons).
const $ = (id) => document.getElementById(id);
const el = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };

import { currentTitle, currentFrame } from '../career/cosmetics.js';

let built = false, open = true;

/** Name tag under the score: frame colour + title (only when chosen in the career tab). */
function nameTag(head) {
  let t = document.getElementById('end-nametag');
  if (!t) { t = el('div', 'end-nametag'); t.id = 'end-nametag'; head.appendChild(t); }
  const title = currentTitle(), frame = currentFrame();
  t.hidden = !title && !frame;
  t.textContent = title ? title.name : '';
  t.style.borderColor = frame ? frame.color : '';
  t.classList.toggle('framed', !!frame);
}

/** Build the layout once; later calls only sync the fold button with the saved state. */
export function endLayout() {
  const panel = document.querySelector('#end .panel');
  if (!built && panel) {
    built = true;
    panel.classList.add('end-panel');
    const head = el('div', 'end-head'), body = el('div', 'end-body'), foot = el('div', 'end-foot');
    head.append($('end-title'), $('end-score'));
    const toggle = el('button', 'end-toggle');
    toggle.type = 'button';
    toggle.id = 'end-toggle';
    toggle.addEventListener('click', () => { open = !open; sync(); });
    body.append($('end-stats'), toggle, $('end-table'));
    foot.append($('btn-replay'), $('btn-again'), $('btn-menu'));
    panel.replaceChildren(head, body, foot);
  }
  nameTag(document.querySelector('#end .end-head'));
  sync();
  return body();
}

function body() { return document.querySelector('#end .end-body'); }

function sync() {
  const t = $('end-toggle'), table = $('end-table');
  if (!t || !table) return;
  table.hidden = !open;
  t.setAttribute('aria-expanded', String(open));
  t.textContent = open ? 'Spielerliste einklappen ▴' : 'Spielerliste anzeigen ▾';
}
