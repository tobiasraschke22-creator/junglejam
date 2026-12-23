import {approach} from './app/land.js';
import {summary as teamSummary} from './ai/companions.js';
import { operations } from './app/operations.js';
import { campaign } from './app/campaign.js';
import { benchmark } from './app/benchmark.js';
import { createTuner } from './app/tune-run.js';
import { createPhoto } from './app/photo.js';
import { createPlayRecorder } from './app/benchmark-play.js';
// Entry point: menu -> build world -> game loop -> end screen.
import * as THREE from 'three';
import { BOT_NAMES } from './config.js';
import { Events } from './core/events.js';
import { Physics } from './core/physics.js';
import { Match } from './core/match.js';
import { buildHeightGrid } from './world/terrain-height.js';
import { PROPS, applyMap, FEATURES, MAP_VARIANT } from './world/layout.js';
import { loadMap } from './maps/index.js';
import { createRenderer } from './render/renderer.js';
import { pickQuality } from './render/quality.js';
import { bigBattle } from './render/tablet-profile.js';
import { buildWorld } from './world/index.js';
import { createDestruct } from './destruct/index.js';
import { createRigidWorld } from './rb/index.js';
import { warmUp } from './render/warmup.js';
import { createVehicles } from './vehicles/index.js';
import { createWeapons } from './weapons/index.js';
import { createClasses } from './classes/index.js';
import { createGameplay } from './gameplay/index.js';
import { createCareer } from './career/index.js';
import { createInput } from './input/index.js';
import './ui/pad-menu.js';
import { createHUD } from './ui/hud.js';
import { opts, writeStored, onOptionsChange } from './ui/options-store.js';
import { createPerfmon } from './ui/perfmon.js';
import { createDevConsole } from './ui/devconsole.js';
import { createReplay } from './app/replay.js';
import { installSnow } from './world/snow-cover.js';
import { SURVIVAL } from './core/survival.js';
import { showIntro } from './ui/intro.js';
import { createAudio } from './audio/index.js';
import { Player } from './player/player.js';
import { AUTOSTART_KEY, PARAM, params, TEST } from './settings.js';
import { showError, installErrorBox } from './app/errors.js';
import { readSettings, applyParamsToMenu, settingsQuery } from './app/menu.js';
import { installTestHooks } from './app/test-hooks.js';
import { showEnd } from './app/end-screen.js';
import { damConfig } from './levolution/dam/config.js';
import { createFlow } from './app/flow.js';
import { session } from './ui/net-session.js';
import { botFill } from './ui/net-lobby-core.js';

const $ = (id) => document.getElementById(id);
installErrorBox();

applyParamsToMenu();

let ctx = null;
const seenErrors = new Set();
const flow = createFlow('menu');   // menu -> loading -> intro -> playing <-> paused -> roundEnd (app/flow.js)
flow.onEnter('loading', (from) => { if (from !== 'menu') return; $('btn-play').disabled = true; $('loading').classList.remove('hidden'); });
flow.onEnter('paused', () => {
  ctx.paused = true;
  ctx.input.setActive(false);
  ctx.input.state.fire = false;
  $('pause').classList.remove('hidden');
  ctx.events.emit('pause', {});
});
flow.onEnter('playing', (from) => {
  if (from !== 'paused') return;
  ctx.paused = false;
  $('pause').classList.add('hidden');
  ctx.input.setActive(!ctx.bench);
  ctx.events.emit('resume', {});
});

$('btn-play').addEventListener('click', () => start(readSettings()));
session.onStart = (s) => start(s);   // Mehrspieler: ui/net-lobby.js startet die Runde mit den Einstellungen des Gastgebers
const story = campaign(start, readSettings);
const ops = operations(start,readSettings);
const bench = benchmark(start, readSettings);   // Leistungstest (Hauptmenü)
const tuner = createTuner(start, readSettings);   // Grafik einmessen (Hauptmenü, Optionen)

// Let the browser handle Escape and keep online sessions live when switching tabs.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !session.room && flow.is('playing')) pause();
});
if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
  const button = document.createElement('button');
  const label = () => {
    button.textContent = document.fullscreenElement ? 'VOLLBILD BEENDEN' : 'VOLLBILD';
  };
  button.id = 'btn-fullscreen';
  label();
  $('btn-options-pause').after(button);
  document.addEventListener('fullscreenchange', label);
  button.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      button.textContent = 'VOLLBILD NICHT VERFÜGBAR';
    }
  };
}
$('btn-again').addEventListener('click', () => ops.again() || story.again() || restartPage(true));
$('btn-menu').addEventListener('click', () => restartPage(false));
$('btn-quit').addEventListener('click', () => restartPage(false));

/** Reload the page (fresh world). sessionStorage carries the autostart flag, because
 *  some hosts (e.g. embedded viewers) do not keep query strings. */
function restartPage(autostart) {
  flow.go(autostart ? 'loading' : 'menu', autostart ? 'again' : 'menu');
  try {
    if (params.has(PARAM.autostart)) throw new Error('url carries autostart');
    sessionStorage.setItem(AUTOSTART_KEY, autostart ? '1' : '0');
    location.reload();
  } catch (e) {
    location.search = settingsQuery(ctx.settings, autostart);
  }
}
$('btn-resume').addEventListener('click', () => resume());

let autostart = params.get(PARAM.autostart) === '1';
try {
  if (sessionStorage.getItem(AUTOSTART_KEY) === '1') autostart = true;
  sessionStorage.removeItem(AUTOSTART_KEY);
} catch (e) { /* storage unavailable */ }
if (!bench.resume() && !tuner.resume() && !ops.resume() && !story.resume() && autostart) start(readSettings());

// ------------------------------------------------------------------ start
async function start(settings) {
  if (!flow.go('loading', 'start')) return;
  // merge: fields this version does not know stay in the save; Mehrspieler: Einstellungen des Gastgebers nicht in den eigenen Speicher
  if (!session.room && settings.chapter == null && settings.operation == null && !settings.bench) writeStored(settings);
  await new Promise((r) => setTimeout(r, 30)); // let the loading text paint

  const quality = pickQuality(settings.quality, settings.gfx, bigBattle(settings), settings.probeTier || opts.tune, opts.tuneProfile);
  const events = new Events();
  flow.attach(events);
  // map choice: swap the layout data before the height grid and the world are built
  const mapDef = approach(await loadMap(settings.map),settings);
  if (mapDef.id !== settings.map) {
    $('loading').classList.add('hidden');
    $('btn-play').disabled = false;
    flow.go('menu', 'mapUnavailable');
    session.room?.close?.();
    showError('Karte konnte nicht geladen werden. Bitte erneut versuchen oder eine andere Karte wählen.');
    return;
  }
  applyMap(mapDef);
  if (mapDef?.FORCE) settings = { ...settings, ...mapDef.FORCE };   // map-fixed weather / time of day (Neonviertel: night + rain); the saved menu settings stay untouched
  installSnow(FEATURES.snow);                                     // Winterkarten: vor dem ersten Material
  const grid = buildHeightGrid();
  const physics = new Physics(grid);
  const r = createRenderer($('app'), quality);
  r.groundAt = (x, z) => physics.heightAt(x, z);

  ctx = {
    settings, quality, events, grid, physics,
    renderer: r.renderer, scene: r.scene, camera: r.camera, render: r,
    time: 0, paused: false, flow,
  };
  if (TEST) installTestHooks(ctx);

  ctx.match = new Match(ctx);
  ctx.input = createInput(ctx);
  ctx.input.state.realism = settings.realism === 'tactical';
  ctx.opts = opts;                        // gespeicherte Optionen, gelten sofort
  onOptionsChange(() => { ctx.settings.sensitivity = opts.sensitivity; ctx.input.desktop.refresh(); ctx.audio?.setMusicVolume(opts.volMusic); });   // options screen in the pause menu
  ctx.audio = createAudio(ctx);
  ctx.audio.setMusicVolume(opts.volMusic);   // saved music volume (default 0.5)
  ctx.world = await buildWorld(ctx);
  ctx.rb = createRigidWorld(ctx);
  ctx.destruct = createDestruct(ctx);
  ctx.destruct.build(ctx.match.frontline ? [...PROPS, ...ctx.match.frontline.outpostProps()] : PROPS);   // Frontlinie: + Vorposten
  ctx.classes = createClasses(ctx);       // before weapons / bots: it applies the class at every spawn
  ctx.weapons = createWeapons(ctx);
  const { createAI } = await import('./ai/index.js');   // lazy: the nav grid sizes itself for the chosen map
  ctx.ai = createAI(ctx);
  if (FEATURES.tower) ctx.levolution = (await import('./levolution/index.js')).createLevolution(ctx);   // Fernsehturm event
  else if (damConfig()) ctx.levolution = (await import('./levolution/dam/index.js')).createDam(ctx);   // Staudamm + Flutung (Karte gebirge)
  ctx.levoEvent = await (await import('./levolution/events/index.js')).createMapEvent(ctx, MAP_VARIANT);   // one small event per map, once per round

  ctx.player = new Player({ name: 'Du', team: 'A' });
  ctx.match.add(ctx.player);
  // Sandbox: no bots, no limits – free destruction playground
  const sandbox = settings.mode === 'sandbox';
  const hostFill = session.role === 'host' && session.room ? botFill(settings.teamSize, [...session.room.peers.keys()]) : null;   // Mehrspieler-Host: Bots füllen die Plätze der Menschen
  ctx.ai.createBots(sandbox || session.role === 'guest' ? { A: 0, B: 0 } : hostFill || (ctx.match.survival ? { A: Math.min(SURVIVAL.mates, settings.teamSize - 1), B: SURVIVAL.pool } : null) || { A: settings.teamSize - 1, B: settings.teamSize }, BOT_NAMES);
  if (sandbox) { ctx.match.timeLeft = Infinity; ctx.match.scoreLimit = Infinity; }
  ctx.vehicles = createVehicles(ctx);
  ctx.career = createCareer(ctx);         // experience, ranks, challenges, match statistics (event bus; update runs in classes.update)
  ctx.gameplay = createGameplay(ctx);     // streak rewards, charges, supply crates, team commands, spectator, capture mode
  ctx.hud = createHUD(ctx);
  ctx.replay = createReplay(ctx);         // Höhepunkte nach der Runde
  ctx.perfmon = createPerfmon(ctx);
  ctx.devConsole = createDevConsole(ctx);   // Entwickler-Konsole (Taste ^)
  warmUp(ctx);                            // compile shaders / upload textures / first-use effect paths before the first shot

  events.on('matchEnd', (e) => { flow.go('roundEnd', 'matchEnd'); showEnd(ctx, e); if(!session.room&&!settings.bench)teamSummary(ctx,e.winner); story.finish(ctx,e); ctx.operation?.finish(); });

  // class choice before the first spawn (test mode picks ?cls= / the saved class without asking)
  $('loading').classList.add('hidden');
  flow.go('intro', 'loaded');
  if (!settings.bench) await showIntro(settings);              // Frontlinie / Sandkasten: short explanation, skippable
  await ctx.classes.chooseFirst(TEST || !!settings.bench);
  if (!session.room && !settings.bench) { ctx.operation=ops.attach(ctx); ctx.chapterGoal=story.goal(ctx); }
  ctx.match.start();
  if (settings.bench) { ctx.bench = (settings.probeTier ? tuner : bench).attach(ctx); $('menu').classList.add('hidden'); await ctx.bench.prepare(); }
  if (session.room) {        // Mehrspieler: Synchronisation einhängen (Host = Autorität)
    try { (await import('./net/sync/index.js')).attachSync(ctx, session.room); } catch (e) { console.error(e); showError(e.message); }
  }
  flow.go('playing', 'matchStart');
  ctx.audio.unlock();

  $('menu').classList.add('hidden');
  $('loading').classList.add('hidden');
  ctx.hud.show();
  ctx.input.setActive(!settings.bench);
  if (!settings.bench) ctx.photo = createPhoto(ctx);   // Pausemenü: Fotomodus
  if (!settings.bench) ctx.playRec = createPlayRecorder(ctx, { pause, resume });   // Pausemenü: 1 Minute aufzeichnen

  // Mouse look: pause when the lock is lost; a click on the game grabs the mouse again
  // (also covers slow loads where the first lock request failed).
  let wasLocked = false;
  document.addEventListener('pointerlockchange', () => {
    const locked = ctx.input.desktop.locked;
    if (wasLocked && !locked && flow.is('playing') && !ctx.paused && !(ctx.rts && ctx.rts.active)) pause();   // RTS-Draufsicht (ui/rts) gibt die Maus absichtlich frei
    wasLocked = locked;
  });
  ctx.renderer.domElement.addEventListener('click', () => {
    if (!ctx.input.tablet() && !ctx.input.desktop.locked && !ctx.paused && !ctx.bench && flow.is('playing')) ctx.input.desktop.lock();
  });

  const clock = new THREE.Clock();
  const frame = () => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.15, clock.getDelta());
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
  c.bench?.frame(dt);
  c.playRec?.frame();
  c.input.gamepad.frame(dt, flow.is('playing') && !c.paused && !c.match.over && !c.bench);
  if (c.input.state.pause && flow.is('playing')) { c.input.endFrame(); if (!c.paused) pause(); }
  // Bound catch-up work and consume single-frame inputs only once.
  const steps = Math.max(1, Math.ceil(dt / 0.05));
  for (let i = 0; i < steps && !c.paused && !c.match.over; i++) {
    if (i) pm.repeatStep();
    simulateStep(c, dt / steps, pm);
    if (i + 1 < steps) c.input.endFrame();
  }
  if (c.photo?.active) c.photo.frame(dt); else if (c.replay.active) c.replay.frame(dt); else c.hud.update(dt);
  pm.t();
  c.render.render();
  pm.t();
  c.input.endFrame();
}

function simulateStep(c, dt, pm) {
    c.time += dt;
    c.player.update(dt, c); pm.t();
    c.ai.update(dt); pm.t();
    c.weapons.update(dt); pm.t();
    c.classes.update(dt);
    c.gameplay.update(dt);
    c.chapterGoal?.update(dt);
    c.destruct.update(dt); pm.t();
    c.rb.update(dt); pm.t();
    c.vehicles.update(dt); pm.t();
    c.operation?.update(dt);
    c.match.update(dt); pm.t();
    c.net?.update(dt);                  // Multiplayer: nur gesetzt, wenn net/sync/attachSync lief (sonst Einzelspiel)
    c.world.update(dt); pm.t();
    c.levolution?.update(dt);
    c.levoEvent?.update(dt);
    c.audio.update(dt);
    c.render.followShadow(c.player.position);
}

function pause() { flow.go('paused', 'pause'); }

function resume() { flow.go('playing', 'resume'); }
