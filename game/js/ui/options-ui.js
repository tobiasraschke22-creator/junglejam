// Small DOM helpers shared by the options screens (same look as the main menu: .field / .seg).
export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

/**
 * Labelled row of segmented buttons. items: [[value, text], ...]. Clicking a button calls onPick(value).
 * The caller redraws the screen afterwards, so no state is kept here.
 */
export function segField(label, items, value, onPick) {
  const f = el('div', 'field');
  f.appendChild(el('span', 'fl', label));
  const seg = el('div', 'seg');
  for (const [v, text] of items) {
    const b = el('button', v === value ? 'on' : '', text);
    b.type = 'button';
    b.dataset.v = String(v);
    b.addEventListener('click', () => onPick(v));
    seg.appendChild(b);
  }
  f.appendChild(seg);
  return f;
}
