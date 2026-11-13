// Gadget HUD: chip (desktop, below the class chip) and label of the touch button #touch-gadget.
// Shows name + key, then BEREIT / remaining seconds / "STUFE N" (locked). Own CSS is injected here (like classes/style.js).
const CSS = `
#gadget-chip { position: fixed; z-index: 12; pointer-events: none; display: none; align-items: center; gap: 7px; padding: 4px 9px 4px 6px; border-radius: 10px;
  left: calc(env(safe-area-inset-left, 0px) + 148px); top: calc(env(safe-area-inset-top, 0px) + 52px);
  background: rgba(8, 14, 10, 0.55); border: 1px solid rgba(255, 255, 255, 0.16); color: #fff; font-family: system-ui, sans-serif; }
#gadget-chip.on { display: flex; }
.touch-ui #gadget-chip { display: none; }
#gadget-chip .gc-k { min-width: 18px; height: 18px; line-height: 18px; text-align: center; border-radius: 5px; border: 1px solid rgba(255, 255, 255, 0.5); font: 900 11px/18px system-ui, sans-serif; }
#gadget-chip .gc-n { font-weight: 900; font-size: 10px; letter-spacing: 1.2px; text-transform: uppercase; }
#gadget-chip .gc-a { font-weight: 700; font-size: 9.5px; color: rgba(255, 255, 255, 0.75); }
#gadget-chip.ready .gc-a { color: #7be39b; }
#gadget-chip.locked { opacity: 0.65; }
`;

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

export function createGadgetView() {
  const style = el('style'); style.textContent = CSS; document.head.appendChild(style);
  const chip = el('div'); chip.id = 'gadget-chip';
  const key = el('span', 'gc-k'), name = el('div', 'gc-n'), status = el('div', 'gc-a');
  const box = el('div'); box.append(name, status); chip.append(key, box);
  document.body.appendChild(chip);
  const touch = document.getElementById('touch-gadget');
  let last = '';

  return {
    chip, touch,
    /**
     * info: null (hide) or { name, kind: 'ready'|'cd'|'locked'|'none', remain (s), level, keyLabel, multi }.
     * Text of the status line; the DOM is touched only when it changes.
     */
    update(info) {
      const k = info ? `${info.name}|${info.kind}|${info.kind === 'cd' ? info.remain.toFixed(1) : ''}|${info.level}|${info.keyLabel}` : '';
      if (k === last) return;
      last = k;
      chip.classList.toggle('on', !!info);
      if (touch) touch.classList.toggle('has', !!info);
      if (!info) return;
      const txt = info.kind === 'cd' ? `${info.remain.toFixed(1)} s` : info.kind === 'locked' ? `STUFE ${info.level}` : 'BEREIT';
      key.textContent = info.keyLabel; name.textContent = info.name; status.textContent = txt;
      chip.classList.toggle('ready', info.kind === 'ready');
      chip.classList.toggle('locked', info.kind === 'locked');
      if (touch) {
        touch.textContent = '';
        touch.append(el('span', null, info.name.toUpperCase()), el('br'), el('span', null, info.kind === 'cd' ? `${Math.ceil(info.remain)} s` : txt));
        touch.classList.toggle('cd', info.kind === 'cd');
        touch.classList.toggle('locked', info.kind === 'locked');
      }
    },
  };
}
