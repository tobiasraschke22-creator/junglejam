// Entwickler-Konsole (PC): Taste ^ öffnet/schließt, Befehl "pups" schaltet das Spawnmenü frei (F2 oder Befehl "spawn").
// Freischaltung gilt nur bis zum Schließen des Spiels (nicht gespeichert). Offen = Spiel steht (ctx.paused, ohne Pausemenü),
// Maus gelöst, Tasten gehen nur an die Konsole. Details: game/ARCHITECTURE.md "Entwickler-Konsole".
import { createDevSpawn } from './devspawn.js';

const isCaret = (e) => e.code === 'Backquote' || e.key === '^' || e.key === 'Dead';

export function createDevConsole(ctx) {
  const root = document.createElement('div');
  root.id = 'devconsole';
  root.className = 'hidden';
  root.innerHTML = '<div class="dc-log" role="log"></div><form class="dc-line"><span>&gt;</span><input type="text" autocomplete="off" spellcheck="false" aria-label="Konsole"></form>';
  document.body.appendChild(root);
  const logEl = root.querySelector('.dc-log'), form = root.querySelector('form'), input = root.querySelector('input');
  let open = false, unlocked = false, hIdx = 0;
  const history = [];

  function say(text, cls = '') {
    const d = document.createElement('div');
    if (cls) d.className = cls;
    d.textContent = text;
    logEl.appendChild(d);
    while (logEl.childNodes.length > 200) logEl.removeChild(logEl.firstChild);
    logEl.scrollTop = logEl.scrollHeight;
  }
  const spawn = createDevSpawn(ctx, say);

  const COMMANDS = {
    help() {
      say('help – diese Liste', 'dim'); say('clear – Verlauf leeren', 'dim');
      if (unlocked) { say('spawn – Spawnmenü öffnen/schließen (auch Taste F2)', 'dim'); say('Esc oder ^ – Konsole schließen', 'dim'); }
    },
    clear() { logEl.textContent = ''; },
    pups() {
      if (unlocked) { say('Schon freigeschaltet. Befehl: spawn', 'dim'); return; }
      unlocked = true;
      say('Entwickler enttarnt!', 'ok');
      say('Spawnmenü frei: Befehl "spawn" oder Taste F2.', 'dim');
    },
    spawn() {
      if (!unlocked) { unknown('spawn'); return; }
      if (!spawn.guard()) return;
      spawn.toggle();
    },
  };
  const unknown = (c) => say('Unbekannter Befehl: ' + c + ' (help für die Liste)', 'err');

  function run(line) {
    const t = line.trim();
    if (!t) return;
    say('> ' + t, 'cmd');
    history.push(t); hIdx = history.length;
    const name = t.split(/\s+/)[0].toLowerCase();
    if (Object.prototype.hasOwnProperty.call(COMMANDS, name)) COMMANDS[name](); else unknown(name);
  }

  /** The game is really running (not menu / pause / class choice / end screen / command map)? */
  const canOpen = () => {
    const hud = document.getElementById('hud');
    return ctx.match && !ctx.match.over && !ctx.paused && hud && !hud.classList.contains('hidden') && !document.querySelector('.overlay:not(.hidden)');
  };
  function openConsole() {
    if (open || !canOpen()) return;
    open = true;
    ctx.paused = true;
    ctx.input.desktop.unlock();
    root.classList.remove('hidden');
    if (!logEl.childNodes.length) say('Konsole bereit. help für die Liste.', 'dim');
    input.value = '';
    setTimeout(() => input.focus(), 0);
  }
  function closeConsole() {
    if (!open) return;
    open = false;
    spawn.hide();
    root.classList.add('hidden');
    input.blur();
    ctx.paused = false;
    ctx.input.desktop.lock();
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); const v = input.value; input.value = ''; run(v); });
  input.addEventListener('keydown', (e) => {
    e.stopImmediatePropagation();                       // nothing reaches the game controls
    if (e.key === 'ArrowUp' && history.length) { hIdx = Math.max(0, hIdx - 1); input.value = history[hIdx] || ''; e.preventDefault(); }
    else if (e.key === 'ArrowDown' && history.length) { hIdx = Math.min(history.length, hIdx + 1); input.value = history[hIdx] || ''; e.preventDefault(); }
  });
  root.addEventListener('mousedown', (e) => { if (e.target.closest('input') == null) setTimeout(() => input.focus(), 0); });

  // capture phase: runs before the game's own key handlers (input/desktop.js and the per-system listeners)
  window.addEventListener('keydown', (e) => {
    if (isCaret(e)) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      if (open) closeConsole(); else openConsole();
      return;
    }
    if (!open) {
      if (e.code === 'F2' && unlocked && canOpen()) { e.preventDefault(); e.stopImmediatePropagation(); openConsole(); if (spawn.guard()) spawn.show(); }
      return;
    }
    if (e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeConsole(); return; }
    if (e.code === 'F2') { e.preventDefault(); e.stopImmediatePropagation(); if (unlocked && spawn.guard()) spawn.toggle(); return; }
    if (e.target !== input) { e.stopImmediatePropagation(); input.focus(); }   // game keys never pass while open
  }, true);

  return { get open() { return open; }, get unlocked() { return unlocked; }, say, run, openConsole, closeConsole, spawn };
}
