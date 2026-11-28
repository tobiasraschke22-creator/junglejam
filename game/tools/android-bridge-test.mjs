// Test for js/input/android-bridge.js with a fake window.AndroidBridge (what the Android app injects).
// Checks: lock -> pointerLockElement, mouse look turns the camera, left click fires, wheel switches weapon,
// Esc / Back pauses and releases the capture, touch UI stays off, and that without the bridge nothing is installed.
// Usage: NODE_PATH=$(npm root -g) node game/tools/android-bridge-test.mjs
import { openGame } from './lib.mjs';

const FAKE = () => {
  window.__nativeCalls = [];
  window.AndroidBridge = {
    lock() { window.__nativeCalls.push('lock'); setTimeout(() => window.__androidBridge.captured(true), 20); },
    unlock() { window.__nativeCalls.push('unlock'); setTimeout(() => window.__androidBridge.captured(false), 20); },
    info() { return '{}'; },
  };
};

let bad = 0;
const check = (name, ok, extra = '') => { console.log((ok ? 'OK   ' : 'FAIL ') + name + (extra ? ' ' + extra : '')); if (!ok) bad++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 1) with the fake bridge
const g = await openGame({ query: 'd=medium&t=5&q=low&map=jungle', init: FAKE });
if (!(await g.waitStart())) { console.log('FAIL game did not start', g.errors); process.exit(1); }
const p = g.page;
await sleep(800);
const locked = () => p.evaluate(() => document.pointerLockElement === window.__game.renderer.domElement);
check('lock requested at match start and confirmed', await locked(), JSON.stringify(await p.evaluate(() => window.__nativeCalls)));
check('touch UI off', await p.evaluate(() => !document.body.classList.contains('touch-ui')));

const yaw0 = await p.evaluate(() => window.__game.player.yaw);
await p.evaluate(() => { for (let i = 0; i < 10; i++) window.__androidBridge.move(20, 0); });
await sleep(400);
const yaw1 = await p.evaluate(() => window.__game.player.yaw);
check('mouse look turns the camera', Math.abs(yaw1 - yaw0) > 0.1, `yaw ${yaw0.toFixed(3)} -> ${yaw1.toFixed(3)}`);

const pitch0 = await p.evaluate(() => window.__game.player.pitch);
await p.evaluate(() => window.__androidBridge.move(0, -60));
await sleep(300);
const pitch1 = await p.evaluate(() => window.__game.player.pitch);
check('mouse look pitches', pitch1 !== pitch0, `pitch ${pitch0?.toFixed?.(3)} -> ${pitch1?.toFixed?.(3)}`);

await p.evaluate(() => { window.__fired = 0; window.__game.events.on?.('weaponFired', (e) => { if (e?.actor === window.__game.player || e?.by === window.__game.player) window.__fired++; }); });
const ammo0 = await p.evaluate(() => window.__game.weapons?.player?.ammo ?? null);
await p.evaluate(() => window.__androidBridge.button(0, true));
await sleep(150);
const fireHeld = await p.evaluate(() => window.__game.input.state.fire);
await p.evaluate(() => window.__androidBridge.button(0, false));
await sleep(100);
const fireOff = await p.evaluate(() => window.__game.input.state.fire);
check('left button = fire held, released again', fireHeld === true && fireOff === false, `held=${fireHeld} after=${fireOff} ammo0=${ammo0}`);

await p.evaluate(() => window.__androidBridge.button(2, true));
await sleep(100);
const aim = await p.evaluate(() => window.__game.input.state.aim);
await p.evaluate(() => window.__androidBridge.button(2, false));
check('right button = aim', aim === true);

const wheel = await p.evaluate(() => { window.__androidBridge.wheel(100); return window.__game.input.state.nextWeapon; });   // edge flag: read in the same tick
check('mouse wheel switches weapon', !!wheel, `nextWeapon=${wheel}`);

// Esc pauses and releases the capture
await p.keyboard.press('Escape');
await sleep(700);
const paused = await p.evaluate(() => window.__game.paused);
check('Esc pauses', paused === true);
check('capture released on pause', !(await locked()), JSON.stringify(await p.evaluate(() => window.__nativeCalls)));

// resume (click into the game re-locks) then Back key
await p.evaluate(() => { const b = document.getElementById('btn-resume') || document.querySelector('[data-action="resume"]'); b?.click(); });
await sleep(600);
if (await p.evaluate(() => window.__game.paused)) await p.evaluate(() => window.__game.flow?.go?.('playing', 'resume'));
await sleep(300);
const wasPaused = await p.evaluate(() => window.__game.paused);
await p.evaluate(() => window.__androidBridge.back());
await sleep(700);
const pausedBack = await p.evaluate(() => window.__game.paused);
check('Back key pauses (and does not toggle twice)', wasPaused === false && pausedBack === true, `before=${wasPaused} after=${pausedBack}`);

check('no console errors (bridge on)', g.errors.length === 0, g.errors.slice(0, 3).join(' | '));
await g.close();

// 2) without the bridge
const h = await openGame({ query: 'd=medium&t=5&q=low&map=jungle' });
if (!(await h.waitStart())) { console.log('FAIL game did not start (no bridge)'); process.exit(1); }
check('bridge inactive without AndroidBridge', await h.page.evaluate(() => !window.__androidBridge && !document.documentElement.classList.contains('android-app')));
check('no console errors (bridge off)', h.errors.length === 0, h.errors.slice(0, 3).join(' | '));
await h.close();

console.log(bad ? `FAILED: ${bad}` : 'ALL OK');
process.exit(bad ? 1 : 0);
