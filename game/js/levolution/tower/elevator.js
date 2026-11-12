// The lift: a kinematic cabin on the tower axis that carries the player. Press the use key at a landing door once:
// the doors open, the passenger steps in, the doors close and the cabin drives to the other end by itself (no floor
// selector; it only stops at the lobby and at the observation level). Pressing the key at the other end calls it.
//   state: idle (doors shut) -> opening -> open -> closing -> moving -> opening (arrival, ding) ...
import * as THREE from 'three';
import { LV, HOUSE, CAB } from './layout.js';
import { registerLiftSounds } from './sound.js';
import { buildCabinGeometry, buildLeafGeometry } from './cabin.js';

const VMAX = 10, ACC = 2.6, DOOR_SPEED = 1.15;
const BOT = LV.lobby, TOP = LV.top;

export function createElevator(ctx, o, mat) {
  registerLiftSounds();
  const ph = ctx.physics;
  const E = { y: BOT, at: 'bottom', st: 'idle', mode: 'board', dest: null, timer: 0, inT: 0, v: 0, rider: false, hum: 0, last: NaN };
  const open = { cab: 0, bottom: 0, top: 0 };
  const lv = (n) => (n === 'top' ? TOP : BOT);
  const other = (n) => (n === 'top' ? 'bottom' : 'top');

  // ------------------------------------------------------------------ meshes
  const root = new THREE.Group();
  const cabin = new THREE.Group();
  const body = new THREE.Mesh(buildCabinGeometry(), mat);
  cabin.add(body);
  const leafCab = buildLeafGeometry(0.26, 1.0), leafLand = buildLeafGeometry(0.29, 1.1);
  const mk = (g) => { const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = true; return m; };
  const cabL = [mk(leafCab), mk(leafCab)], botL = [mk(leafLand), mk(leafLand)], topL = [mk(leafLand), mk(leafLand)];
  cabin.add(...cabL);
  root.add(cabin, ...botL, ...topL);
  root.position.set(o.x, o.y, o.z);
  ctx.scene.add(root);
  for (const m of [body, ...cabL, ...botL, ...topL]) { m.castShadow = false; m.receiveShadow = false; }
  const zLand = (HOUSE.ain + HOUSE.aout) / 2;

  // ------------------------------------------------------------------ colliders (kinematic parts move with the cabin)
  const D = { material: 'metal' };
  const add = (x, y, z, hx, hy, hz) => ph.addBox(o.x + x, o.y + y, o.z + z, hx, hy, hz, 0, D);
  const parts = [
    [0, -0.1, 0, 0.9, 0.1, 0.9], [0, 2.4, 0, 0.9, 0.05, 0.9], [0, 1.2, -0.88, 0.9, 1.2, 0.04],
    [-0.88, 1.2, 0, 0.04, 1.2, 0.9], [0.88, 1.2, 0, 0.04, 1.2, 0.9],
    [-0.71, 1.2, 0.88, 0.21, 1.2, 0.04], [0.71, 1.2, 0.88, 0.21, 1.2, 0.04],
  ].map((p) => ({ off: p[1], c: add(...p) }));
  const cabDoor = { off: 1.0, c: add(0, 1.0, 0.88, CAB.door, 1.0, 0.04) };
  parts.push(cabDoor);
  const landDoor = { bottom: add(0, BOT + 1.1, zLand, HOUSE.door + 0.01, 1.1, 0.1), top: add(0, TOP + 1.1, zLand, HOUSE.door + 0.01, 1.1, 0.1) };
  const sills = [BOT, TOP].map((y) => add(0, y - 0.1, 1.4, 0.62, 0.1, 0.4));          // threshold plates (no pit at the landing)

  function place() {
    cabin.position.y = E.y;
    for (const p of parts) { p.c.cy = o.y + E.y + p.off; ph.update(p.c); }
    E.last = E.y;
  }
  place();

  // ------------------------------------------------------------------ helpers
  const inside = (pl) => {
    const lx = pl.position.x - o.x, lz = pl.position.z - o.z;
    return Math.abs(lx) < 0.78 && Math.abs(lz) < 0.78 && Math.abs(pl.position.y - o.y - E.y) < 0.8;
  };
  /** Which landing is the player standing at (or null)? */
  const zoneOf = (pl) => {
    const lx = pl.position.x - o.x, lz = pl.position.z - o.z, ly = pl.position.y - o.y;
    if (Math.abs(lx) > 2 || lz < 0.5 || lz > 3.6) return null;
    if (Math.abs(ly - BOT) < 1.6) return 'bottom';
    if (Math.abs(ly - TOP) < 1.6) return 'top';
    return null;
  };
  const say = (name, vol = 1, pos = true) => ctx.audio?.play?.(name, pos ? new THREE.Vector3(o.x, o.y + E.y + 1, o.z) : null, { volume: vol });
  const openWanted = () => E.st === 'opening' || E.st === 'open';

  function startMove() {
    E.st = 'moving'; E.v = 0; E.hum = 0;
    E.rider = !!ctx.player?.alive && inside(ctx.player);
    for (const a of ctx.match?.actors || []) {                  // the lift is for the player only: bots (not in the nav graph) step out in front of the door
      if (a === ctx.player || !a.alive || a.vehicle || !inside(a)) continue;
      a.position.set(o.x, o.y + E.y + 0.05, o.z + zLand + 1.3);
      a.velocity?.set(0, 0, 0);
    }
    say('lift_door', 0.4, false);
  }
  function go(dest) {
    E.dest = dest;
    if (open.cab > 0.02 || open.bottom > 0.02 || open.top > 0.02) E.st = 'closing'; else startMove();
  }
  function openDoors(mode) { E.mode = mode; E.st = 'opening'; E.timer = 0; E.inT = 0; say('lift_door', 0.8); }

  /** The use key was pressed by the player. */
  function press(pl) {
    const inCab = inside(pl), zone = zoneOf(pl);
    if (E.st === 'idle') {
      if (inCab) go(other(E.at));
      else if (zone === E.at) openDoors('board');
      else if (zone) { E.mode = 'board'; go(zone); }
    } else if (E.st === 'open' && inCab) go(other(E.at));
  }

  // ------------------------------------------------------------------ per frame
  function update(dt) {
    if (E.st === 'dead') return;
    const pl = ctx.player, inp = ctx.input?.state;
    const alive = !!pl && pl.alive && !pl.vehicle && !ctx.match.over;
    if (alive && inp && inp.use && (zoneOf(pl) || inside(pl))) { press(pl); inp.use = false; }

    // doors
    const wc = openWanted() ? 1 : 0;
    const step = DOOR_SPEED * dt;
    const to = (k, w) => { open[k] += Math.max(-step, Math.min(step, w - open[k])); };
    to('cab', wc); to('bottom', E.at === 'bottom' ? wc : 0); to('top', E.at === 'top' ? wc : 0);

    if (E.st === 'opening' && open.cab >= 0.99) { E.st = 'open'; E.timer = 0; E.inT = 0; }
    else if (E.st === 'open') {
      E.timer += dt;
      E.inT = alive && inside(pl) ? E.inT + dt : 0;
      if (E.mode === 'board' && E.inT > 0.8) go(other(E.at));
      else if (E.timer > (E.mode === 'board' ? 10 : 7)) { E.st = 'closing'; E.dest = null; say('lift_door', 0.8); }
    } else if (E.st === 'closing' && open.cab <= 0.01 && open.bottom <= 0.01 && open.top <= 0.01) {
      if (E.dest && E.dest !== E.at) startMove(); else { E.st = 'idle'; E.dest = null; }
    } else if (E.st === 'moving') drive(dt);

    // door meshes + colliders
    const sh = (v) => 0.275 + v * 0.5;
    cabL[0].position.set(-(0.25 + open.cab * 0.45), 0, 0.88); cabL[1].position.set(0.25 + open.cab * 0.45, 0, 0.88);
    for (const [arr, y, v] of [[botL, BOT, open.bottom], [topL, TOP, open.top]]) {
      arr[0].position.set(-sh(v), y, zLand); arr[1].position.set(sh(v), y, zLand);
    }
    cabDoor.c.active = open.cab < 0.45;
    landDoor.bottom.active = open.bottom < 0.45; landDoor.top.active = open.top < 0.45;
    if (E.y !== E.last) place();
    updatePrompt(pl, alive);
  }

  function drive(dt) {
    const target = lv(E.dest), d = Math.abs(target - E.y), dir = Math.sign(target - E.y) || 1;
    const vt = Math.min(VMAX, Math.sqrt(2 * ACC * d) + 0.35);
    E.v += Math.max(-ACC * dt, Math.min(ACC * dt, vt - E.v));
    const move = Math.min(d, E.v * dt), pl = ctx.player;
    E.y += dir * move;
    if (E.rider && pl && pl.alive) {
      pl.position.y = o.y + E.y; pl.velocity.set(0, 0, 0); pl.onGround = true;
      ctx.camera.position.y += dir * move;
    }
    if ((E.hum -= dt) <= 0) { E.hum = 1.9; say('lift_run', E.rider ? 0.8 : 0.5, !E.rider); }
    if (d - move < 0.02) {
      E.y = target; E.v = 0; E.at = E.dest; E.dest = null;
      say('lift_ding', 0.9, !E.rider);
      openDoors(E.rider ? 'exit' : 'board');
      E.rider = false;
    }
  }

  // ------------------------------------------------------------------ HUD prompt
  const el = document.createElement('div');
  el.id = 'tw-prompt';
  el.style.cssText = 'position:fixed;left:50%;top:58%;transform:translateX(-50%);z-index:55;display:none;padding:4px 14px;font:800 13px/1.4 system-ui,sans-serif;letter-spacing:1.5px;color:#fff;background:rgba(10,12,16,.72);border:1px solid #ffd45e;border-radius:6px;pointer-events:none;text-align:center';
  document.body.appendChild(el);
  let shown = '';
  function updatePrompt(pl, alive) {
    let t = '';
    if (alive && E.st === 'moving' && E.rider) t = `AUFZUG · HÖHE ${Math.round(E.y - BOT)} m`;
    else if (alive && E.st === 'idle') t = inside(pl) ? 'E – Fahrt starten' : zoneOf(pl) ? (zoneOf(pl) === E.at ? 'E – Aufzug benutzen' : 'E – Aufzug rufen') : '';
    else if (alive && E.st === 'open' && inside(pl) && E.mode === 'exit') t = 'E – Zurückfahren';
    if (t !== shown) { shown = t; el.textContent = t; el.style.display = t ? 'block' : 'none'; }
  }

  return {
    E, root, cabin, open, update, inside, zoneOf,
    /** Hide what nobody can see: top landing doors + the cabin when it is up in the shaft and nobody is up there. */
    cull(inHigh) { for (const m of topL) m.visible = inHigh; cabin.visible = inHigh || E.y < 16; },
    get busy() { return E.st !== 'idle'; },
    /** Remove everything (tower collapse). */
    dispose() {
      for (const p of parts) ph.remove(p.c);
      for (const c of [landDoor.bottom, landDoor.top, ...sills]) ph.remove(c);
      ctx.scene.remove(root); el.remove();
      E.st = 'dead'; E.rider = false;
    },
  };
}
