// Weapon system: player weapon handling (fire, aim, scope, reload, switch, grenades), shared
// bullet / grenade / explosion API for bots, first-person viewmodel and combat effects.
import * as THREE from 'three';
import { WEAPONS, GRENADE, PLAYER } from '../config.js';
import { createEffects } from './effects.js';
import { createBallistics } from './ballistics.js';
import { createGrenades } from './grenades.js';
import { createViewmodel } from './viewmodel.js';
import { createScope } from './scope.js';
import { createMelee } from './melee.js';
import { createRockets } from './rocket.js';
import { createArtillery } from './artillery.js';
import { createFlashlight } from './flashlight.js';

const ORDER = Object.keys(WEAPONS).filter((k) => !WEAPONS[k].vehicleOnly).sort((a, b) => WEAPONS[a].slot - WEAPONS[b].slot);
const DEFAULT_LOADOUT = ['rifle', 'sniper', 'pistol', 'rpg'];   // without the class system: keys 1-4
const BASE_FOV = 75;
const TAN_BASE = Math.tan((BASE_FOV * Math.PI) / 360);
const THROW_TIME = 0.75, THROW_RELEASE = 0.34;
const INSPECT_TIME = 2.6, TACTICAL_RELOAD = 0.72;   // tactical reload (round still chambered) is shorter
const MELEE_TIME = 0.45, MELEE_HIT = 0.2, MELEE_CD = 0.6;

const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _muzzle = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _sun = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _probe = new THREE.Vector3();
const _probe2 = new THREE.Vector3();
const _fr = new THREE.Vector3();

const ease = (t) => t * t * (3 - 2 * t);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createWeapons(ctx) {
  const fx = createEffects(ctx);
  const vm = createViewmodel(ctx);
  const scope = createScope();
  const ballistics = createBallistics(ctx, fx);
  const gren = createGrenades(ctx, fx, vm.materials);
  const melee = createMelee(ctx, fx);
  const rockets = createRockets(ctx, fx, vm.materials, gren.explode);
  const play = (name, pos, opts) => { if (ctx.audio) ctx.audio.play(name, pos, opts); };
  const flash = createFlashlight(ctx);
  const art = createArtillery(ctx, fx, gren.explode, play);

  const ammo = {};
  const refill = () => {
    const rk = ctx.settings.realism === 'tactical' ? 0.6 : 1;
    for (const id of ORDER) ammo[id] = { mag: WEAPONS[id].mag, reserve: Math.round(WEAPONS[id].reserve * rk) };
  };
  refill();

  let loadout = DEFAULT_LOADOUT.slice();   // weapon ids of the player's class, index = slot - 1
  const st = {
    id: 'rifle', cd: 0, prevFire: false, queuedT: 0, emptyClicked: false, autoReload: 0,
    reloading: false, rt: 0, rdur: 2, reloadEmpty: true, inspectT: -1,
    swPhase: 0, sw: 0, swTo: 'rifle', lower: 0,
    aimT: 0, scopeA: 0, spread: 0.02, heat: 0, sinceShot: 9,
    pending: 0, debt: 0, throwT: -1, throwDone: false, meleeT: -1, meleeDone: false, meleeCd: 0, meleeReq: false,
    sprintT: 0, fov: BASE_FOV, shade: 1, shadeT: 0, time: 0, lastAlive: false,
  };
  const muzzleW = new THREE.Vector3();

  function startRaise() { st.swPhase = 2; st.sw = 0; st.lower = 1; }

  function onSpawn(pl) {
    refill();
    const lo = ctx.classes && ctx.classes.loadout && ctx.classes.loadout();
    loadout = lo && lo.length ? lo.filter((id) => WEAPONS[id]) : DEFAULT_LOADOUT.slice();
    st.id = loadout[0]; vm.setWeapon(st.id);
    pl.weapon = st.id;
    st.cd = 0.25; st.reloading = false; st.throwT = -1; st.meleeT = -1; st.meleeCd = 0; st.aimT = 0; st.pending = 0; st.debt = 0;
    startRaise();
  }
  // V = explicit knife swing (desktop), only while a round is running
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Digit4' && !e.repeat && !ctx.paused && ctx.input && ctx.player && ctx.player.alive) { ctx.input.state.slot = 4; return; }
    if (e.code === 'KeyI' && !e.repeat && !ctx.paused && ctx.player && ctx.player.alive && !(ctx.match && ctx.match.over)) { st.inspectReq = true; return; }
    if (e.code !== 'KeyV' || e.repeat || ctx.paused || (ctx.match && ctx.match.over)) return;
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
    const w = WEAPONS[st.id], a = ammo[st.id];
    if (st.reloading || st.swPhase || st.throwT >= 0 || st.meleeT >= 0 || a.mag >= w.mag || a.reserve <= 0) return;
    st.reloading = true; st.rt = 0; st.inspectT = -1;
    st.reloadEmpty = a.mag <= 0;
    const magFed = st.id !== 'sniper' && st.id !== 'rpg';
    st.rdur = w.reload * (magFed && !st.reloadEmpty ? TACTICAL_RELOAD : 1);
    play('reload', null, { scale: st.rdur / 2.2 });
    void pl;
  }

  function shoot(pl, aimEase) {
    const w = WEAPONS[st.id], a = ammo[st.id];
    a.mag--;
    // direction: camera forward + random cone
    const cam = ctx.camera;
    _origin.copy(cam.position);
    _fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    _right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    _up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    const ang = st.spread * Math.sqrt(Math.random()), phi = Math.random() * 6.2832;
    _dir.copy(_fwd).addScaledVector(_right, Math.cos(phi) * ang).addScaledVector(_up, Math.sin(phi) * ang).normalize();
    if (st.id === 'rpg') {
      // rocket: leaves the tube ahead of the camera, backblast + strong shake
      _origin.addScaledVector(_fwd, 0.9).addScaledVector(_right, 0.08).addScaledVector(_up, -0.06);
      const h = ctx.physics.raycast(cam.position, _fwd, 0.95, { actors: false });
      if (h) _origin.copy(cam.position);
      rockets.launch(pl, _origin, _dir);
      fx.puff(_probe.copy(cam.position).addScaledVector(_fwd, -0.6).addScaledVector(_up, -0.1), _probe2.copy(_fwd).negate(), 9, 1.0);
      fx.puff(_probe.copy(_origin).addScaledVector(_fwd, 0.5), _fwd, 6, 0.7);
      gren.kick(0.7);
    } else {
      ballistics.fireBullet(pl, _origin, _dir, st.id, muzzleW);
    }
    ctx.events.emit('weaponFired', { weapon: st.id });

    vm.shot();
    fx.muzzleLight(_probe.copy(_origin).addScaledVector(_fwd, 1.1));
    // recoil: view kick (applied smoothly) + spread bloom
    const touchK = ctx.input && ctx.input.isTouch ? 0.7 : 1;   // touch players cannot pull recoil down as precisely
    const kick = w.recoil * (ctx.settings.realism === 'tactical' ? 1.4 : 1) * (0.75 + Math.random() * 0.35) * (1 - 0.35 * aimEase) * touchK;
    st.pending += kick;
    pl.yaw += (Math.random() - 0.5) * w.recoil * 0.55 * touchK;
    st.heat = Math.min(w.spread * 2.5, st.heat + w.spread * 0.4);
    st.sinceShot = 0;
    if (a.mag <= 0 && a.reserve > 0) st.autoReload = 0.35;
  }

  function shadeUpdate(dt, pl) {
    st.shadeT -= dt;
    if (st.shadeT > 0) return;
    st.shadeT = 0.25;
    let target = 1;
    const sun = ctx.render && ctx.render.sun;
    if (sun) {
      _sun.copy(sun.position).sub(sun.target.position).normalize();
      pl.eyePosition(_eye);
      _probe.copy(_eye).addScaledVector(_sun, 40);
      if (!ctx.physics.lineOfSight(_eye, _probe)) target = 0.55;
    }
    st.shade += (target - st.shade) * 0.5;
    vm.setShade(st.shade);
  }

  function throwNow(pl) {
    const cam = ctx.camera;
    _fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    _right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    _origin.copy(cam.position).addScaledVector(_fwd, 0.5).addScaledVector(_right, 0.12);
    _origin.y -= 0.12;
    // do not spawn inside a wall
    const h = ctx.physics.raycast(cam.position, _fwd, 0.6, { actors: false });
    if (h) _origin.copy(h.point).addScaledVector(h.normal, 0.12);
    _vel.copy(_fwd).multiplyScalar(GRENADE.throwSpeed);
    _vel.y += 3.2;
    _vel.x += pl.velocity.x * 0.5; _vel.z += pl.velocity.z * 0.5;
    gren.throwGrenade(pl, _origin, _vel);
    pl.grenades = Math.max(0, pl.grenades - 1);
  }

  const sandbox = !!(ctx.settings && ctx.settings.mode === 'sandbox');
  let gTimer = 0;
  function update(dt) {
    st.time += dt;
    const pl = ctx.player;
    const inp = ctx.input && ctx.input.state;
    // world effects always run
    gren.update(dt);
    rockets.update(dt);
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
        st.driving = true; st.reloading = false; st.throwT = -1; st.meleeT = -1; st.aimT = 0; st.swPhase = 0; st.lower = 0;
        pl.moveSpeedMul = 1; scope.set(0); vm.setHidden(true);
        if (Math.abs(cam.fov - BASE_FOV) > 0.01) { cam.fov = BASE_FOV; cam.updateProjectionMatrix(); }
        st.fov = BASE_FOV; st.prevFire = false;
      }
      return;
    }
    if (st.driving) { st.driving = false; vm.setHidden(false); startRaise(); }
    if (!pl.alive) {
      if (st.lastAlive) {
        st.lastAlive = false; st.reloading = false; st.throwT = -1; st.meleeT = -1; st.meleeReq = false; st.aimT = 0; st.swPhase = 0; st.lower = 0;
        pl.moveSpeedMul = 1; scope.set(0); vm.setHidden(true);
        if (Math.abs(cam.fov - BASE_FOV) > 0.01) { cam.fov = BASE_FOV; cam.updateProjectionMatrix(); }
      }
      gren.applyShake(dt, cam);
      return;
    }
    if (!st.lastAlive) { st.lastAlive = true; vm.setHidden(false); }

    const w = WEAPONS[st.id], a = ammo[st.id];
    st.sinceShot += dt;
    st.cd -= dt;
    pl.weapon = st.id;

    // --- undo the extra look speed while zoomed (sensitivity scales with the field of view)
    const ls = Math.tan((st.fov * Math.PI) / 360) / TAN_BASE;
    if (Math.abs(ls - 1) > 0.001 && (inp.lookX || inp.lookY)) {
      pl.yaw += inp.lookX * (1 - ls);
      pl.pitch = clamp(pl.pitch - inp.lookY * (1 - ls), -1.45, 1.45);
      cam.rotation.set(pl.pitch, pl.yaw, pl.leanRoll || 0, 'YXZ');
    }

    // --- weapon switching
    if (inp.slot > 0) { const id = loadout[inp.slot - 1]; if (id) startSwitch(id); }
    if (inp.nextWeapon) startSwitch(loadout[(loadout.indexOf(st.id) + 1) % loadout.length]);
    if (st.swPhase === 1) {
      st.sw += dt / 0.17; st.lower = ease(Math.min(1, st.sw));
      if (st.sw >= 1) { st.id = st.swTo; vm.setWeapon(st.id); pl.weapon = st.id; st.swPhase = 2; st.sw = 0; st.cd = Math.max(st.cd, 0.1); st.inspectT = -1; }
    } else if (st.swPhase === 2) {
      st.sw += dt / 0.32; st.lower = 1 - ease(Math.min(1, st.sw));
      if (st.sw >= 1) { st.swPhase = 0; st.lower = 0; }
    }
    // --- contextual knife: fire with an enemy in reach slashes instead of shooting; V always swings
    st.meleeCd -= dt;
    const meleeKey = st.meleeReq; st.meleeReq = false;
    if (st.meleeT < 0 && st.meleeCd <= 0 && st.swPhase !== 1 && st.throwT < 0 && !ctx.match.over
        && (meleeKey || (inp.fire && st.id !== 'rpg' && melee.find(pl)))) {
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
    const meleeWait = inp.fire && st.meleeCd > 0 && st.meleeT < 0 && !!melee.find(pl);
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
    const idle = !busy && !st.reloading && !pl.sprinting && !inp.fire && !inp.aim && !inp.reload && !inp.grenade && ctx.input && !ctx.input.isTouch;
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
    const aimTime = (w.scope ? 0.22 : 0.15) * (real ? 1.6 : 1);
    st.aimT = clamp(st.aimT + ((inp.aim && canAim) ? dt / aimTime : -dt / (aimTime * 0.8)), 0, 1);
    const aimEase = ease(st.aimT);
    pl.moveSpeedMul = 1 - 0.45 * aimEase;
    const fov = BASE_FOV + (w.aimFov - BASE_FOV) * aimEase;
    if (Math.abs(fov - st.fov) > 0.02) { st.fov = fov; cam.fov = fov; cam.updateProjectionMatrix(); }
    const scoped = !!w.scope && st.aimT > 0.93;

    // --- fire
    const fireEdge = inp.fire && !st.prevFire;
    st.prevFire = inp.fire;
    if (fireEdge) { st.queuedT = 0.15; st.emptyClicked = false; }
    if (st.queuedT > 0) st.queuedT -= dt;
    const wantFire = w.auto ? inp.fire : st.queuedT > 0;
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
      if (st.cd < -0.05) st.cd = 0;
      shots++;
      st.queuedT = 0;
      if (!w.auto) break;
    }
    if (st.cd < -0.1) st.cd = -0.1;

    // --- spread
    const speed = Math.hypot(pl.velocity.x, pl.velocity.z);
    const moveF = pl.onGround ? Math.min(1, speed / PLAYER.walkSpeed) : 1;
    const base = w.spread + (w.spreadAim - w.spread) * aimEase;
    const mov = moveF * (w.spreadMove - w.spread) * (1 - 0.7 * aimEase) * (real ? 1.6 : 1);
    const target = (base + mov) * (pl.crouching ? 0.7 : 1) + st.heat;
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
    cam.rotation.set(pl.pitch, pl.yaw, 0, 'YXZ');

    // --- camera offsets: scope breathing, explosion shake
    if (scoped) {
      const t = st.time;
      cam.rotation.x += Math.sin(t * 1.3) * 0.0006 + Math.sin(t * 3.1) * 0.0002;
      cam.rotation.y += Math.cos(t * 1.1) * 0.0007;
    }
    gren.applyShake(dt, cam);

    // --- viewmodel
    st.sprintT += ((pl.sprinting && pl.moving && st.sinceShot > 0.3 ? 1 : 0) - st.sprintT) * Math.min(1, dt * 7);
    vm.setHidden(scoped);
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
      loaded: a.mag > 0 || (st.reloading && st.rt / st.rdur > 0.6),
      aspect: cam.aspect, fov: st.fov,
    });
    cam.updateMatrixWorld(true);
    vm.muzzleWorld(muzzleW);
  }

  return {
    update,
    get flashlightOn() { return flash.on; },
    fireBullet: ballistics.fireBullet,
    throwGrenade: gren.throwGrenade,
    /** Launch the same rocket as the player's RPG for any shooter; the caller handles ammo. */
    get fx() { return fx; },
    /** Weapon ids the player can currently carry (class loadout). */
    get loadout() { return loadout; },
    /** Ammo state of the player's weapons ({ id: { mag, reserve } }) for class abilities / HUD. */
    ammo,
    /** Earned artillery strike state for the HUD / touch button. */
    special() { return art.info(); },
    fireRocket(shooter, origin, dir) { _fr.copy(dir).normalize(); rockets.launch(shooter, origin, _fr); },
    explode: gren.explode,
    hudInfo() {
      const w = WEAPONS[st.id], a = ammo[st.id];
      const pl = ctx.player;
      return {
        weaponId: st.id, name: w.name, ammo: a.mag, mag: w.mag, reserve: sandbox ? Infinity : a.reserve,
        reloading: st.reloading, reloadProgress: st.reloading ? clamp(st.rt / st.rdur, 0, 1) : 0,
        grenades: pl ? pl.grenades : 0, scoped: !!w.scope && st.aimT > 0.93, aiming: st.aimT > 0.5, spread: st.spread,
      };
    },
    /** Test / debug access. */
    debug: { st, ammo, vm, fx, gren, setWeapon(id) { st.id = id; vm.setWeapon(id); if (ctx.player) ctx.player.weapon = id; st.swPhase = 0; st.lower = 0; } },
  };
}
