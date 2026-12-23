// Gameplay extras (Ausbaustufe 7 E5): kill-streak rewards, explosive charges, supply crates, team commands,
// spectator camera and the capture mode. ctx.gameplay = createGameplay(ctx) (main.js, after the vehicles).
import './sounds.js';
import { createGameplayUi } from './ui.js';
import { createStreak } from './streak.js';
import { createCharges } from './charges.js';
import { createSupply } from './supply.js';
import { createCommands } from './commands.js';
import { createSpectator } from './spectator.js';
import { createKillcam } from './killcam.js';
import { createCapture } from './capture.js';
import { createHighlights } from './highlights.js';
import { createWaves } from './waves.js';
import { createRange } from './range.js';
import { MAP_VARIANT } from '../world/layout.js';

export function createGameplay(ctx) {
  const ui = createGameplayUi();
  const play = (name, pos, opts) => { if (ctx.audio) ctx.audio.play(name, pos, opts); };
  const G = { ui };
  G.streak = createStreak(ctx, ui, play);
  G.charges = createCharges(ctx, ui, play);
  G.supply = createSupply(ctx, ui, play, G.charges);
  G.commands = createCommands(ctx, ui, play);
  G.spectator = createSpectator(ctx, ui);
  G.killcam = createKillcam(ctx);
  G.capture = ctx.settings.mode === 'capture' ? createCapture(ctx, ui, play) : null;
  G.highlights = createHighlights(ctx);
  G.waves = ctx.match.survival ? createWaves(ctx, ui, play, G.supply) : null;
  G.range = MAP_VARIANT === 'uebung' ? createRange(ctx, ui, play) : null;

  ctx.events.on('matchEnd', () => ui.clear());

  /** Per frame (after classes.update, before vehicles.update so a used key is not read twice). */
  G.update = (dt) => {
    const p = ctx.player;
    if (!p) return;
    G.spectator.poll();
    G.highlights.update(dt);
    if (!ctx.match.over) {
      G.charges.update(dt);
      G.commands.update(dt);
      if (G.capture) G.capture.update(dt);
      if (G.waves) G.waves.update();
      if (G.range) G.range.update(dt);
      G.supply.update(p);
      ui.chipPart('streak', p.alive && G.streak.count > 0 ? `SERIE ×${G.streak.count}` : '');
    }
    ui.update(dt);
  };
  return G;
}
