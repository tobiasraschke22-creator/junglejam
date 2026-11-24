// Small German hint line of the field mortar (own DOM element, no pointer events), like the artillery hint.
export function makeHint(bottom, color, size = 15) {
  let el = null, text = '';
  try {
    el = document.createElement('div');
    el.style.cssText = `position:fixed;left:50%;bottom:${bottom};transform:translateX(-50%);z-index:9;pointer-events:none;font:700 ${size}px system-ui,sans-serif;letter-spacing:.08em;color:${color};text-shadow:0 0 6px #000,0 0 2px #000;display:none;text-align:center;white-space:nowrap`;
    document.body.appendChild(el);
  } catch (e) { el = null; }
  return (t) => { if (!el || t === text) return; text = t; el.textContent = t; el.style.display = t ? 'block' : 'none'; };
}
