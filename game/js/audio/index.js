// Audio: everything is synthesized with WebAudio (no files). Positional via distance gain,
// distance low-pass and stereo pan relative to the camera.
import { Engine } from './engine.js';
import { getRecipe } from './recipes.js';
import { createAmbient } from './ambient.js';
import { createEngineVoices } from './vehicle-sound.js';
import { createRainBed } from './rain.js';

const MAX_VOICES = 24;

// One shared AudioContext, created/resumed on the first user gesture anywhere (iOS needs this).
let sharedAC = null;
function getAC(create = true) {
  if (!sharedAC && create) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) { try { sharedAC = new AC({ latencyHint: 'interactive' }); } catch (e) { sharedAC = null; } }
  }
  return sharedAC;
}
function prime() {
  const ac = getAC();
  if (ac && ac.state !== 'running') { try { ac.resume().catch(() => {}); } catch (e) { /* ignore */ } }
}
if (typeof document !== 'undefined') {
  for (const ev of ['pointerdown', 'touchend', 'mousedown', 'keydown', 'click']) {
    document.addEventListener(ev, prime, { capture: true, passive: true });
  }
}

export function createAudio(ctx, acOverride) {
  let engine = null;
  let ambient = null;
  const voices = [];            // end times of live voices
  const last = {};              // name -> last start time (rate limiting)
  const MIN_GAP = { impact_dirt: 0.03, impact_wood: 0.03, impact_stone: 0.03, impact_metal: 0.03, impact_flesh: 0.03, footstep: 0.05, whiz: 0.08, debris_impact_light: 0.04, debris_impact_heavy: 0.06, fire_crackle: 0.3 };

  function ensure() {
    if (engine) return engine;
    const ac = acOverride || getAC();
    if (!ac) return null;
    try { engine = new Engine(ac); } catch (e) { engine = null; }
    return engine;
  }

  function startAmbient() {
    const e = ensure();
    if (!e || ambient) return;
    try { ambient = createAmbient(e, ctx); } catch (err) { ambient = null; }
  }

  function unlock() {
    prime();
    const e = ensure();
    if (!e) return;
    try { e.ac.resume().catch(() => {}); } catch (err) { /* ignore */ }
  }

  const loops = new Map();     // name -> { want: true, handle|null }
  function startLoops() {
    if (!engine || engine.ac.state !== 'running') return;
    for (const [name, l] of loops) {
      if (l.handle || !l.want) continue;
      try { if (name === 'rain_loop') l.handle = createRainBed(engine); } catch (err) { l.handle = null; l.want = false; }
    }
  }

  function play(name, position, opts) {
    try {
      if (name === 'rain_loop') {            // persistent, started once
        if (!loops.has(name)) { ensure(); loops.set(name, { want: true, handle: null }); startLoops(); }
        return;
      }
      const e = engine || ensure();
      if (!e) return;
      const ac = e.ac;
      if (ac.state === 'closed') return;
      const recipe = getRecipe(name);
      if (!recipe) return;
      const now = ac.currentTime;
      const gap = MIN_GAP[name];
      if (gap && last[name] !== undefined && now - last[name] < gap) return;

      // distance model
      let gain = (recipe.vol == null ? 1 : recipe.vol) * (opts && opts.volume != null ? opts.volume : 1);
      let dist = 0, pan = 0;
      const cam = ctx.camera;
      if (position && cam) {
        const dx = position.x - cam.position.x, dy = position.y - cam.position.y, dz = position.z - cam.position.z;
        dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist > recipe.max) return;
        gain *= recipe.ref / (recipe.ref + recipe.roll * Math.max(0, dist - recipe.ref));
        if (gain < 0.01) return;
        // camera right vector (yaw only)
        const yaw = cam.rotation.y;
        const rx = Math.cos(yaw), rz = -Math.sin(yaw);
        const hl = Math.hypot(dx, dz);
        if (hl > 0.001) pan = ((dx * rx + dz * rz) / hl) * Math.min(1, hl / 3) * 0.9;
      }

      // voice budget: low priority sounds are dropped when full
      const t = now + 0.005 + ((opts && opts.delay) || 0);
      for (let i = voices.length - 1; i >= 0; i--) if (voices[i] < now) voices.splice(i, 1);
      const pri = recipe.pri == null ? 1 : recipe.pri;
      if (voices.length >= MAX_VOICES + (pri >= 3 ? 8 : 0) && pri < 3) return;
      if (voices.length >= MAX_VOICES - 6 && pri === 0) return;

      // output chain: gain -> [lowpass] -> [pan] -> sfx bus
      const out = ac.createGain();
      out.gain.value = Math.min(gain, 12);
      let tail = out;
      if (position && recipe.lp && dist > 18) {
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = Math.max(700, Math.min(16000, 16000 / (1 + dist / 28)));
        lp.Q.value = 0.5;
        tail.connect(lp);
        tail = lp;
      }
      if (e.hasPan && Math.abs(pan) > 0.02) {
        const p = ac.createStereoPanner();
        p.pan.value = pan;
        tail.connect(p);
        tail = p;
      }
      tail.connect(e.sfx);

      // explosions arrive a little later when far away
      let t0 = t;
      if (name === 'explosion' && dist > 40) t0 += Math.min(0.4, dist / 600);

      const end = e.layers(recipe.layers, t0, out, {
        pitch: (opts && opts.pitch) || 1,
        scale: (opts && opts.scale) || 1,
        far: dist > 60,
      });
      last[name] = now;
      voices.push(end + 0.1);
    } catch (err) { /* audio must never break the game */ }
  }

  // ---------------------------------------------------------------- game events
  const ev = ctx.events;
  ev.on('footstep', ({ actor, water, sprint }) => {
    if (!actor) return;
    const name = water ? 'footstep_water' : 'footstep';
    if (actor.isPlayer) play(name, null, { volume: sprint ? 0.9 : 0.65 });
    else play(name, actor.position, { volume: 0.8 });
  });
  ev.on('hit', ({ shooter, headshot, kill }) => {
    if (!shooter || !shooter.isPlayer || kill) return;
    play(headshot ? 'headshot' : 'hitmarker');
  });
  ev.on('kill', ({ killer, victim, headshot }) => {
    if (killer && killer.isPlayer && victim !== killer) play('kill');
    if (victim && victim.isPlayer) play('death');
    else if (victim) play('death', victim.position, { volume: 0.7 });
    void headshot;
  });
  ev.on('damage', ({ target, amount }) => {
    if (target && target.isPlayer && amount > 0) play('hurt', null, { volume: Math.min(1, 0.45 + amount / 40) });
  });
  ev.on('pause', () => { try { engine && engine.ac.suspend(); } catch (e) { /* ignore */ } });
  ev.on('resume', () => { try { engine && engine.ac.resume().catch(() => {}); } catch (e) { /* ignore */ } });

  // Prepare the engine as soon as a context exists (cheap), without starting sound.
  ensure();

  let engines = null;
  function engineVoices() {
    if (engines) return engines;
    const e = engine || ensure();
    if (!e || e.ac.state !== 'running') return null;
    try { engines = createEngineVoices(e); } catch (err) { engines = null; }
    return engines;
  }

  return {
    unlock,
    play,
    /** Continuous engine tone for a vehicle: rpm/load/vol in 0..1. Silent if audio is not running. */
    engine(key, rpm, load, vol, pitch) { try { const v = engineVoices(); if (v) v.set(key, rpm, load, vol, pitch); } catch (err) { /* ignore */ } },
    /** Stop a persistent loop started with play(name) (e.g. 'rain_loop'). */
    stopLoop(name) { const l = loops.get(name); if (!l) return; l.want = false; try { l.handle && l.handle.stop(); } catch (err) { /* ignore */ } loops.delete(name); },
    engineStop(key) { try { if (engines) engines.stop(key); } catch (err) { /* ignore */ } },
    update(dt) {
      if (!engine || engine.ac.state !== 'running') return;
      startLoops();
      if (!ambient) startAmbient();
      if (ambient) ambient.update(dt);
    },
    /** Test helper: render a sound offline and return {peak, rms, seconds}. */
    async _measure(name, seconds = 2, position = null) {
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const off = new OAC(1, 44100 * seconds, 44100);
      const a = createAudio({ ...ctx, events: { on() {} } }, off);
      a.play(name, position);
      const buf = await off.startRendering();
      const d = buf.getChannelData(0);
      let peak = 0, sum = 0;
      for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; sum += d[i] * d[i]; }
      return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4), nan: d.some((v) => Number.isNaN(v)) };
    },
  };
}
