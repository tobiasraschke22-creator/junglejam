// Großschlacht E7: Sprung-Wiederkehr. Ist der Spieler gefallen, kann er statt an der (weit entfernten) Basis wiederzukehren in einen
// eigenen, lebenden Bot springen (Taste `takeOver`, Standard F, oder Knopf). Der Platztausch selbst ist ui/rts/takeover.js (Körper, Leben,
// Waffe + Magazin des Bots; der Bot kehrt an der Basis wieder). Gewählt wird der nächste Kamerad zum Todesort (nicht im Fahrzeug).
import { BATTLE } from './battle-rules.js';
import { codeLabel } from '../input/bindings.js';

export function createJump(fl) {
  const ctx = fl.match.ctx, R = BATTLE.jump;
  const btn = document.createElement('button');
  btn.id = 'battle-jump'; btn.type = 'button'; btn.hidden = true;
  document.body.appendChild(btn);
  let deadT = 0, acc = 1, target = null, shown = false, lastTxt = '';

  const key = () => (ctx.settings.keys || {}).takeOver || 'KeyF';
  const blocked = () => !!(ctx.net && ctx.net.active) || ctx.match.over || ctx.paused || !ctx.rts || ctx.rts.active;   // Draufsicht: dort gilt ihre eigene Übernahme (Taste F)

  /** Nächster lebender eigener Bot (zu Fuß) zum Spieler, den takeover.why zulässt. */
  function choose() {
    const p = ctx.player, take = ctx.rts && ctx.rts.takeover;
    let best = null, bd = R.maxDist;
    if (!p || !take) return null;
    for (const b of ctx.ai.bots) {
      if (!b.alive || b.team !== p.team || b.vehicle || b.isPlayer) continue;
      const d = Math.hypot(b.position.x - p.position.x, b.position.z - p.position.z);
      if (d < bd && !take.why(b)) { bd = d; best = b; }
    }
    return best;
  }

  const api = {
    /** Sprung ausführen (true = Spieler steht jetzt im Körper des Bots). */
    run() {
      const p = ctx.player;
      if (!p || p.alive || blocked() || deadT < R.after) return false;
      const t = target && target.alive ? target : choose();
      if (!t || !ctx.rts.takeover.run(t)) return false;
      const ui = ctx.gameplay && ctx.gameplay.ui;
      if (ui) ui.toast(`IN ${String(t.name).toUpperCase()} GESPRUNGEN`, '#59d98e');
      target = null; deadT = 0;
      return true;
    },
    update(dt) {
      const p = ctx.player;
      if (!p) return;
      deadT = p.alive ? 0 : deadT + dt;
      acc += dt;
      const want = !p.alive && deadT >= R.after && !blocked();
      if (want && acc >= 0.4) {
        acc = 0;
        if (!target || !target.alive || ctx.rts.takeover.why(target)) target = choose();
        const txt = target ? `<kbd>${codeLabel(key())}</kbd>IN ${String(target.name).toUpperCase()} SPRINGEN<small>${Math.round(Math.hypot(target.position.x - p.position.x, target.position.z - p.position.z))} m entfernt · statt Wiederkehr an der Basis</small>` : '';
        if (txt !== lastTxt) { lastTxt = txt; btn.innerHTML = txt; }
      }
      const show = want && !!target;
      if (show !== shown) { shown = show; btn.hidden = !show; if (!show) { lastTxt = ''; target = null; } }
    },
    get target() { return target; },
  };
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); api.run(); });
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.code !== key() || !shown || ctx.paused || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) || document.querySelector('.keybtn.wait')) return;
    if (api.run()) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  ctx.events.on('matchEnd', () => { btn.hidden = true; shown = false; });
  return api;
}
