// Ergebnis-Bildschirm für Leistungstest und Aufzeichnung beim Spielen: groß genug zum Abfotografieren, mit Teilen (Android) und Kopieren.
import { copyText, flashButton } from '../ui/net-lobby-view.js';

/** buttons: [[Beschriftung, Aktion], ...] unter Teilen und Kopieren. Rückgabe: close(). */
export function showResult(e, text, { title, note = '', buttons }) {
  const el = document.createElement('div');
  el.id = 'bench-result'; el.className = 'overlay';
  el.innerHTML = `<div class="panel"><h2>${title}</h2><p class="bench-verdict ${e.verdict.key}"></p><p class="bench-big"></p><textarea readonly rows="14"></textarea>
    <p class="hint">Kopiere den Bericht oder fotografiere diesen Bildschirm ab.</p>
    <div class="bench-row"><button type="button" class="big" data-a="share">BERICHT TEILEN</button><button type="button" class="big" data-a="copy">BERICHT KOPIEREN</button></div>
    <div class="bench-row">${buttons.map((b, i) => `<button type="button" data-a="b${i}">${b[0]}</button>`).join('')}</div></div>`;
  const q = (s) => el.querySelector(s), btn = (a) => q(`[data-a="${a}"]`), ta = q('textarea');
  q('.bench-verdict').textContent = e.verdict.text;
  q('.bench-big').textContent = `${Math.round(e.avg)} FPS im Schnitt · ${Math.round(e.low)} FPS in schwierigen Momenten${note}`;
  ta.value = text;
  const nat = window.AndroidBridge, native = nat && typeof nat.share === 'function';
  if (!native && !navigator.share) btn('share').remove();
  else btn('share').onclick = async () => {
    try { if (native) nat.share(text); else await navigator.share({ text }); } catch (err) { if (err.name !== 'AbortError') flashButton(btn('share'), 'NICHT MÖGLICH, BITTE KOPIEREN'); }
  };
  btn('copy').onclick = async () => flashButton(btn('copy'), (await copyText(text, ta)) ? 'KOPIERT' : 'BITTE TEXT MARKIEREN');
  buttons.forEach((b, i) => { btn('b' + i).onclick = b[1]; });
  document.exitPointerLock?.();
  document.body.append(el);
  ta.style.height = Math.min(ta.scrollHeight + 4, innerHeight * 0.62) + 'px';   // whole report visible: people take a photo of it
  return () => el.remove();
}
