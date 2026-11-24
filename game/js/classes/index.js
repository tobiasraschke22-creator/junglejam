// Class system: Sturm / Sanitäter / Pionier / Aufklärer. Player picks on start and in the respawn countdown;
// bots pick on every spawn. Hooks: weapons (loadout), ai (assignBot / botStep), input (ability, useHeld), minimap, main.
import * as THREE from 'three';
import { CLASSES, CLASS_ORDER, REVIVE, REPAIR_RATE } from './defs.js';
import './audio-patch.js';
import { createRevive } from './revive.js';
import { createHeal } from './heal.js';
import { createEngineer, vehMax } from './engineer.js';
import { playerSpot } from './recon.js';
import { createBotDuty } from './botduty.js';
import { createClassUI } from './ui.js';
import { createGadgets } from './gadgets/index.js';
import { damagedTargetNear, mendTarget } from './gadgets/fx-common.js';
import { CLASS_KEY, PARAM, DEFAULTS, params } from '../settings.js';
import { addKill } from '../progress.js';
import { loadoutFor } from '../weapons/unlocks.js';

const _o = new THREE.Vector3(), _f = new THREE.Vector3(), _v = new THREE.Vector3();

export function createClasses(ctx) {
  let saved = null;
  try { saved = localStorage.getItem(CLASS_KEY); } catch (e) { /* storage unavailable */ }
  const first = [params.get(PARAM.cls), saved, DEFAULTS.cls].find((id) => id && CLASSES[id]);

  const K = {
    ctx, pending: first,                  // class of the next life
    prompt: null,                         // { text, progress } shown while holding use
    ab: { cd: 0, left: 0 },               // player ability state (cooldown, charges)
    reviveT: 0, engDown: 0, engRepair: false,
  };
  K.revive = createRevive(K);
  K.heal = createHeal(K);
  K.eng = createEngineer(K);
  const duty = createBotDuty(K);
  K.gadgets = createGadgets(K);
  let ui = null;
  const toast = (t) => { if (ui) ui.toast(t); };

  K.setPending = (id) => {
    if (!CLASSES[id]) return;
    K.pending = id;
    try { localStorage.setItem(CLASS_KEY, id); } catch (e) { /* ignore */ }
  };
  K.skipWait = () => {
    const pl = ctx.player;
    if (pl && !pl.alive && !ctx.match.over && pl.respawnTimer > 0.05) pl.respawnTimer = 0.05;
  };

  // The class is applied at spawn (this listener is registered before the weapon system's).
  ctx.events.on('spawn', ({ actor }) => {
    if (!actor || !actor.isPlayer) return;
    const def = CLASSES[K.pending];
    actor.classId = def.id;
    actor.grenades = def.grenades;
    K.ab.cd = 0; K.ab.left = def.ability ? def.ability.charges : 0;
    K.reviveT = 0; K.engDown = 0; K.prompt = null;
  });
  ctx.events.on('revive', ({ medic, target }) => {
    const pl = ctx.player;
    if (!pl) return;
    if (medic === pl) toast(`+${REVIVE.score} WIEDERBELEBT: ${target.name}`);
    else if (target === pl) toast(`WIEDERBELEBT VON ${medic ? medic.name.toUpperCase() : 'EINEM SANITÄTER'}`);
  });

  const loadoutOf = () => {
    const l = loadoutFor(ctx.player && ctx.player.classId ? ctx.player.classId : K.pending, ctx.settings && ctx.settings.mode);
    return ctx.net && ctx.net.active ? l.map((id) => (id === 'mortar' ? 'rpg' : id)) : l;   // Feldmörser: im Mehrspieler gesperrt (Flugobjekte nicht synchronisiert)
  };
  ctx.events.on('kill', ({ killer, victim }) => {   // player kills raise the level that unlocks weapons and attachments
    if (!killer || !killer.isPlayer || !victim || victim === killer || victim.team === killer.team) return;
    const up = addKill();
    if (up) toast(`STUFE ${up}: NEUE AUSRÜSTUNG FREIGESCHALTET`);
  });

  // ---------------------------------------------------------------- player abilities
  function useAbility(pl) {
    const def = CLASSES[pl.classId];
    if (!def || !def.ability) return;
    const ab = K.ab;
    if (ab.cd > 0 || ab.left <= 0) return;
    const cam = ctx.camera;
    if (pl.classId === 'medic') {
      cam.getWorldDirection(_f);
      _o.copy(cam.position).addScaledVector(_f, 0.5); _o.y -= 0.15;
      const h = ctx.physics.raycast(cam.position, _f, 0.6, { actors: false });
      if (h) _o.copy(h.point).addScaledVector(h.normal, 0.15);
      _v.copy(_f).multiplyScalar(11).add(new THREE.Vector3(pl.velocity.x * 0.4, 2.6, pl.velocity.z * 0.4));
      K.heal.throwPack(pl, _o, _v);
      ctx.audio && ctx.audio.play('switch');
    } else if (pl.classId === 'engineer') {
      if (!K.eng.placeMine(pl)) { toast('HIER GEHT KEINE MINE'); return; }
    } else if (pl.classId === 'recon') {
      const n = playerSpot(ctx, pl);
      if (n === 0) { toast('KEIN GEGNER IM BLICKFELD'); ab.cd = 1; return; }
      toast(n === 1 ? '1 GEGNER MARKIERT' : `${n} GEGNER MARKIERT`);
      ctx.audio && ctx.audio.play('hitmarker');
    }
    if (Number.isFinite(ab.left)) ab.left--;
    ab.cd = def.ability.cooldown;
  }

  /** Revive (medic) / repair (engineer) hold logic. Also swallows the use edge so no vehicle is entered by accident. */
  function holdDuty(pl, inp, dt) {
    K.prompt = null;
    if (pl.classId === 'medic') {
      const t = K.revive.nearest(pl, REVIVE.range, 0);
      if (!t) { K.reviveT = 0; return; }
      inp.use = false;
      if (inp.useHeld) {
        K.reviveT += dt;
        if (K.reviveT >= REVIVE.holdTime) { K.revive.revive(pl, t); K.reviveT = 0; return; }
      } else K.reviveT = 0;
      K.prompt = { text: `E HALTEN: ${t.name.toUpperCase()} WIEDERBELEBEN`, progress: K.reviveT / REVIVE.holdTime };
    } else if (pl.classId === 'engineer') {
      const v = K.eng.damagedVehicleNear(pl);
      if (!v) {
        const g = damagedTargetNear(pl);   // Wachturm (own team) is mended like a vehicle
        if (!g) { K.engDown = 0; K.engRepair = false; return; }
        if (inp.useHeld) { inp.use = false; mendTarget(g, REPAIR_RATE * dt); }
        K.prompt = { text: 'E HALTEN: WACHTURM REPARIEREN', progress: g.hp / g.maxHp };
        return;
      }
      if (inp.use) { K.engDown = 0.0001; inp.use = false; }            // a quick tap still enters (see below)
      if (K.engDown > 0) {
        if (inp.useHeld) { K.engDown += dt; if (K.engDown >= 0.3) K.engRepair = true; }
        else { if (K.engDown < 0.3) inp.use = true; K.engDown = 0; K.engRepair = false; }
      }
      if (K.engRepair && inp.useHeld) K.eng.repair(v, REPAIR_RATE * dt);
      const frac = v.hp / vehMax(v);
      K.prompt = { text: `${K.engRepair ? 'REPARATUR' : 'E HALTEN: REPARIEREN'}  ${Math.round(frac * 100)} %`, progress: frac };
    }
  }

  // ---------------------------------------------------------------- public API
  const api = {
    get pending() { return K.pending; },
    get playerClass() { return ctx.player && ctx.player.classId || K.pending; },
    defs: CLASSES, order: CLASS_ORDER, revive: K.revive, heal: K.heal, eng: K.eng,
    get ui() { return ui; },
    gadgets: K.gadgets,
    /** True while the player holds the revive key on a casualty (kneel + chest-press pose). */
    revivingNow: () => K.reviveT > 0,
    setPending: K.setPending,
    loadout: loadoutOf,
    assignBot: duty.assignBot,
    botStep: duty.botStep,
    /** Create the DOM (after the HUD exists). */
    mountUI() { if (!ui) { ui = createClassUI(K); K.ui = ui; } return ui; },
    /** Shows the selection screen and waits for the player's choice. In test mode it resolves at once. */
    async chooseFirst(auto) {
      this.mountUI();
      if (auto) return;
      await ui.pickFirst();
    },
    abilityInfo() {
      const pl = ctx.player, def = pl && CLASSES[pl.classId];
      if (!pl || !pl.alive || !def || !def.ability || pl.vehicle) return { show: false, ready: false, text: '', label: '' };
      const ab = K.ab, left = ab.left;
      const ready = ab.cd <= 0 && left > 0;
      const cnt = Number.isFinite(left) ? ` ×${left}` : '';
      return {
        show: true, ready, label: def.ability.label + cnt,
        text: `${def.ability.label}${cnt}${ab.cd > 0 ? '  ' + ab.cd.toFixed(1) + ' s' : left > 0 ? '' : '  leer'}`,
      };
    },
    drawMinimap(g, p, sc, rr) { if (ui) ui.drawMinimap(g, p, sc, rr); K.gadgets.drawMinimap(g, p, sc, rr); },   // + Bewegungsmelder
    update(dt) {
      const pl = ctx.player, inp = ctx.input && ctx.input.state;
      K.revive.update(dt); K.heal.update(dt); K.eng.update(dt);
      if (pl && inp) {
        if (K.ab.cd > 0) K.ab.cd = Math.max(0, K.ab.cd - dt);
        if (pl.alive && !pl.vehicle && !ctx.match.over) {
          if (inp.ability) useAbility(pl);
          holdDuty(pl, inp, dt);
        } else K.prompt = null;
      }
      K.gadgets.update(dt);
      if (!ctx.match.over) duty.update();
      if (ui) ui.update(dt);
    },
    debug: K,
  };
  K.abilityInfo = () => api.abilityInfo();
  return api;
}
