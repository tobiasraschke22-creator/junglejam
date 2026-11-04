// Entry point: menu -> build world -> game loop -> end screen.
import * as THREE from 'three';
import { TEAMS, BOT_NAMES } from './config.js';
import { Events } from './core/events.js';
import { Physics } from './core/physics.js';
import { Match } from './core/match.js';
import { buildHeightGrid } from './world/terrain-height.js';
import { PROPS, applyMap } from './world/layout.js';
import { createRenderer } from './render/renderer.js';
import { pickQuality, createAdaptiveResolution } from './render/quality.js';
import { buildWorld } from './world/index.js';
import { createDestruct } from './destruct/index.js';
import { createRigidWorld } from './rb/index.js';
import { createVehicles } from './vehicles/index.js';
import { createWeapons } from './weapons/index.js';
import { createClasses } from './classes/index.js';
import { createInput, isTouchDevice } from './input/index.js';
import { createHUD } from './ui/hud.js';
import { createPerfmon } from './ui/perfmon.js';
import { createAudio } from './audio/index.js';
import { Player } from './player/player.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const TEST = params.has('test');

// Show runtime errors on screen (the owner tests on a phone without dev tools).
function showError(msg) {
  let box = document.getElementById('error-box');
  if (!box) {
    box = document.createElement('div');
    box.id = 'error-box';
    box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:200;background:rgba(120,0,0,.9);color:#fff;font:12px monospace;padding:8px;border-radius:8px;max-height:30%;overflow:auto;white-space:pre-wrap';
    box.addEventListener('click', () => box.remove());
    document.body.appendChild(box);
  }
  box.textContent += (box.textContent ? '\n' : '') + 'Fehler: ' + msg;
}
window.addEventListener('error', (e) => showError(e.message + (e.filename ? ` (${e.filename.split('/').pop()}:${e.lineno})` : '')));
window.addEventListener('unhandledrejection', (e) => showError(String(e.reason?.message || e.reason)));

// ------------------------------------------------------------------ menu
function readSettings() {
  return {
    difficulty: $('opt-difficulty').value,
    teamSize: parseInt($('opt-teamsize').value, 10),
    quality: $('opt-quality').value,
    sensitivity: parseFloat($('opt-sens').value),
    weather: $('opt-weather').value === 'random' ? undefined : $('opt-weather').value,
    mode: $('opt-mode').value,
    timeOfDay: $('opt-time').value,
    map: $('opt-map').value,
    realism: $('opt-realism').value,
  };
}

function applyParamsToMenu() {
  const map = { d: 'opt-difficulty', t: 'opt-teamsize', q: 'opt-quality', s: 'opt-sens', w: 'opt-weather', m: 'opt-mode', tod: 'opt-time', map: 'opt-map', real: 'opt-realism' };
  for (const [k, id] of Object.entries(map)) if (params.has(k)) $(id).value = params.get(k);
  try {
    const saved = JSON.parse(localStorage.getItem('js-settings') || 'null');
    if (saved && !params.has('d')) {
      $('opt-difficulty').value = saved.difficulty;
      $('opt-teamsize').value = String(saved.teamSize);
      $('opt-quality').value = saved.quality;
      $('opt-sens').value = String(saved.sensitivity);
      $('opt-weather').value = saved.weather || 'random';
      $('opt-mode').value = saved.mode || 'tdm';
      $('opt-time').value = saved.timeOfDay || 'day';
      $('opt-map').value = saved.map || 'jungle';
      if (!params.has('real')) $('opt-realism').value = saved.realism || 'off';
    }
  } catch (e) { /* storage unavailable */ }
}

function settingsQuery(s, autostart) {
  const q = new URLSearchParams({ d: s.difficulty, t: s.teamSize, q: s.quality, s: s.sensitivity });
  if (s.weather) q.set('w', s.weather);
  if (s.mode) q.set('m', s.mode);
  if (s.timeOfDay) q.set('tod', s.timeOfDay);
  if (s.map) q.set('map', s.map);
  if (s.realism && s.realism !== 'off') q.set('real', s.realism);
  if (autostart) q.set('autostart', '1');
  if (TEST) q.set('test', '1');
  return '?' + q.toString();
}

const touch = isTouchDevice();
$('controls-hint').innerHTML = touch
  ? 'Linker Daumen: laufen · rechts wischen: umsehen · Knöpfe: schießen, zielen, springen, Granate'
  : 'WASD laufen · Maus zielen · Linksklick schießen · Rechtsklick zielen · Shift sprinten · C ducken · Leertaste springen · R nachladen · 1-3/Q Waffe · G Granate · Esc Pause · Realismus: Q/E lehnen, Tab Waffe, F nutzen';

applyParamsToMenu();

let ctx = null;
const seenErrors = new Set();
let running = false;

$('btn-play').addEventListener('click', () => start(readSettings()));
$('btn-again').addEventListener('click', () => restartPage(true));
$('btn-menu').addEventListener('click', () => restartPage(false));
$('btn-quit').addEventListener('click', () => restartPage(false));

/** Reload the page (fresh world). sessionStorage carries the autostart flag, because
 *  some hosts (e.g. embedded viewers) do not keep query strings. */
function restartPage(autostart) {
  try {
    if (params.has('autostart')) throw new Error('url carries autostart');
    sessionStorage.setItem('js-autostart', autostart ? '1' : '0');
    location.reload();
  } catch (e) {
    location.search = settingsQuery(ctx.settings, autostart);
  }
}
$('btn-resume').addEventListener('click', () => resume());

let autostart = params.get('autostart') === '1';
try {
  if (sessionStorage.getItem('js-autostart') === '1') autostart = true;
  sessionStorage.removeItem('js-autostart');
} catch (e) { /* storage unavailable */ }
if (autostart) start(readSettings());

// ------------------------------------------------------------------ start
async function start(settings) {
  if (running) return;
  running = true;
  try { localStorage.setItem('js-settings', JSON.stringify(settings)); } catch (e) { /* ignore */ }
  $('btn-play').disabled = true;
  $('loading').classList.remove('hidden');
  if (touch) requestFullscreenLandscape();
  await new Promise((r) => setTimeout(r, 30)); // let the loading text paint

  const quality = pickQuality(settings.quality, touch);
  const events = new Events();
  // map choice: swap the layout data before the height grid and the world are built
  if (settings.map === 'berlin') applyMap((await import('./maps/berlin/layout.js')).BERLIN);
  const grid = buildHeightGrid();
  const physics = new Physics(grid);
  const r = createRenderer($('app'), quality);

  ctx = {
    settings, quality, events, grid, physics,
    renderer: r.renderer, scene: r.scene, camera: r.camera, render: r,
    time: 0, paused: false, isTouch: touch,
  };
  if (TEST) {
    window.__game = ctx;
    // Fast headless simulation for tests: advances game logic without rendering.
    ctx.simulate = (seconds, step = 1 / 30) => {
      const n = Math.round(seconds / step);
      for (let i = 0; i < n && !ctx.match.over; i++) {
        ctx.time += step;
        ctx.player.update(step, ctx);
        ctx.ai.update(step);
        ctx.weapons.update(step);
        ctx.classes.update(step);
        ctx.destruct.update(step);
        ctx.rb.update(step);
        ctx.levolution?.update(step);
        ctx.vehicles.update(step);
        ctx.match.update(step);
        ctx.input.endFrame();
      }
      return { time: ctx.time, score: { ...ctx.match.score } };
    };
  }

  ctx.match = new Match(ctx);
  ctx.input = createInput(ctx);
  ctx.input.state.realism = settings.realism === 'tactical';
  ctx.audio = createAudio(ctx);
  ctx.world = await buildWorld(ctx);
  ctx.rb = createRigidWorld(ctx);
  ctx.destruct = createDestruct(ctx);
  ctx.destruct.build(PROPS);
  ctx.classes = createClasses(ctx);       // before weapons / bots: it applies the class at every spawn
  ctx.weapons = createWeapons(ctx);
  const { createAI } = await import('./ai/index.js');   // lazy: the nav grid sizes itself for the chosen map
  ctx.ai = createAI(ctx);
  if (settings.map === 'berlin') ctx.levolution = (await import('./levolution/index.js')).createLevolution(ctx);   // Fernsehturm event

  ctx.player = new Player({ name: 'Du', team: 'A' });
  ctx.match.add(ctx.player);
  // Sandbox: no bots, no limits – free destruction playground
  const sandbox = settings.mode === 'sandbox';
  ctx.ai.createBots(sandbox ? { A: 0, B: 0 } : { A: settings.teamSize - 1, B: settings.teamSize }, BOT_NAMES);
  if (sandbox) { ctx.match.timeLeft = Infinity; ctx.match.scoreLimit = Infinity; }
  ctx.vehicles = createVehicles(ctx);
  ctx.hud = createHUD(ctx);
  ctx.adaptive = createAdaptiveResolution(ctx.renderer, quality);
  ctx.perfmon = createPerfmon(ctx);

  events.on('matchEnd', (e) => showEnd(e));

  // class choice before the first spawn (test mode picks ?cls= / the saved class without asking)
  $('loading').classList.add('hidden');
  await ctx.classes.chooseFirst(TEST);
  ctx.match.start();
  ctx.audio.unlock();

  $('menu').classList.add('hidden');
  $('loading').classList.add('hidden');
  ctx.hud.show();
  ctx.input.setActive(true);

  // Mouse look: pause when the lock is lost; a click on the game grabs the mouse again
  // (also covers slow loads where the first lock request failed, and touch-screen laptops).
  let wasLocked = false;
  document.addEventListener('pointerlockchange', () => {
    const locked = ctx.input.desktop.locked;
    if (wasLocked && !locked && !ctx.match.over && !ctx.paused) pause();
    wasLocked = locked;
  });
  ctx.renderer.domElement.addEventListener('click', () => {
    if (!ctx.input.desktop.locked && !ctx.paused && !ctx.match.over && matchMedia('(any-pointer: fine)').matches) ctx.input.desktop.lock();
  });
  window.addEventListener('resize', checkOrientation);
  checkOrientation();

  const clock = new THREE.Clock();
  const frame = () => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    try { tick(dt); } catch (e) {
      // keep the game running; report each distinct error once
      if (!seenErrors.has(e.message)) { seenErrors.add(e.message); console.error(e); showError(e.message); }
      ctx.input.endFrame();
    }
  };
  frame();
}

function tick(dt) {
  const c = ctx, pm = c.perfmon;
  pm.begin(dt);
  if (c.input.state.pause && !c.match.over) { c.input.endFrame(); if (!c.paused) pause(); }
  if (!c.paused) {
    c.time += dt;
    c.player.update(dt, c); pm.t();
    c.ai.update(dt); pm.t();
    c.weapons.update(dt); pm.t();
    c.classes.update(dt);
    c.destruct.update(dt); pm.t();
    c.rb.update(dt); pm.t();
    c.vehicles.update(dt); pm.t();
    c.match.update(dt); pm.t();
    c.world.update(dt); pm.t();
    c.levolution?.update(dt);
    c.audio.update(dt);
    c.render.followShadow(c.player.position);
  }
  c.hud.update(dt);
  c.adaptive.update(dt);
  pm.t();
  c.render.render();
  pm.t();
  c.input.endFrame();
}

function pause() {
  if (!ctx || ctx.match.over) return;
  ctx.paused = true;
  ctx.input.setActive(false);
  ctx.input.state.fire = false;
  $('pause').classList.remove('hidden');
  ctx.events.emit('pause', {});
}

function resume() {
  ctx.paused = false;
  $('pause').classList.add('hidden');
  ctx.input.setActive(true);
  ctx.events.emit('resume', {});
}

function showEnd({ winner, score, tickets }) {
  if (tickets) score = tickets; // conquest: show remaining tickets
  ctx.input.setActive(false);
  Object.assign(ctx.input.state, { moveX: 0, moveY: 0, fire: false, aim: false, sprint: false, crouch: false });
  const mine = ctx.player.team;
  $('end-title').textContent = winner === null ? 'Unentschieden' : winner === mine ? 'Sieg!' : 'Niederlage';
  $('end-score').innerHTML = `<b style="color:${TEAMS.A.css}">${TEAMS.A.name} ${score.A}</b> : <b style="color:${TEAMS.B.css}">${score.B} ${TEAMS.B.name}</b>`;
  const rows = [...ctx.match.actors].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
    .map((a) => `<tr class="${a.team}"><td>${a.isPlayer ? '<b>' + a.name + '</b>' : a.name}</td><td>${a.kills}</td><td>${a.deaths}</td></tr>`).join('');
  $('end-table').innerHTML = `<table><tr><th>Name</th><th>Abschüsse</th><th>Tode</th></tr>${rows}</table>`;
  setTimeout(() => $('end').classList.remove('hidden'), 1200);
}

// ------------------------------------------------------------------ mobile helpers
function requestFullscreenLandscape() {
  const el = document.documentElement;
  const p = el.requestFullscreen?.({ navigationUI: 'hide' }) || el.webkitRequestFullscreen?.();
  Promise.resolve(p).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}

function checkOrientation() {
  const portrait = touch && window.innerHeight > window.innerWidth;
  $('rotate-hint').classList.toggle('hidden', !portrait);
}
