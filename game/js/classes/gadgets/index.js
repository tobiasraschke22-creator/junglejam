// Gadget system of the player (docs/archiv 17, E2): trigger (key H / touch tap), switch (key J / long press), cooldown, HUD, level gate.
// Created by classes/index.js (K = its internals) and reachable as ctx.classes.gadgets. The effects come in E3 (registry.registerUse).
import { createCooldowns } from './cooldown.js';
import { createGadgetView } from './view.js';
import { gadgetById, gate, activeGadget, shownGadget, nextGadget, unlockedOf, REASON_TEXT } from './registry.js';
import { setGadgetChoice } from '../../progress.js';
import { codeLabel } from '../../input/bindings.js';
import { installFx } from './fx-index.js';

export function createGadgets(K) {
  const ctx = K.ctx;
  const cd = createCooldowns(() => ctx.time);
  const fx = installFx(ctx);                                           // E3: effects of the 12 gadgets (fx-<id>.js)
  const view = createGadgetView();
  const toast = (t) => { if (K.ui) K.ui.toast(t); };
  const classOf = (pl) => (pl && pl.classId) || K.pending;
  const hidden = () => ctx.match.over || document.getElementById('hud')?.classList.contains('hidden') || document.getElementById('cls-start')?.classList.contains('on');
  const netOn = () => !!(ctx.net && ctx.net.active);

  // a new life starts without cooldowns
  ctx.events.on('spawn', ({ actor }) => { if (actor) cd.clear(actor); });

  /** Use gadget `id` for `actor` (default: the player). Returns { ok, reason } (reason: none|dead|vehicle|wrongClass|locked|net|cooldown|failed). */
  function tryUse(id, actor = ctx.player) {
    const g = gadgetById(id);
    if (!g || !actor) return { ok: false, reason: 'none' };
    if (!actor.alive) return { ok: false, reason: 'dead' };
    if (actor.vehicle) return { ok: false, reason: 'vehicle' };
    if (g.cls !== classOf(actor)) return { ok: false, reason: 'wrongClass' };
    if (actor.isPlayer && !gate.check(id)) return { ok: false, reason: 'locked' };   // bots are not level-gated
    if (g.def.netLocked && netOn()) return { ok: false, reason: 'net' };            // Netz: gesperrt bis Host-Autorität (Plan 17.3)
    if (g.recall(ctx, actor)) return { ok: true, reason: '' };                       // remote detonation: no cooldown
    if (!cd.ready(actor, id)) return { ok: false, reason: 'cooldown' };
    if (!g.use(ctx, actor)) return { ok: false, reason: 'failed' };
    cd.start(actor, id, g.cooldown);
    return { ok: true, reason: '' };
  }

  /** Switch the player's gadget to the next unlocked one of the class. Returns the new id or null. */
  function cycle() {
    const cls = classOf(ctx.player), nx = nextGadget(cls);
    if (!nx) { toast(unlockedOf(cls).length ? 'KEIN WEITERES GADGET FREIGESCHALTET' : 'NOCH KEIN GADGET FREIGESCHALTET'); return null; }
    setGadgetChoice(cls, nx);
    toast(`GADGET: ${gadgetById(nx).name.toUpperCase()}`);
    return nx;
  }

  /** What the HUD shows for the player right now (null = nothing). */
  function info() {
    const pl = ctx.player;
    if (!pl || !pl.alive || pl.vehicle) return null;
    const g = shownGadget(classOf(pl));
    if (!g) return null;
    const keys = ctx.settings && ctx.settings.keys, keyLabel = keys && keys.gadget ? codeLabel(keys.gadget) : '–';
    const locked = !gate.check(g.id), remain = locked ? 0 : cd.remaining(pl, g.id);
    return { id: g.id, name: g.name, level: g.level, keyLabel, kind: locked ? 'locked' : remain > 0 ? 'cd' : 'ready', remain, locked };
  }

  const api = {
    tryUse, cycle, info, cooldown: cd,
    smokeBlocks: fx.smokeBlocks, beaconSpawn: fx.beaconSpawn, drawMinimap: fx.drawMinimap,
    /** Active gadget id of the player's class (null = none unlocked). */
    active: () => activeGadget(classOf(ctx.player)),
    update(dt) {
      fx.update(dt);
      const pl = ctx.player, inp = ctx.input && ctx.input.state;
      if (pl && inp && pl.alive && !pl.vehicle && !ctx.match.over) {
        if (inp.gadgetNext) cycle();
        if (inp.gadget) {
          const g = shownGadget(classOf(pl)), r = g ? tryUse(g.id) : { ok: false, reason: 'none' };
          if (!r.ok && REASON_TEXT[r.reason]) toast(REASON_TEXT[r.reason](g));
        }
      }
      view.update(hidden() ? null : info());
    },
  };
  return api;
}
