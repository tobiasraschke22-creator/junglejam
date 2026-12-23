// Anzeige und Versorgung im Modus "Überleben" (Regeln: core/survival.js): Ansage je Welle, Pausenzähler, Auffüllen nach jeder Welle.
import { SURVIVAL, bestWave } from '../core/survival.js';
import { refillPlayer } from './supply.js';

export function createWaves(ctx, ui, play, supply) {
  const sv = ctx.match.survival, best = bestWave();
  ctx.events.on('wave', ({ wave, size }) => { ui.toast(`WELLE ${wave} · ${size} GEGNER`, '#ff8a5a'); play('order_radio'); });
  ctx.events.on('waveDone', ({ wave }) => {
    supply.restock();
    refillPlayer(ctx, ctx.gameplay.charges);
    ui.toast(`WELLE ${wave} GESCHAFFT · MUNITION VOLL`, '#7ee07e'); play('crate_open');
  });
  return {
    update() {
      ui.top(sv.pause > 0 ? `${sv.wave ? 'NÄCHSTE WELLE' : 'ERSTE WELLE'} IN ${Math.ceil(sv.pause)}` : '');
      ui.chipPart('waves', `WELLE ${Math.max(1, sv.wave)} VON ${SURVIVAL.waves}${best ? ` · BESTWERT ${best}` : ''}`);
    },
  };
}
