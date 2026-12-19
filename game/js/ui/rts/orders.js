// RTS-Draufsicht: Befehle an die ausgewählten Bots. Bewegen und Halten laufen als Deckungs-Befehl (hinlaufen, dort bleiben),
// Angriff als Angriffs-Befehl (auf Stützpunkte: bleiben, bis er uns gehört), Sammeln als Sammeln-Befehl. Jeder Bot bekommt einen eigenen
// Befehl über ai/orders.js `issueBots` (geht vor Trupp- und Team-Befehlen, danach planen die Bots wieder eigene Ziele).
// Nur der Kommandant befiehlt (frontline.squads.commanderOf === Spieler).
import { ORDER_LABEL } from '../../ai/orders.js';
import { SUPPORT_LABEL } from '../../gameplay/frontline-support.js';

export const TOOLS = [
  { id: 'move', label: 'BEWEGEN', key: 'B', kind: 'cover' },
  { id: 'attack', label: 'ANGRIFF', key: 'V', kind: 'attack' },
  { id: 'hold', label: 'HALTEN', key: 'H', kind: 'cover' },
  { id: 'rally', label: 'SAMMELN', key: 'K', kind: 'rally' },
];
const TIME = { hold: 240, base: 45 };

export function createRtsOrders(ctx, sel, say) {
  const fl = ctx.match.frontline;
  const O = () => ctx.ai && ctx.ai.S.orders;
  const team = () => (ctx.player ? ctx.player.team : 'A');
  const isCmdr = () => !!ctx.player && !(ctx.net && ctx.net.active) && fl.squads.commanderOf(team()) === ctx.player;

  const postNear = (pt, r = 28) => {
    let best = null, bd = r;
    for (const p of fl.posts) { const d = Math.hypot(p.x - pt.x, p.z - pt.z); if (d < bd) { bd = d; best = p; } }
    return best;
  };
  const enemyNear = (pt, r = 12) => {
    const t = team();
    for (const a of ctx.match.actors) {
      if (!a.alive || a.team === t || !(a.spottedUntil > ctx.time && a.spottedBy === t)) continue;
      if (Math.hypot(a.position.x - pt.x, a.position.z - pt.z) < r) return a;
    }
    return null;
  };
  /** Was bedeutet ein Rechtsklick/Tippen auf diesen Punkt? -> { tool: id, post } */
  const smart = (pt) => {
    const post = postNear(pt);
    if (post) return { tool: post.owner === team() ? 'move' : 'attack', post };
    return { tool: enemyNear(pt) ? 'attack' : 'move', post: null };
  };

  const api = {
    TOOLS, isCmdr, smart, postNear,
    /** Befehl `toolId` für die Auswahl: auf den Punkt `pt` (Halten: jeder Bot an seiner Stelle). Gibt die Zahl der Bots zurück. */
    issue(toolId, pt, post) {
      const bots = sel.list, T = TOOLS.find((t) => t.id === toolId), o = O();
      if (!T || !o) return 0;
      if (!isCmdr()) { say('NUR DER KOMMANDANT BEFIEHLT', true); return 0; }
      if (!bots.length) { say('ERST BOTS AUSWÄHLEN', true); return 0; }
      const c = sel.centroid(), travel = pt && c ? Math.hypot(pt.x - c.x, pt.z - c.z) / 3.5 : 0;
      const time = toolId === 'hold' ? TIME.hold : Math.min(420, travel + TIME.base + (toolId === 'move' ? 20 : toolId === 'attack' ? 45 : 0));
      const opts = { time, commander: ctx.player, post: post || null, label: T.label };
      if (toolId === 'hold') opts.targetOf = (b) => b.position; else opts.target = pt;
      const n = o.issueBots(bots, T.kind, opts);
      if (!n) { say('BOTS IN FAHRZEUGEN ODER SCHARFSCHÜTZEN FOLGEN NICHT', true); return 0; }
      say(`${n} BOT${n === 1 ? '' : 'S'}: ${T.label}${post ? ' · ' + (post.name || post.id) : ''}`);
      return n;
    },
    /** Rechtsklick / Tippen: Befehl je nach Ziel. */
    issueSmart(pt) { const s = smart(pt); return api.issue(s.tool, pt, s.post); },
    cancel() {
      const o = O(), bots = sel.list;
      if (!o || !bots.length) return say('ERST BOTS AUSWÄHLEN', true);
      if (!isCmdr()) return say('NUR DER KOMMANDANT BEFIEHLT', true);
      o.cancelBots(bots); say(`${bots.length} BOTS: BEFEHL AUFGEHOBEN`);
    },
    /** Unterstützung (Artillerie / Rauch / Versorgung) auf einen Punkt. */
    support(kind, pt) {
      if (!isCmdr()) return say('NUR DER KOMMANDANT RUFT UNTERSTÜTZUNG', true);
      const left = fl.support.left(team());
      if (left > 0) return say(`UNTERSTÜTZUNG IN ${Math.floor(left / 60)}:${String(Math.ceil(left) % 60).padStart(2, '0')}`, true);
      if (fl.command.playerSupport(kind, pt)) say(`${SUPPORT_LABEL[kind]} ANGEFORDERT`); else say('UNTERSTÜTZUNG NICHT MÖGLICH', true);
    },
    label(b) { const o = b.rtsOrder; return o ? ORDER_LABEL[o.kind] : ''; },
  };
  return api;
}
