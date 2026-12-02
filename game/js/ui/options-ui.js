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

/**
 * Labelled slider (same look as the sensitivity slider). get() / set(value) read and write the option,
 * the value text is updated while dragging (no redraw, so the slider keeps its grip).
 */
export function sliderField(label, { min, max, step, fmt }, get, set) {
  const f = el('label', 'field sens');
  const val = el('span', 'sens-val', fmt(get()));
  f.append(el('span', 'fl', label), val);
  const range = el('input');
  Object.assign(range, { type: 'range', min: String(min), max: String(max), step: String(step), value: String(get()) });
  range.addEventListener('input', () => { const v = parseFloat(range.value); set(v); val.textContent = fmt(v); });
  f.appendChild(range);
  return f;
}
