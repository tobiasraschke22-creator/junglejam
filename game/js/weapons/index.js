// Weapon system: player weapon handling (fire, aim, scope, reload, switch, grenades), shared
// bullet / grenade / explosion API for bots, first-person viewmodel and combat effects.
import * as THREE from 'three';
import { WEAPONS } from '../config.js';
import { createEffects } from './effects.js';
import { createBallistics } from './ballistics.js';
import { createGrenades } from './grenades.js';
import { createViewmodel } from './viewmodel.js';
import { createScope } from './scope.js';
import { createMelee } from './melee.js';
import { createRockets } from './rocket.js';
import { createArtillery } from './artillery.js';
import { createFlashlight } from './flashlight.js';
import { createAttachments } from './attachments.js';
import { ORDER, DEFAULT_LOADOUT, BASE_FOV, TACTICAL_RELOAD, clamp } from './player-consts.js';
import { createPlayerUpdate } from './player-update.js';
import { createSlow } from './slow.js';
import { createLockon } from './lockon.js';
import { createRecoil } from './recoil.js';
import { createMortar } from './mortar.js';

const _fr = new THREE.Vector3();

export function createWeapons(ctx) {
  const fx = createEffects(ctx);
  const attach = createAttachments();     // attachment values per weapon (attachments.js), refreshed at every spawn
  const vm = createViewmodel(ctx, attach);
  const scope = createScope();
  const slow = createSlow(ctx);
  const ballistics = createBallistics(ctx, fx, slow);
  const gren = createGrenades(ctx, fx, vm.materials);
  const melee = createMelee(ctx, fx);
  const rockets = createRockets(ctx, fx, vm.materials, gren.explode);
  const play = (name, pos, opts) => { if (ctx.audio) ctx.audio.play(name, pos, opts); };
  const flash = createFlashlight(ctx);
  const lock = createLockon(ctx, play), recoil = createRecoil();
  const art = createArtillery(ctx, fx, gren.explode, play);
  const mortar = createMortar(ctx, fx, vm.materials, gren.explode, play);   // Feldmörser (mortar.js)

  const ammo = {};
  const refill = () => {
    const rk = ctx.settings.realism === 'tactical' ? 0.6 : 1;
    for (const id of ORDER) ammo[id] = { mag: attach.stats(id).mag, reserve: Math.round(WEAPONS[id].reserve * rk) };
  };
  refill();

  const loadout = DEFAULT_LOADOUT.slice();   // weapon ids of the player's class, index = slot - 1 (live value: W.loadout)
  const st = {
    id: 'rifle', cd: 0, prevFire: false, queuedT: 0, emptyClicked: false, autoReload: 0,
    reloading: false, rt: 0, rdur: 2, reloadEmpty: true, inspectT: -1,
    swPhase: 0, sw: 0, swTo: 'rifle', lower: 0,
    aimT: 0, scopeA: 0, spread: 0.02, heat: 0, punch: 0, sinceShot: 9,
    pending: 0, debt: 0, throwT: -1, throwDone: false, meleeT: -1, meleeDone: false, meleeCd: 0, meleeReq: false,
    burstLeft: 0, sprintT: 0, useT: -1, useP: -1, prevUse: false, fov: BASE_FOV, shade: 1, shadeT: 0, time: 0, lastAlive: false,
  };
  const muzzleW = new THREE.Vector3();
  // shared state for player-update.js / player-actions.js (W.loadout changes with the class at every spawn)
  const W = { ctx, st, ammo, fx, vm, attach, scope, gren, melee, rockets, art, flash, ballistics, play, muzzleW, loadout, slow, lock, recoil, mortar, startRaise, startSwitch, startReload };

  function startRaise() { st.swPhase = 2; st.sw = 0; st.lower = 1; }

  function onSpawn(pl) {
    attach.refresh();
    refill();
    const lo = ctx.classes && ctx.classes.loadout && ctx.classes.loadout();
    W.loadout = lo && lo.length ? lo.filter((id) => WEAPONS[id]) : DEFAULT_LOADOUT.slice();
    st.id = W.loadout[0]; vm.setWeapon(st.id);
    pl.weapon = st.id;
    st.cd = 0.25; st.reloading = false; st.burstLeft = 0; lock.reset(); recoil.reset(); st.throwT = -1; st.meleeT = -1; st.meleeCd = 0; st.aimT = 0; st.pending = 0; st.debt = 0;
    startRaise();
  }
  // V = explicit knife swing (desktop), only while a round is running
  window.addEventListener('keydown', (e) => {
    const is = (a) => !!ctx.input && ctx.input.keyIs(e, a);
    if (is('slot4') && !e.repeat && !ctx.paused && ctx.input && ctx.player && ctx.player.alive) { ctx.input.state.slot = 4; return; }
    if (is('inspect') && !e.repeat && !ctx.paused && ctx.player && ctx.player.alive && !(ctx.match && ctx.match.over)) { st.inspectReq = true; return; }
    if (!is('melee') || e.repeat || ctx.paused || (ctx.match && ctx.match.over)) return;
    if (ctx.player && ctx.player.alive) st.meleeReq = true;
  });
  ctx.events.on('spawn', (e) => { if (e.actor && e.actor.isPlayer) onSpawn(e.actor); });

  function startSwitch(to) {
    if (to === st.id || !WEAPONS[to] || st.swPhase === 1 || st.throwT >= 0 || st.meleeT >= 0) return;
    st.reloading = false;
    st.swTo = to; st.swPhase = 1; st.sw = 0;
    play('switch');
  }

  function startReload(pl) {
    const w = attach.stats(st.id), a = ammo[st.id];
    if (st.reloading || st.swPhase || st.throwT >= 0 || st.meleeT >= 0 || a.mag >= w.mag || a.reserve <= 0) return;
    st.reloading = true; st.rt = 0; st.inspectT = -1;
    st.reloadEmpty = a.mag <= 0;
    const magFed = !w.bolt && !w.projectile && st.id !== 'sniper' && st.id !== 'shotgun';
    st.rdur = w.reload * (magFed && !st.reloadEmpty ? TACTICAL_RELOAD : 1);
    play('reload', null, { scale: st.rdur / 2.2 });
    void pl;
  }

  const sandbox = !!(ctx.settings && ctx.settings.mode === 'sandbox');
  const update = createPlayerUpdate(W);

  return {
    update,
    get flashlightOn() { return flash.on; },
    fireBullet: ballistics.fireBullet,
    throwGrenade: gren.throwGrenade,
    /** Launch the same rocket as the player's RPG for any shooter; the caller handles ammo. */
    get fx() { return fx; },
    /** Weapon ids the player can currently carry (class loadout). */
    get loadout() { return W.loadout; },
    /** Weapon attachments: stats(id) = effective values, choice(id), refresh() (see attachments.js). */
    attach,
    /** Ammo state of the player's weapons ({ id: { mag, reserve } }) for class abilities / HUD. */
    ammo,
    /** Field mortar (mortar.js): state for the tactical map (ui/mortar-map.js): check / setTarget / ready / position / target. */
    mortar,
    /** Earned artillery strike state for the HUD. */
    special() { return art.info(); },
    fireRocket(shooter, origin, dir, id, target) { _fr.copy(dir).normalize(); rockets.launch(shooter, origin, _fr, id, target || null); },   // target: guided missiles (jet)
    /** Flares (flares.js): release(aircraft), decoyFor(missile, target), list. */
    flares: rockets.flares,
    explode: gren.explode,
    /** Fill every weapon to a full magazine and full reserve (supply crate, kill-streak reward). True if anything was missing. */
    refillAmmo() {
      const rk = ctx.settings.realism === 'tactical' ? 0.6 : 1;
      let missing = false, curMissing = false;
      for (const id of ORDER) {
        const mag = attach.stats(id).mag, res = Math.round(WEAPONS[id].reserve * rk), a = ammo[id];
        if (a.mag < mag || a.reserve < res) { missing = true; if (id === st.id) curMissing = true; }
        a.mag = mag; a.reserve = Math.max(a.reserve, res);
      }
      if (curMissing) st.reloading = false;
      return missing;
    },
    hudInfo() {
      const w = attach.stats(st.id), a = ammo[st.id];
      const pl = ctx.player;
      return {
        weaponId: st.id, name: w.name, ammo: a.mag, mag: w.mag, reserve: sandbox ? Infinity : a.reserve,
        reloading: st.reloading, reloadProgress: st.reloading ? clamp(st.rt / st.rdur, 0, 1) : 0,
        grenades: pl ? pl.grenades : 0, scoped: !!w.scope && st.aimT > 0.93, aiming: st.aimT > 0.5, spread: st.spread, noCross: mortar.hideView(),
      };
    },
    /** Test / debug access. */
    debug: { st, ammo, vm, fx, gren, slow, lock, rockets, setWeapon(id) { st.id = id; vm.setWeapon(id); if (ctx.player) ctx.player.weapon = id; st.swPhase = 0; st.lower = 0; } },
  };
}
