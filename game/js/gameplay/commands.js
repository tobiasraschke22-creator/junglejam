// Quick team commands: keys 5 / 6 / 7 = Angriff / Deckung / Sammeln. The bots of the player's team follow the last
// command for ORDER_TIME seconds (ai/orders.js). Cooldown 1 s against key mashing.
import { ORDER_KINDS, ORDER_LABEL } from '../ai/orders.js';

export function createCommands(ctx, ui, play) {
  const C = { last: null, cd: 0 };
  C.issue = (kind) => {
    const p = ctx.player;
    if (!p || !p.alive || ctx.match.over || C.cd > 0 || !ctx.ai || !ctx.ai.S.orders) return false;
    const fl = ctx.match.frontline;                    // Frontlinie: Kommandanten-Befehl auf den anvisierten Punkt (frontline-command.js)
    const o = fl ? fl.command.playerOrder(kind) : ctx.ai.S.orders.issue(p.team, kind, p.position.clone());
    if (!o) return false;
    C.last = o; C.cd = 1;
    ui.toast(`BEFEHL: ${ORDER_LABEL[o.kind]} (${Math.round(o.until - ctx.ai.S.time)} s)`, '#6fb6ff');
    play('order_radio');
    return true;
  };
  C.update = (dt) => {
    if (C.cd > 0) C.cd -= dt;
    const n = ctx.input.state.order;
    if (n > 0) C.issue(ORDER_KINDS[n]);
    const left = ctx.ai && ctx.ai.S.orders ? ctx.ai.S.orders.secondsLeft(ctx.player.team) : 0;
    ui.chipPart('order', left > 0 && C.last ? `${ORDER_LABEL[C.last.kind]} ${Math.ceil(left)} s` : '');
  };
  return C;
}
