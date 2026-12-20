// Jet test (Bauplan 19 E9), headless, game logic only (simulate): runway take-off with the player controls, climb + turn, autopilot landing,
// guided missile vs a hovering helicopter without / with timely flares (>= 70 % misses), Stinger lock + shot on a jet, crash kills the crew.
// Usage: flock /tmp/browser.lock env NODE_PATH=$(npm root -g) node game/tools/jet-test.mjs [--trials 10]
// Exit code 1 on any failed check or console error.
import { cli, openGame } from './lib.mjs';

const { opt } = cli();
const trials = parseInt(opt('trials', '10'), 10);
const g = await openGame({ query: 'map=gebirge&m=frontlinie&d=medium&t=3&q=low&w=sun' });
if (!(await g.waitStart())) { console.log(g.errors.join('\n')); await g.close(); process.exit(1); }
const page = g.page, res = [];
const check = (name, ok, info = '') => { res.push(ok); console.log(`${ok ? 'OK  ' : 'FAIL'} ${name} ${info}`); };

// ---------------------------------------------------------------- helpers in the page
await page.evaluate(() => {
  const G = window.__game, V = G.player.position.constructor;
  const T = window.__T = {};
  const noBots = () => { for (const v of G.vehicles.list) if (v.isJet) { v.crewCd = 1e9; v.reserved = null; } }; G.vehicles.crews.releaseAll(); noBots();   // E10: Bot-Piloten stoeren die Einzeltests nicht
  T.jets = (team) => G.vehicles.list.find((v) => v.isJet && v.team === team);
  T.dummy = { team: 'A', alive: false, isBot: true };
  T.sim = (n, fn, step = 1 / 30) => { for (let i = 0; i < n; i++) { if (fn && fn(i) === 'stop') return i; G.simulate(step, step); } return n; };
  T.place = (v, x, y, z, yaw, speed) => {
    v.body.position.set(x, y, z); v.prevPos.set(x, y, z); v.q.setFromAxisAngle(new V(0, 1, 0), yaw);
    v.speed = speed; v.grounded = false; v.sink = 0; v.power = 0.6; v.input.thr = 0.6; v.agl = 50; v.hp = v.maxHp; v.dead = false; v.wreck = false;
    v.attitude(); v.syncQuat();
  };
  T.seat = (v, who) => { v.driver = who; };
  T.pool = () => G.weapons.debug.rockets.pool;
});
const A = await page.evaluate(() => { const j = __T.jets('A'); return { n: __game.vehicles.list.filter((v) => v.isJet).length, x: j.body.position.x, y: j.body.position.y, z: j.body.position.z, grounded: j.grounded, yaw: j.yaw }; });
check('zwei Jets auf der Rollbahn', A.n === 2 && A.grounded, JSON.stringify(A));

// ---------------------------------------------------------------- take-off with player controls, climb, turn
const t1 = await page.evaluate(() => {
  const G = __game, j = __T.jets('A'), pl = G.player, st = G.input.state;
  pl.vehicle = j; j.board(pl); j.input.brake = false;
  const p0 = j.body.position.clone(); let tOff = -1, dOff = 0;
  st.moveY = 1;
  __T.sim(30 * 25, (i) => { if (!j.grounded && tOff < 0) { tOff = i / 30; dOff = j.body.position.distanceTo(p0); return 'stop'; } });
  const out = { tOff, dOff, speed: j.speed, hp: j.hp };
  st.jumpHeld = true; __T.sim(30 * 6);
  st.jumpHeld = false; out.alt = j.agl; out.speedClimb = j.speed; out.pitch = j.pitch;
  const y0 = j.yaw; let mb = 0;
  __T.sim(30 * 3, () => { st.lookX = 0.12; mb = Math.max(mb, Math.abs(j.bank)); });
  __T.sim(30 * 3);
  let dy = j.yaw - y0; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  out.turn = dy; out.maxBank = mb; out.hpAfter = j.hp; out.dead = j.dead;
  const hud = G.vehicles.hudInfo(); out.hud = hud ? hud.hint({ use: 'E', fire: 'M1', aim: 'M2', jump: 'Space', crouch: 'C', flares: 'X', next: 'Q' }) : null;
  out.cam = [G.camera.position.x, G.camera.position.y].map((n) => Math.round(n));
  return out;
});
console.log(JSON.stringify(t1));
check('Start auf der Bahn', t1.tOff > 0 && t1.dOff < 190, `${t1.tOff.toFixed(1)} s, ${t1.dOff.toFixed(0)} m`);
check('Steigflug', t1.alt > 30 && t1.speedClimb > 30, `Höhe ${t1.alt.toFixed(0)} m, ${t1.speedClimb.toFixed(0)} m/s`);
check('Kurve mit Schräglage', Math.abs(t1.turn) > 0.5 && t1.maxBank > 0.4 && !t1.dead, `Kurs ${t1.turn.toFixed(2)} rad, Schräglage ${t1.maxBank.toFixed(2)}`);
check('HUD-Hinweis', !!t1.hud && t1.hud.includes('Flares'));

// ---------------------------------------------------------------- landing (autopilot, nobody but a dummy pilot)
await page.evaluate(() => { const G = __game; G.input.state.moveY = 0; G.input.state.jumpHeld = false; G.player.vehicle = null; __T.jets('A').driver = null; });
const land = await page.evaluate(async () => {
  const G = __game, j = __T.jets('A');
  const { AIRFIELDS } = await import('/js/world/layout.js');
  const { afWorld, afLocal, onRunway } = await import('/js/maps/airfield.js');
  const F = AIRFIELDS.find((f) => f.team === 'A');
  __T.seat(j, __T.dummy); j.clearInput(); j.input.brake = false;
  // land against the take-off direction: the open (low) side of the field is at +a, the ridge behind the take-off end
  const p = afWorld(F, 200, 0, {});
  __T.place(j, p.x, F.height + 10, p.z, F.yaw + Math.PI, 55);
  let touch = -1, aTouch = 0; const loc = {}, l = {};
  __T.sim(30 * 40, (i) => {
    const b = j.body.position, v = j.body.velocity; afLocal(F, b.x, b.z, loc);
    const h = b.y - F.height, fl = h > 9 ? -3 : -2.4;
    if (!j.grounded) {
      j.input.pitch = Math.max(-1, Math.min(1, (fl - v.y) * 0.18));
      j.input.thr = j.speed > 42 ? 0 : 0.4; j.input.brake = j.speed > 48;
    } else {
      if (touch < 0) { touch = i / 30; aTouch = loc.a; }
      j.input.thr = 0; j.input.brake = true; j.input.pitch = 0;
      if (j.speed < 0.5) return 'stop';
    }
    l.last = loc.a;
  });
  return { touch, aTouch, hp: j.hp, dead: j.dead, grounded: j.grounded, speed: j.speed, a: l.last, onStrip: onRunway(F, j.body.position.x, j.body.position.z, 2), len: F.len };
});
console.log(JSON.stringify(land));
check('Landung auf der Bahn', land.touch > 0 && land.grounded && !land.dead && land.onStrip && land.speed < 1, `Aufsetzen bei a=${land.aTouch.toFixed(0)} m, Rest-HP ${land.hp.toFixed(0)}, Halt bei a=${land.a.toFixed(0)}`);

// ---------------------------------------------------------------- missile vs heli: no flares / timely flares
async function trialSet(withFlares, n) {
  return page.evaluate(async ({ withFlares, n }) => {
    const G = __game, pl = G.player, hits = [];
    const jet = __T.jets('A');
    let heli = G.vehicles.list.find((v) => v.isHeli && v.team === 'B');
    if (!heli) heli = G.vehicles.spawnHeli('B', 40, 40, 0);
    const { AIRFIELDS } = await import('/js/world/layout.js'), { afWorld } = await import('/js/maps/airfield.js');
    const F = AIRFIELDS.find((f) => f.team === 'A'), H0 = afWorld(F, 0, 0, {});
    const hx = H0.x, hz = H0.z, hy = F.height + 60;
    for (let k = 0; k < n; k++) {
      heli.hp = heli.maxHp; heli.dead = false; heli.wreck = false; heli.driver = __T.dummy; heli.grounded = false; heli.rotor = 1; heli.model.root.visible = true;
      heli.body.position.set(hx, hy, hz); heli.body.velocity.set(0, 0, 0); heli.flareCharges = 3; heli.flareCd = 0; heli.input.throttle = 0; heli.input.climb = 0;
      const J0 = afWorld(F, 215 * Math.cos((Math.random() - 0.5) * 1.2), 215 * Math.sin((Math.random() - 0.5) * 1.2), {});
      const jx = J0.x, jz = J0.z, yaw = Math.atan2(-(hx - jx), -(hz - jz));
      __T.seat(jet, __T.dummy); jet.dead = false; jet.wreck = false; jet.hp = jet.maxHp;
      __T.place(jet, jx, hy, jz, yaw, 100); jet.missiles = 4; jet.missileCd = 0; jet.lockS.target = null;
      jet.fireMissile(pl, heli);
      const r = __T.pool().find((q) => q.active && q.target === heli);
      let popped = false, minD = 1e9;
      __T.sim(30 * 8, () => {
        if (!r || !r.active) return 'stop';
        const dd = r.pos.distanceTo(heli.body.position); minD = Math.min(minD, dd);
        if (withFlares && !popped && dd < 150) { popped = heli.popFlares(pl); }
        heli.body.position.set(hx, hy, hz); jet.body.position.y = hy; jet.agl = 50; jet.hp = jet.maxHp;
      });
      hits.push({ hit: heli.hp < heli.maxHp, minD: Math.round(minD), popped, hp: Math.round(heli.hp) });
      for (const q of __T.pool()) if (q.active) { q.active = false; q.mesh.visible = false; }
      __T.sim(40);
    }
    return hits;
  }, { withFlares, n });
}
const noF = await trialSet(false, Math.min(trials, 6));
const withF = await trialSet(true, trials);
const hitNo = noF.filter((h) => h.hit).length, missWith = withF.filter((h) => !h.hit).length;
console.log('ohne Flares:', JSON.stringify(noF)); console.log('mit Flares:', JSON.stringify(withF));
check('Rakete trifft Heli ohne Flares', hitNo === noF.length, `${hitNo}/${noF.length}`);
check('Flares lenken >= 70 % ab', missWith / withF.length >= 0.7, `${missWith}/${withF.length} verfehlt`);

// ---------------------------------------------------------------- Stinger on foot locks a jet, flares divert it
const st = await page.evaluate(async () => {
  const G = __game, pl = G.player, { WEAPONS } = await import('/js/config.js');
  const { AIRFIELDS } = await import('/js/world/layout.js'), { afWorld } = await import('/js/maps/airfield.js');
  const F = AIRFIELDS.find((f) => f.team === 'A'), P = afWorld(F, -50, 0, {}), T = afWorld(F, 100, 0, {});
  const jet = __T.jets('B'); jet.dead = false; jet.wreck = false; jet.hp = jet.maxHp; __T.seat(jet, __T.dummy);
  const W = WEAPONS.stinger;
  pl.vehicle = null; pl.alive = true; pl.health = 100;
  pl.position.set(P.x, G.physics.heightAt(P.x, P.z), P.z);
  const eye = new pl.position.constructor(); pl.eyePosition(eye);
  const ty = F.height + 35;
  __T.place(jet, T.x, ty, T.z, 0, 60);
  const lock = G.weapons.debug.lock; let tLock = -1;
  for (let i = 0; i < 40; i++) {
    jet.body.position.set(T.x, ty, T.z); jet.speed = 60;
    G.time += 1 / 20; G.camera.position.copy(eye); G.camera.lookAt(T.x, ty, T.z); G.camera.updateMatrixWorld();
    pl.alive = true; pl.health = 100;
    lock.update(1 / 20, pl, W, 1);
    if (tLock < 0 && lock.target === jet && jet.lockWarning === 2) tLock = i / 20;
  }
  const got = lock.take(W);
  return { locked: got === jet, tLock, warn: jet.lockWarning, tgt: !!lock.target, alive: pl.alive, lvl: jet.lockLevel, lt: jet.lockT, time: G.time, paused: G.paused };
});
console.log(JSON.stringify(st));
check('Stinger schaltet Jet auf', st.locked && st.tLock > 0, `nach ${st.tLock.toFixed(2)} s`);
const N2 = Math.min(trials, 8);
const sf = await page.evaluate(async (n) => {
  const G = __game, pl = G.player, out = [];
  const { AIRFIELDS } = await import('/js/world/layout.js'), { afWorld } = await import('/js/maps/airfield.js');
  const F = AIRFIELDS.find((f) => f.team === 'A'), P = afWorld(F, -50, 0, {}), T = afWorld(F, 100, 0, {});
  const jet = __T.jets('B'), ty = F.height + 35, py = G.physics.heightAt(P.x, P.z) + 1.5;
  for (const flares of [false, true]) {
    let miss = 0;
    for (let k = 0; k < n; k++) {
      jet.dead = false; jet.wreck = false; jet.hp = jet.maxHp; __T.seat(jet, __T.dummy); jet.flareCharges = 3; jet.flareCd = 0;
      __T.place(jet, T.x, ty, T.z, 0, 60);
      const o = new pl.position.constructor(P.x, py, P.z), d = new o.constructor(T.x - P.x, ty - py, T.z - P.z).normalize();
      G.weapons.fireRocket(pl, o, d, 'stinger', jet);
      const r = __T.pool().find((q) => q.active && q.target === jet); let popped = false;
      __T.sim(30 * 8, () => {
        if (!r || !r.active) return 'stop';
        const dd = r.pos.distanceTo(jet.body.position);
        if (flares && !popped && dd < 140) popped = jet.popFlares(pl);
        jet.body.position.set(T.x, ty, T.z); jet.speed = 60; jet.sink = 0;
      });
      if (jet.hp >= jet.maxHp) miss++;
      for (const q of __T.pool()) if (q.active) { q.active = false; q.mesh.visible = false; }
      __T.sim(40);
    }
    out.push(miss);
  }
  return out;
}, N2);
console.log(`Stinger-Fehlschuesse ohne/mit Flares von ${N2}:`, JSON.stringify(sf));
check('Stinger trifft Jet ohne Flares', sf[0] <= 1, `${sf[0]} verfehlt`);
check('Flares lenken Stinger ab (>= 60 %)', sf[1] >= Math.ceil(N2 * 0.6), `${sf[1]} verfehlt`);

// ---------------------------------------------------------------- crash kills the crew
const cr = await page.evaluate(() => {
  const G = __game, pl = G.player, jet = __T.jets('A');
  pl.alive = true; pl.health = 100; pl.vehicle = null;
  jet.dead = false; jet.wreck = false; jet.hp = jet.maxHp; jet.flareCharges = 3;
  const hy = G.physics.heightAt(0, 0) + 80;
  __T.place(jet, 0, hy, 0, 0, 80);
  jet.board(pl); pl.vehicle = jet;
  jet.takeDamage(99999, G.match.actors.find((a) => a.team === 'B' && a.alive));
  __T.sim(30 * 12, () => (jet.wreck ? 'stop' : undefined));
  return { wreck: jet.wreck, plAlive: pl.alive, hpPl: pl.health };
});
check('Absturz zerstört Jet und tötet die Besatzung', cr.wreck && !cr.plAlive, JSON.stringify(cr));

const errs = g.errors.filter((e) => !/GPU stall|ReadPixels/.test(e));
check('keine Konsolenfehler', errs.length === 0, errs.slice(0, 4).join(' | '));
await g.close();
process.exit(res.every(Boolean) ? 0 : 1);
