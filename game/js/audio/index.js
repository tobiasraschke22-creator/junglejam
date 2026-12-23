// Audio: everything is synthesized with WebAudio (no files). Positional via distance gain,
// distance low-pass and stereo pan relative to the camera.
import { Engine } from './engine.js';
import { getRecipe, BUILDERS } from './recipes.js';
import { createAmbient } from './ambient.js';
import { createEngineVoices } from './vehicle-sound.js';
import { createRainBed } from './rain.js';
import { getAC, prime, wake, hold, dropClosed } from './context.js';
import { createMusic } from './music.js';
import { createReverb } from './reverb.js';
import { createRadio } from './radio.js';
import { createSpace, travel } from './space.js';
import { stepSound } from './steps.js';
import { MAP_VARIANT } from '../maps/active.js';
import { VoiceManager, categoryOf, PRI_W, CAPS, TOTAL_CAP } from './voices.js';

export function createAudio(ctx, acOverride) {
  let engine = null;
  let ambient = null;
  let music = null, reverb = null, radio = null;
  let musicVol = 0.5;           // user volume of the music bus (0..1), kept across context restarts
  let mgr = null;               // voice budget (caps, stealing), built together with the engine
  const recipes = new Map();    // name -> normalised recipe (builders stay random per call)
  const space = createSpace(ctx);
  const skipFar = {};           // name -> last far start time (de-duplicates distant gunfire)
  const last = {};              // name -> last start time (rate limiting)
  const MIN_GAP = { impact_dirt: 0.03, impact_wood: 0.03, impact_stone: 0.03, impact_metal: 0.03, impact_flesh: 0.03, footstep: 0.05, footstep_stone: 0.05, footstep_wood: 0.05, footstep_metal: 0.05, whiz: 0.08, debris_impact_light: 0.04, debris_impact_heavy: 0.06, fire_crackle: 0.3 };

  function ensure() {
    if (engine) return engine;
    const ac = acOverride || getAC();
    if (!ac) return null;
    try { engine = new Engine(ac); mgr = new VoiceManager(engine); } catch (e) { engine = null; mgr = null; }
    return engine;
  }

  function startAmbient() {
    const e = ensure();
    if (!e || ambient) return;
    try { ambient = createAmbient(e, ctx); } catch (err) { ambient = null; }
    try { music = createMusic(e, ctx, MAP_VARIANT); music.setVolume(musicVol); } catch (err) { music = null; }
    try { reverb = createReverb(e, ctx, MAP_VARIANT); } catch (err) { reverb = null; }
    try { radio = createRadio(e, ctx); } catch (err) { radio = null; }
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

  function recipeFor(name) {
    if (BUILDERS[name]) return getRecipe(name);          // fresh random layers each time
    let r = recipes.get(name);
    if (!r) { r = getRecipe(name); if (r) recipes.set(name, r); }
    return r;
  }

  function play(name, position, opts) {
    try {
      if (name === 'rain_loop') {            // persistent, started once
        if (!loops.has(name)) { ensure(); loops.set(name, { want: true, handle: null }); startLoops(); }
        return;
      }
      const e = engine || ensure();
      if (!e || !mgr) return;
      const ac = e.ac;
      if (ac.state === 'closed') return;
      if (!acOverride && ac.state !== 'running') { mgr.skipped++; wake(false); return; }   // a stalled clock would queue sounds
      const recipe = recipeFor(name);
      if (!recipe) return;
      const now = ac.currentTime;
      const gap = MIN_GAP[name];
      if (gap && last[name] !== undefined && now - last[name] < gap) return;

      // distance model
      let gain = (recipe.vol == null ? 1 : recipe.vol) * (opts && opts.volume != null ? opts.volume : 1);
      let dist = 0, pan = 0, atten = 1, clear = 1;
      const cam = ctx.camera;
      if (position && cam) {
        const dx = position.x - cam.position.x, dy = position.y - cam.position.y, dz = position.z - cam.position.z;
        dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist > recipe.max) return;
        atten = recipe.ref / (recipe.ref + recipe.roll * Math.max(0, dist - recipe.ref));
        gain *= atten;
        if (gain < 0.01) return;
        // camera right vector (yaw only)
        const yaw = cam.rotation.y;
        const rx = Math.cos(yaw), rz = -Math.sin(yaw);
        const hl = Math.hypot(dx, dz);
        if (hl > 0.001) pan = ((dx * rx + dz * rz) / hl) * Math.min(1, hl / 3) * 0.9;
        clear = space.block(name, position, dist, now);       // Wand dazwischen: leiser und dumpfer
        gain *= clear;
        // distant duplicates inside one audio block are inaudible as separate sounds
        if (dist > 40 && skipFar[name] !== undefined && now - skipFar[name] < 0.04) { mgr.dropped++; return; }
        if (dist > 40) skipFar[name] = now;
      }

      // voice budget: per-category and total caps, quietest / lowest priority goes first
      const cat = categoryOf(name);
      const pri = recipe.pri == null ? 1 : recipe.pri;
      const score = atten * PRI_W[Math.max(0, Math.min(3, pri))];
      if (!mgr.admit(cat, score, now)) return;

      const t = now + 0.005 + ((opts && opts.delay) || 0);
      // output chain: gain -> [lowpass] -> [pan] -> sfx bus (helper nodes come from the pool)
      const pool = e.pool;
      const out = pool.gain();
      out.gain.value = Math.min(gain, 12);
      let tail = out, lp = null, pn = null;
      if (position && recipe.lp && (dist > 18 || clear < 1)) {
        lp = pool.filter();
        lp.type = 'lowpass';
        lp.frequency.value = Math.max(700, Math.min(16000, 16000 / (1 + dist / 28)) * (clear < 1 ? clear * clear * 0.6 : 1));
        lp.Q.value = 0.5;
        tail.connect(lp);
        tail = lp;
      }
      if (Math.abs(pan) > 0.02 && (pn = pool.panner())) {
        pn.pan.value = pan;
        tail.connect(pn);
        tail = pn;
      }
      tail.connect(e.sfx);

      const t0 = t + travel(cat, dist);      // Schall braucht Zeit

      const v = { cat, score, out, lp, pan: pn, layers: [], live: 0, end: t0, killAt: 0, freed: false };
      const end = e.layers(recipe.layers, t0, out, {
        pitch: (opts && opts.pitch) || 1,
        scale: (opts && opts.scale) || 1,
        far: dist > 60 || mgr.busy,          // skip detail layers when far away or when the budget is nearly full
        voice: v,
      });
      last[name] = now;
      v.end = end + 0.1;
      if (v.live <= 0) mgr.release(v); else mgr.add(v);
    } catch (err) { /* audio must never break the game */ }
  }

  // ---------------------------------------------------------------- game events
  const ev = ctx.events;
  ev.on('footstep', ({ actor, water, sprint }) => {
    if (!actor) return;
    const name = stepSound(ctx, actor, water);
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
  ev.on('pause', () => { hold(true); try { engine && engine.ac.suspend(); } catch (e) { /* ignore */ } });
  ev.on('resume', () => { hold(false); try { engine && engine.ac.resume().catch(() => {}); } catch (e) { /* ignore */ } });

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
    /** Background music volume 0..1 (own bus `engine.music`, independent of sfx/ambience). */
    setMusicVolume(v) { musicVol = Math.max(0, Math.min(1, +v || 0)); if (music) music.setVolume(musicVol); },
    getMusicVolume() { return musicVol; },
    engineStop(key) { try { if (engines) engines.stop(key); } catch (err) { /* ignore */ } },
    update(dt) {
      try {
        if (engine && !acOverride && engine.ac.state === 'closed') {     // context was closed from outside: start over
          dropClosed(); try { radio && radio.dispose(); } catch (e2) { /* ignore */ } engine = mgr = ambient = engines = music = reverb = radio = null;
          for (const l of loops.values()) l.handle = null;
          ensure();
        }
        if (!engine || engine.ac.state !== 'running') { wake(false); return; }
        mgr.sweep(engine.ac.currentTime);
        space.frame(engine.ac.currentTime);
        startLoops();
        if (!ambient) startAmbient();
        if (ambient) ambient.update(dt, mgr.busy);
        if (music) music.update(dt);
        if (reverb) reverb.update(dt);
        if (radio) radio.update(dt);
      } catch (err) { /* audio must never break the game */ }
    },
    /** Numbers for the performance report (js/ui/perfmon.js). */
    stats() {
      if (!mgr) return { peak: 0, active: 0, dropped: 0, stolen: 0, skipped: 0, state: engine ? engine.ac.state : 'none', cap: TOTAL_CAP, pooled: 0, made: 0, reused: 0, byCat: {} };
      const p = engine.pool;
      return { peak: mgr.peak, active: mgr.count, dropped: mgr.dropped, stolen: mgr.stolen, skipped: mgr.skipped, state: engine.ac.state, cap: TOTAL_CAP, caps: CAPS, pooled: p.pooled, made: p.made, reused: p.reused, byCat: mgr.byCat, radio: radio ? radio.stats : null };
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
