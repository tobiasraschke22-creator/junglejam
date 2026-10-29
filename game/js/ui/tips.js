// First-start control tips for touch devices (shown on the first 2 starts, ~6 s or until first touch).
const KEY = 'js-tips-shown';

export function showTouchTips(root) {
  let n = 0;
  try { n = parseInt(localStorage.getItem(KEY) || '0', 10) || 0; } catch (e) { /* storage unavailable */ }
  if (n >= 2) return;
  try { localStorage.setItem(KEY, String(n + 1)); } catch (e) { /* ignore */ }

  const el = document.createElement('div');
  el.className = 'h-tips';
  el.innerHTML = `
    <div class="tip tip-move"><b>Laufen</b>Linken Daumen links aufsetzen und ziehen. Ganz weit vor = Sprint.</div>
    <div class="tip tip-look"><b>Umsehen</b>Rechts auf dem Bildschirm wischen.</div>
    <div class="tip tip-btns"><b>Feuer &amp; Knöpfe</b>Feuer halten und dabei wischen. Daneben: Zielen, Springen, Ducken, Laden, Waffe, Granate.<i>&#8594;</i></div>
    <div class="tip-close">Zum Starten irgendwo tippen</div>`;
  root.appendChild(el);
  let done = false;
  const close = () => {
    if (done) return;
    done = true;
    el.classList.add('out');
    window.removeEventListener('pointerdown', close, true);
    setTimeout(() => el.remove(), 400);
  };
  window.addEventListener('pointerdown', close, true);
  setTimeout(close, 6000);
}
