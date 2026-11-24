// Field mortar "Feldmörser" (weapon id `mortar`, class engineer): carry -> fire key places it (1.5 s) -> aim key opens the tactical map (ui/mortar-map.js)
// where a click sets the target (40-300 m) -> fire key lobs a shell in an arc (+-3 m scatter, area damage via the shared explosion).
// Fire key HELD at the shot = chase camera (mortar-cam.js) until impact; releasing it returns to the own view, the shell flies on.
// Hooks: world(dt, W) runs every frame (shells, pack-up), player(dt, W, w, inp) while the mortar is the current weapon (weapons/player-update.js).
import * as THREE from 'three';
import { WEAPONS, MAP } from '../config.js';
import { buildMortarWorld } from './models-mortar.js';
import { solveLaunch } from './mortar-solve.js';
import { createShells } from './mortar-shell.js';
import { createMortarCam } from './mortar-cam.js';
import { makeHint } from './mortar-hint.js';

const _f = new THREE.Vector3(), _e = new THREE.Vector3(), _o = new THREE.Vector3();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createMortar(ctx, fx, materials, explode, play) {
  const cfg = WEAPONS.mortar.mortar;
  const view = buildMortarWorld(materials);
  view.root.visible = false;
  ctx.scene.add(view.root);
  const cam = createMortarCam(ctx);
  const shells = createShells(ctx, fx, materials, explode, play, (shell, pt) => cam.boom(shell, pt));
  const hint = makeHint('22%', '#ffd45e'), warn = makeHint('78%', '#ff5a4a', 16);
  const S = { mode: 'none', t: 0, pos: new THREE.Vector3(), yaw: 0, elev: 1.05, target: null, sol: null, muzzle: new THREE.Vector3(), shell: null, fireT: 0,
    prevFire: false, prevAim: false, prevUse: false, kick: 0, msg: '', msgT: 0, clank: false };
  const say = (t, s = 2.4) => { S.msg = t; S.msgT = s; };

  const muzzleNow = () => { view.root.updateMatrixWorld(true); return view.muzzle.getWorldPosition(S.muzzle); };
  const azimuth = (t) => Math.atan2(-(t.x - S.pos.x), -(t.z - S.pos.z));

  /** Is (x, z) a valid target from the mortar position? { ok, reason, dist, time } (map + fire). */
  function check(x, z) {
    const from = S.mode === 'none' ? (ctx.player ? ctx.player.position : S.pos) : S.pos;
    const d = Math.hypot(x - from.x, z - from.z);
    if (d < cfg.minRange) return { ok: false, reason: 'ZU NAH (MIN. ' + cfg.minRange + ' M)', dist: d };
    if (d > cfg.maxRange) return { ok: false, reason: 'ZU WEIT (MAX. ' + cfg.maxRange + ' M)', dist: d };
    const lim = MAP.size / 2 - MAP.border;
    if (Math.abs(x) > lim || Math.abs(z) > lim) return { ok: false, reason: 'AUSSERHALB DER KARTE', dist: d };
    const ty = ctx.physics.heightAt(x, z);
    const sol = solveLaunch({ x: from.x, y: from.y + 1, z: from.z }, { x, y: ty, z }, cfg);
    return sol ? { ok: true, dist: d, time: sol.time, y: ty } : { ok: false, reason: 'KEINE FLUGBAHN', dist: d };
  }
  function setTarget(x, z) {
    const c = check(x, z);
    if (c.ok) { S.target = { x, y: c.y, z }; S.sol = solveLaunch(S.mode === 'none' ? { x, y: 0, z } : muzzleNow(), S.target, cfg); }
    return c;
  }

  /** Spot in front of the player: 1.9 m ahead, closer on steep ground; never over water, a cliff edge or into a wall. */
  function placeSpot(pl) {
    _f.set(-Math.sin(pl.yaw), 0, -Math.cos(pl.yaw));
    _e.set(pl.position.x, pl.position.y + 0.6, pl.position.z);
    for (const d of [1.9, 1.4, 0.9]) {
      const x = pl.position.x + _f.x * d, z = pl.position.z + _f.z * d, y = ctx.physics.heightAt(x, z);
      if (y < MAP.waterLevel - 0.05 || Math.abs(y - pl.position.y) > 1.2) continue;
      if (ctx.physics.raycast(_e, _f, d + 0.5, { actors: false })) continue;
      return new THREE.Vector3(x, y, z);
    }
    return null;
  }
  function deploy(pl) {
    const p = placeSpot(pl);
    if (!p) return say('HIER IST KEIN PLATZ FÜR DEN MÖRSER');
    S.pos.copy(p); S.mode = 'setup'; S.t = 0; S.yaw = pl.yaw; S.elev = 0.2; S.clank = false; S.kick = 0;
    view.root.visible = true; view.root.position.copy(p); view.setAim(S.yaw, S.elev);
    play('switch');
  }
  function pack() {
    if (S.mode === 'none') return;
    S.mode = 'none'; view.root.visible = false; S.kick = 0;
    cam.stop();
    if (ctx.mortarMap && ctx.mortarMap.shown) ctx.mortarMap.close();
  }

  function animate(dt) {
    const k = S.mode === 'setup' ? Math.min(1, S.t / cfg.setup) : 1, ease = k * k * (3 - 2 * k);
    const wantYaw = S.target ? azimuth(S.target) : S.yaw, wantElev = S.mode === 'setup' ? 0.2 + 0.85 * ease : S.sol ? S.sol.angle : 1.05;
    S.yaw += wrap(wantYaw - S.yaw) * Math.min(1, dt * 4);
    S.elev += (wantElev - S.elev) * Math.min(1, dt * 3);
    S.kick *= Math.exp(-dt * 7);
    view.root.position.set(S.pos.x, S.pos.y + (1 - ease) * 0.35, S.pos.z);
    view.setAim(S.yaw, S.elev);
    view.tube.position.y = 0.08 - 0.06 * S.kick;
  }

  function tryFire(pl, W) {
    const a = W.ammo.mortar, st = W.st;
    if (!S.target) return say('ERST ZIEL SETZEN: ZIELTASTE ÖFFNET DIE TAKTIKKARTE');
    if (st.reloading) return say('LÄDT NACH …', 1);
    if (a.mag <= 0) { say(a.reserve > 0 ? 'LÄDT NACH …' : 'KEINE GRANATEN MEHR'); if (a.reserve > 0) W.startReload(pl); return; }
    if (st.cd > 0) return;
    const c = check(S.target.x, S.target.z);
    if (!c.ok) return say('ZIEL: ' + c.reason);
    const r = cfg.scatter * Math.sqrt(Math.random()), ph = Math.random() * 6.2832;
    const aim = { x: S.target.x + Math.cos(ph) * r, z: S.target.z + Math.sin(ph) * r, y: 0 };
    aim.y = ctx.physics.heightAt(aim.x, aim.z);
    S.yaw = azimuth(aim); view.setAim(S.yaw, S.elev);                       // two passes: tube angle first, then the real muzzle point
    let sol = solveLaunch(muzzleNow(), aim, cfg);
    if (!sol) return say('KEINE FLUGBAHN');
    S.elev = sol.angle; view.setAim(S.yaw, S.elev);
    sol = solveLaunch(muzzleNow(), aim, cfg);
    if (!sol) return say('KEINE FLUGBAHN');
    S.shell = shells.launch(pl, S.muzzle, sol, aim); S.fireT = 0;
    a.mag--; st.cd += 60 / W.attach.stats('mortar').rpm; S.kick = 1;
    if (a.mag <= 0 && a.reserve > 0) st.autoReload = 0.35;
    _o.copy(S.muzzle); _f.set(-Math.sin(S.yaw) * 0.3, 1, -Math.cos(S.yaw) * 0.3).normalize();
    fx.puff(_o, _f, 10, 1.3); fx.muzzleLight(_o);
    W.gren.kick(0.25);
    ctx.events.emit('weaponFired', { weapon: 'mortar' });
  }

  /** Every frame (weapons/player-update.js, before the alive checks): shells fly, chase camera follows the held fire key, pack-up rules. */
  function world(dt, W) {
    shells.update(dt);
    const pl = ctx.player, inp = ctx.input && ctx.input.state;
    if (S.msgT > 0) S.msgT -= dt;
    const up = !!pl && pl.alive && !pl.vehicle && !(ctx.match && ctx.match.over);
    if (S.mode !== 'none' && (!up || W.st.id !== 'mortar' || W.st.swPhase === 1)) pack();
    if (!up || (cam.active && inp && !inp.fire)) cam.stop();   // released (also during the hold on the explosion): back to the own view at once
    if (S.shell && inp) {
      if (!S.shell.active) S.shell = null;
      else if (!inp.fire) S.shell = null;
      else { S.fireT += dt; if (!cam.active && S.fireT >= cfg.followDelay && S.mode === 'ready') cam.start(S.shell); }
    }
  }

  /** Called while the weapon is the mortar. Returns true (the normal fire / aim handling is skipped for it). */
  function player(dt, W, w, inp) {
    const pl = ctx.player, st = W.st;
    const fireEdge = inp.fire && !S.prevFire, aimEdge = inp.aim && !S.prevAim, useEdge = inp.use && !S.prevUse;
    S.prevFire = inp.fire; S.prevAim = inp.aim; S.prevUse = inp.use;
    if (!w.mortar) { hint(''); warn(''); return false; }
    if (ctx.net && ctx.net.active) { hint('FELDMÖRSER IM MEHRSPIELER GESPERRT'); warn(''); return true; }
    const busy = st.swPhase !== 0 || st.throwT >= 0 || st.meleeT >= 0;
    if (cam.active) { pl.moveSpeedMul = 0; pl.lookScale = 0; }
    if (S.mode === 'none') {
      const noVeh = !(ctx.vehicles && ctx.vehicles.nearest && ctx.vehicles.nearest(pl, 4));
      if (!busy && (fireEdge || (useEdge && noVeh))) deploy(pl);
    } else if (!cam.busy) {
      const moved = Math.hypot(inp.moveX, inp.moveY) > 0.25 || Math.hypot(pl.position.x - S.pos.x, pl.position.z - S.pos.z) > 3.6;
      if (moved) { pack(); say('MÖRSER ABGEBAUT'); }
      else if (S.mode === 'setup') {
        S.t += dt;
        if (!S.clank && S.t > cfg.setup * 0.55) { S.clank = true; play('impact_metal', S.pos); }
        if (S.t >= cfg.setup) { S.mode = 'ready'; play('switch'); }
      } else if (!busy) {
        if (aimEdge && ctx.mortarMap) ctx.mortarMap.open();
        else if (fireEdge) tryFire(pl, W);
      }
    }
    if (S.mode !== 'none') animate(dt);
    // hint lines
    const a = W.ammo.mortar;
    let line = '';
    if (S.msgT > 0) line = S.msg;
    else if (S.mode === 'none') line = 'FEUERTASTE: MÖRSER HIER AUFSTELLEN';
    else if (S.mode === 'setup') line = 'MÖRSER WIRD AUFGEBAUT …';
    else if (cam.active) line = '';
    else if (!S.target) line = 'ZIELTASTE (RECHTE MAUSTASTE): TAKTIKKARTE · ZIEL SETZEN';
    else line = `ZIEL ${Math.round(Math.hypot(S.target.x - S.pos.x, S.target.z - S.pos.z))} M · FEUERTASTE: SCHUSS (HALTEN = VERFOLGERKAMERA) · ZIELTASTE: KARTE`;
    if (S.mode === 'ready' && !a.mag && !a.reserve && S.msgT <= 0) line = 'KEINE GRANATEN MEHR – VERSORGUNG / MUNITIONSKISTE';
    hint(line);
    warn(cam.active ? 'KAMERAFAHRT – DU BIST VERWUNDBAR!' : '');
    return true;
  }

  const restoreFov = (W) => { const cm = ctx.camera; if (Math.abs(cm.fov - W.st.fov) > 0.01) { cm.fov = W.st.fov; cm.updateProjectionMatrix(); } };
  ctx.events.on('spawn', ({ actor }) => { if (actor && actor.isPlayer) { pack(); S.target = null; S.sol = null; S.shell = null; cam.reset(); hint(''); warn(''); } });

  return {
    world, player, check, setTarget, shells,
    /** Camera override at the end of the weapon update (after the first-person camera was set). */
    camera(dt, W) { return cam.apply(dt, ctx.camera, () => restoreFov(W)); },
    /** Hide the first-person weapon while the mortar stands or the chase camera runs. */
    hideView: () => S.mode !== 'none' || cam.active,
    clearTarget() { S.target = null; S.sol = null; },
    get ready() { return S.mode === 'ready'; },
    get deployed() { return S.mode !== 'none'; },
    get position() { return S.pos; },
    get target() { return S.target; },
    get follow() { return cam.active; },
    get message() { return S.msgT > 0 ? S.msg : ''; },
    range: { min: cfg.minRange, max: cfg.maxRange },
  };
}
