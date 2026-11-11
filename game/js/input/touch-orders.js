// Touch buttons for Frontlinie (#touch-orders): row 1 team orders (Angriff/Deckung/Sammeln = state.order 1..3, like keys 5/6/7),
// row 2 support (Artillerie/Rauch/Versorgung = state.support, read by gameplay/frontline-command.js like keys 8/9/0).
// Visible only with .touch-ui and a Frontlinie HUD (css/hud.css).
const ORDER = { attack: 1, cover: 2, rally: 3 };

export function attachTouchOrders(state) {
  const box = document.getElementById('touch-orders');
  if (!box) return;
  for (const b of box.querySelectorAll('button')) {
    const o = ORDER[b.dataset.order], s = b.dataset.support;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (o) state.order = o; else if (s) state.support = s;
      b.classList.add('on');
    });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => b.classList.remove('on'));
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}
