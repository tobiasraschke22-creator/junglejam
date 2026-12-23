// Player weapon handling, per frame: switching, knife, grenade, inspect, reload, aim / scope, fire, spread, recoil,
// camera offsets and the viewmodel pose. Created by createWeapons (index.js).
import { WEAPONS, GRENADE, PLAYER } from '../config.js';
import { ORDER, BASE_FOV, aimFovAt, lookScaleFor, THROW_TIME, THROW_RELEASE, INSPECT_TIME, MELEE_TIME, MELEE_HIT, MELEE_CD, ease, clamp } from './player-consts.js';
import { createActions } from './player-actions.js';

/** W: shared weapon state from createWeapons (index.js). Returns update(dt). */
export function createPlayerUpdate(W) {
  const { ctx, st, ammo, fx, vm, attach, scope, gren, melee, rockets, art, flash, play, muzzleW, startRaise, startSwitch, startReload, slow, lock, mortar } = W;
  const { shoot, shadeUpdate, throwNow } = createActions(W);
  const sandbox = !!(ctx.settings && ctx.settings.mode === 'sandbox');
  let gTimer = 0;
  function update(dt) {
    st.time += dt;
    const pl = ctx.player;
    const inp = ctx.input && ctx.input.state;
    // world effects always run
    gren.update(dt);
    rockets.update(dt);
    mortar.world(dt, W);
    slow.update();
    art.update(dt);
    fx.update(dt);
    if (!pl || !inp) return;
    const cam = ctx.camera;
    if (sandbox) {
      // sandbox: endless ammo, grenades come back after 3 s
      for (const id of ORDER) if (ammo[id].reserve < WEAPONS[id].reserve) ammo[id].reserve = WEAPONS[id].reserve;
      if (pl.grenades < GRENADE.count) { gTimer += dt; if (gTimer >= 3) { pl.grenades = GRENADE.count; gTimer = 0; } } else gTimer = 0;
    }

    if (pl.vehicle && pl.alive) {
      // driving: no weapon, no scope, normal field of view; the vehicle system owns the camera
      if (st.driving !== true) {
        st.driving = true; lock.reset(); st.reloading = false; st.throwT = -1; st.meleeT = -1; st.aimT = 0; st.swPhase = 0; st.lower = 0;
        pl.moveSpeedMul = 1; scope.set(0); vm.setHidden(true);
        if (Math.abs(cam.fov - BASE_FOV) > 0.01) { cam.fov = BASE_FOV; cam.updateProjectionMatrix(); }
        st.fov = BASE_FOV; st.prevFire = false; st.queuedT=0; pl.lookScale = 1;
      }
      return;
    }
    if (st.driving) { st.driving = false; vm.setHidden(false); startRaise(); }
    if (!pl.alive) {
      if (st.lastAlive) {
        st.lastAlive = false; lock.reset(); st.reloading = false; st.throwT = -1; st.meleeT = -1; st.meleeReq = false; st.aimT = 0; st.swPhase = 0; st.lower = 0;
        pl.moveSpeedMul = 1; scope.set(0); vm.setHidden(true); pl.lookScale = 1;
        if (Math.abs(cam.fov - BASE_FOV) > 0.01) { cam.fov = BASE_FOV; cam.updateProjectionMatrix(); }
      }
      gren.applyShake(dt, cam);
      return;
    }
    if (!st.lastAlive) { st.lastAlive = true; vm.setHidden(false); }

    const w = attach.stats(st.id), a = ammo[st.id];
    st.sinceShot += dt;
    st.cd -= dt;
    pl.weapon = st.id;

    // --- weapon switching
    if (inp.slot > 0) { const id = W.loadout[inp.slot - 1]; if (id) startSwitch(id); }
    if (inp.nextWeapon) startSwitch(W.loadout[(W.loadout.indexOf(st.id) + 1) % W.loadout.length]);
    if (st.swPhase === 1) {
      st.sw += dt / (0.17 * (pl.gadgetDrawMul || 1)); st.lower = ease(Math.min(1, st.sw));
      if (st.sw >= 1) { st.id = st.swTo; vm.setWeapon(st.id); pl.weapon = st.id; st.swPhase = 2; st.sw = 0; st.cd = Math.max(st.cd, 0.1); st.inspectT = -1; }
    } else if (st.swPhase === 2) {
      st.sw += dt / (0.32 * (pl.gadgetDrawMul || 1)); st.lower = 1 - ease(Math.min(1, st.sw));
      if (st.sw >= 1) { st.swPhase = 0; st.lower = 0; }
    }
    // --- contextual knife: fire with an enemy in reach slashes instead of shooting; V always swings
    st.meleeCd -= dt;
    const meleeKey = st.meleeReq; st.meleeReq = false;
    if (st.meleeT < 0 && st.meleeCd <= 0 && st.swPhase !== 1 && st.throwT < 0 && !ctx.match.over
        && (meleeKey || (inp.fire && !w.projectile && !w.beam && melee.find(pl)))) {
      st.meleeT = 0; st.meleeDone = false; st.meleeCd = MELEE_CD; st.reloading = false; st.queuedT = 0;
      st.cd = Math.max(st.cd, 0.25);
      play('knife_swoosh', null, { delay: 0.08 });
    }
    if (st.meleeT >= 0) {
      st.meleeT += dt;
      if (!st.meleeDone && st.meleeT >= MELEE_HIT) { st.meleeDone = true; melee.strike(pl); }
      if (st.meleeT >= MELEE_TIME) st.meleeT = -1;
    }
    const artBusy = art.handleInput(pl, inp);
    // fire held with an enemy still in reach: wait for the next slash instead of point-blank shooting
    const meleeWait = inp.fire && !w.beam && st.meleeCd > 0 && st.meleeT < 0 && !!melee.find(pl);
    const busy = st.swPhase !== 0 || st.throwT >= 0 || st.meleeT >= 0 || meleeWait || artBusy;

    // --- grenade
    if (inp.grenade && pl.grenades > 0 && !busy) {
      st.throwT = 0; st.throwDone = false; st.reloading = false;
    }
    if (st.throwT >= 0) {
      st.throwT += dt;
      if (!st.throwDone && st.throwT >= THROW_RELEASE) { st.throwDone = true; throwNow(pl); }
      if (st.throwT >= THROW_TIME) st.throwT = -1;
    }

    // --- inspect (key I, desktop): only while idle; any action cancels it smoothly
    const idle = !busy && !st.reloading && !pl.sprinting && !inp.fire && !inp.aim && !inp.reload && !inp.grenade && ctx.input;
    if (st.inspectReq) { st.inspectReq = false; if (idle && st.inspectT < 0 && !pl.vehicle) st.inspectT = 0; else st.inspectT = -1; }
    if (st.inspectT >= 0) {
      st.inspectT += dt;
      if (!idle || inp.slot > 0 || inp.nextWeapon || st.inspectT >= INSPECT_TIME) st.inspectT = -1;
    }

    // --- reload
    if (inp.reload) startReload(pl);
    if (st.autoReload > 0) { st.autoReload -= dt; if (st.autoReload <= 0) startReload(pl); }
    if (st.reloading) {
      st.rt += dt;
      if (st.rt >= st.rdur) {
        const take = Math.min(w.mag - a.mag, a.reserve);
        a.mag += take; a.reserve -= take;
        st.reloading = false;
      }
    }

    // --- aim
    const canAim = !st.reloading && st.swPhase === 0 && st.throwT < 0 && st.meleeT < 0 && !pl.sprinting;
    const real = ctx.settings.realism === 'tactical';
    const aimTime = (w.scope ? 0.22 : 0.15) * (w.adsTime || 1) * (real ? 1.6 : 1);
    st.aimT = clamp(st.aimT + ((inp.aim && canAim && !w.mortar) ? dt / aimTime : -dt / (aimTime * 0.8)), 0, 1);
    const aimEase = ease(st.aimT);
    pl.moveSpeedMul = (w.moveMul || 1) * (1 - 0.45 * aimEase) * (pl.dartSlow || 1);
    lock.update(dt, pl, w, aimEase);
    const fov = aimFovAt(w.aimFov, aimEase);
    const punch = W.recoil.step(dt, document.documentElement.classList.contains('steady-view'));
    if (Math.abs(fov - st.fov) > 0.02 || punch.fov !== st.punch) { st.fov = fov; st.punch = punch.fov; cam.fov = st.fov + punch.fov; cam.updateProjectionMatrix(); }
    pl.lookScale = lookScaleFor(st.fov);   // player.js scales mouse look with it next frame
    const scoped = !!w.scope && st.aimT > 0.93;
    mortar.player(dt, W, w, inp);   // field mortar: place / target / fire / chase camera (mortar.js); only acts while it is the current weapon

    // --- fire
    const fireEdge = inp.fire && !st.prevFire;
    st.prevFire = inp.fire;
    // A tap belongs to the current playable state only. Don't carry it through a switch.
    if (busy || st.reloading || ctx.match.over || w.mortar) st.queuedT=0;
    else if (fireEdge) { st.queuedT=0.12; st.emptyClicked=false; }
    else st.queuedT=Math.max(0,(st.queuedT||0)-dt);
    if (w.burst && fireEdge && st.burstLeft <= 0 && st.cd <= 0.05 && !busy && !st.reloading) st.burstLeft = Math.min(w.burst.shots, a.mag);   // burst rifle: one pull = one burst
    if (!w.burst || busy || st.reloading) st.burstLeft = 0;
    const wantFire = w.mortar ? false : w.burst ? st.burstLeft > 0 : w.auto ? (inp.fire || st.queuedT > 0) : st.queuedT > 0;
    let shots = 0;
    while (wantFire && st.cd <= 0 && !busy && !st.reloading && !ctx.match.over && shots < 2) {
      if (a.mag <= 0) {
        if (!st.emptyClicked) { st.emptyClicked = true; play('empty'); }
        if (a.reserve > 0) startReload(pl);
        st.queuedT = 0;
        break;
      }
      shoot(pl, aimEase);
      st.cd += 60 / w.rpm;
      if (w.burst && --st.burstLeft <= 0) st.cd += w.burst.pause;
      if (st.cd < -0.05) st.cd = 0;
      shots++;
      st.queuedT = 0;
      if (!w.auto || w.burst || !inp.fire) break;
    }
    if (st.cd < -0.1) st.cd = -0.1;

    // --- spread
    const speed = Math.hypot(pl.velocity.x, pl.velocity.z);
    const moveF = pl.onGround ? Math.min(1, speed / PLAYER.walkSpeed) : 1;
    const base = w.spread + (w.spreadAim - w.spread) * aimEase;
    const mov = moveF * (w.spreadMove - w.spread) * (1 - 0.7 * aimEase) * (real ? 1.6 : 1);
    const target = (base + mov) * (pl.lying ? 0.45 : pl.crouching ? 0.7 : 1) + st.heat;
    st.spread += (target - st.spread) * Math.min(1, dt * 14);
    st.heat *= Math.exp(-dt * 7);

    // --- recoil: apply smoothly, recover afterwards
    if (st.pending > 0) {
      const k = st.pending * (1 - Math.exp(-dt * 26));
      st.pending -= k; st.debt += k;
      pl.pitch = clamp(pl.pitch + k, -1.45, 1.45);
    }
    if (st.sinceShot > 0.09 && st.debt > 0) {
      const rec = st.debt * (1 - Math.exp(-dt * 5.5));
      st.debt -= rec;
      pl.pitch = clamp(pl.pitch - rec, -1.45, 1.45);
    }
    cam.rotation.set(pl.pitch, pl.yaw, punch.roll, 'YXZ');

    // --- camera offsets: scope breathing, explosion shake
    if (scoped) {
      const t = st.time, k = pl.lying ? 0.3 : 1;                 // liegend ruhiger
      cam.rotation.x += (Math.sin(t * 1.3) * 0.0006 + Math.sin(t * 3.1) * 0.0002) * k;
      cam.rotation.y += Math.cos(t * 1.1) * 0.0007 * k;
    }
    gren.applyShake(dt, cam);

    // --- viewmodel (use-key reach: starts on the key edge, runs 0.45 s)
    if (inp.use && !st.prevUse) st.useT = 0;
    st.prevUse = inp.use;
    if (st.useT >= 0) { st.useT += dt; if (st.useT > 0.45) st.useT = -1; }
    st.useP = st.useT >= 0 ? st.useT / 0.45 : -1;
    st.sprintT += ((pl.sprinting && pl.moving && st.sinceShot > 0.3 ? 1 : 0) - st.sprintT) * -Math.expm1(-dt * (pl.sprinting ? 8 : 13));
    vm.setHidden(scoped || mortar.hideView());
    flash.update(dt, scoped);
    scope.set(scoped ? 1 : 0);
    shadeUpdate(dt, pl);
    vm.update(dt, {
      aimT: st.aimT, sprintT: st.sprintT, reloadP: st.reloading ? clamp(st.rt / st.rdur, 0, 1) : -1, reloadEmpty: st.reloadEmpty,
      inspectP: st.inspectT >= 0 ? st.inspectT / INSPECT_TIME : -1, swPhase: st.swPhase,
      strafe: clamp((pl.velocity.x * Math.cos(pl.yaw) - pl.velocity.z * Math.sin(pl.yaw)) / PLAYER.walkSpeed, -1, 1),
      lower: st.lower, throwP: st.throwT >= 0 ? st.throwT / THROW_TIME : -1, meleeP: st.meleeT >= 0 ? st.meleeT / MELEE_TIME : -1,
      lookX: inp.lookX, lookY: inp.lookY, bobT: pl.bobTime, bobAmt: pl.bobAmount,
      onGround: pl.onGround, vy: pl.velocity.y, landKick: pl.landKick,
      grab: clamp(pl.ledgeT / 0.3, 0, 1), exert: pl.exertion, reviving: ctx.classes?.revivingNow?.() || false, useP: st.useP,
      loaded: a.mag > 0 || (st.reloading && st.rt / st.rdur > 0.6),
      aspect: cam.aspect, fov: st.fov,
    });
    cam.updateMatrixWorld(true);
    vm.muzzleWorld(muzzleW);
    mortar.camera(dt, W);   // chase camera of the field mortar overrides the view while it runs
  }

  return update;
}
