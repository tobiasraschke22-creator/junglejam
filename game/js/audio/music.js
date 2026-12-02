// Generative background music (WebAudio only): slow pad chords per map mood, a pulse and a tense drone that fade in
// with the combat intensity. Own bus `e.music` -> master; volume via setVolume(0..1).
import { moodFor, createIntensity } from './mood.js';

const LOOKAHEAD = 0.7;
const BASE = 0.2;                       // discreet by design

export function createMusic(e, ctx, variant) {
  const ac = e.ac;
  const mood = moodFor(variant);
  const inten = createIntensity(ctx);
  const bus = ac.createGain();
  bus.gain.value = 0;
  bus.connect(e.amb || e.master);   // atmosphere bus: follows the Atmosphäre slider
  e.music = bus;
  let userVol = 0.5, level = 0;
  let nextBar = 0, beat = 0, degree = 0;
  const beatLen = 60 / mood.bpm;
  const hz = (deg, oct = 0) => mood.root * Math.pow(2, (mood.scale[((deg % mood.scale.length) + mood.scale.length) % mood.scale.length] / 12) + oct + Math.floor(deg / mood.scale.length));

  // tense drone: root + minor second, only audible in a fight
  const droneGain = ac.createGain();
  droneGain.gain.value = 0;
  const droneLp = ac.createBiquadFilter();
  droneLp.type = 'lowpass'; droneLp.frequency.value = 420;
  droneLp.connect(droneGain); droneGain.connect(bus);
  for (const [mul, type] of [[1, 'sawtooth'], [1.0595, 'sawtooth'], [0.5, 'sine']]) {
    const o = ac.createOscillator();
    o.type = type; o.frequency.value = mood.root * 2 * mul;
    const g = ac.createGain(); g.gain.value = type === 'sine' ? 0.5 : 0.18;
    o.connect(g); g.connect(droneLp); o.start();
  }

  function pad(t, dur, vol) {
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = mood.bright; lp.Q.value = 0.4;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0, t + dur * 1.15);
    lp.connect(g); g.connect(bus);
    for (const [off, det] of [[0, -4], [2, 3], [4, 0]]) {
      const o = ac.createOscillator();
      o.type = mood.wave; o.frequency.value = hz(degree + off, 1); o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur * 1.2);
    }
  }

  function thump(t, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(mood.root * 1.6, t);
    o.frequency.exponentialRampToValueAtTime(mood.root * 0.6, t + 0.18);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.3);
  }

  function tick(t, vol) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = e.noise('w');
    f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 3;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random() * 2, 0.07);
  }

  function schedule(until) {
    while (nextBar < until) {
      const i = inten.value, t = nextBar;
      if (beat % 4 === 0) {
        degree = Math.max(-2, Math.min(5, degree + [-2, -1, 0, 1, 2][Math.floor(Math.random() * 5)]));
        pad(t, beatLen * 4, 0.16 * (1 - i * 0.35));
      }
      if (i > 0.22) thump(t, 0.28 * i + 0.05);
      if (i > 0.5 && beat % 2 === 1) tick(t + beatLen * 0.5, 0.05 * i);
      if (i > 0.7 && beat % 4 === 2) thump(t + beatLen * 0.5, 0.18 * i);
      beat++; nextBar += beatLen;
    }
  }

  return {
    intensity: inten,
    setVolume(v) { userVol = Math.max(0, Math.min(1, +v || 0)); },
    getVolume() { return userVol; },
    update(dt) {
      inten.update(dt);
      const target = !inten.started ? 0.35 : inten.over ? 0.45 : 0.7 + 0.3 * inten.value;
      level += (target - level) * Math.min(1, dt * 0.8);
      const now = ac.currentTime;
      bus.gain.setTargetAtTime(userVol * level * BASE * 6, now, 0.25);
      droneGain.gain.setTargetAtTime(Math.max(0, inten.value - 0.3) * 0.22, now, 1.2);
      if (nextBar < now) nextBar = now + 0.1;
      schedule(now + LOOKAHEAD);
    },
  };
}
