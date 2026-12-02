// Low-level WebAudio helpers: master bus, cached noise buffers, layer rendering (pooled helper nodes).
import { NodePool } from './pool.js';
import { levels, onLevels } from './levels.js';

const FILTER = { lp: 'lowpass', bp: 'bandpass', hp: 'highpass' };
const OSC = { sine: 'sine', square: 'square', saw: 'sawtooth', tri: 'triangle' };

export class Engine {
  constructor(ac) {
    this.ac = ac;
    this.master = ac.createGain();
    this.master.gain.value = 0.7;
    // limiter-ish compressor so stacked explosions / gunfire never clip
    this.comp = ac.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.knee.value = 12;
    this.comp.ratio.value = 6;
    this.comp.attack.value = 0.003;
    this.comp.release.value = 0.2;
    this.master.connect(this.comp);
    this.comp.connect(ac.destination);

    this.sfx = ac.createGain();
    this.sfx.gain.value = 1;
    this.sfx.connect(this.master);
    this.amb = ac.createGain();
    this.amb.gain.value = 0.5;
    this.amb.connect(this.master);

    const apply = () => {   // user volume sliders: master x0.7, effects x1, atmosphere x0.5 (base values)
      const t = ac.currentTime;
      this.master.gain.setTargetAtTime(0.7 * levels.master, t, 0.02);
      this.sfx.gain.setTargetAtTime(levels.sfx, t, 0.02);
      this.amb.gain.setTargetAtTime(0.5 * levels.amb, t, 0.02);
    };
    this.master.gain.value = 0.7 * levels.master; this.sfx.gain.value = levels.sfx; this.amb.gain.value = 0.5 * levels.amb;
    onLevels(apply);

    this.buffers = {};
    this.pool = new NodePool(ac);
    this.hasPan = this.pool.hasPan;
    this.onVoiceEnd = null;
    this.noise('w'); this.noise('p'); this.noise('b');   // build once up front, never during a fight
  }

  /** Cached noise: 'w' white, 'p' pink, 'b' brown. 3 s mono. */
  noise(kind) {
    let buf = this.buffers[kind];
    if (buf) return buf;
    const ac = this.ac;
    const len = Math.floor(ac.sampleRate * 3);
    buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    if (kind === 'w') {
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } else if (kind === 'b') {
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = last * 3.5;
      }
    } else {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    }
    this.buffers[kind] = buf;
    return buf;
  }

  /** Looping noise source (for ambience). */
  loopNoise(kind) {
    const s = this.ac.createBufferSource();
    s.buffer = this.noise(kind);
    s.loop = true;
    s.start(0, Math.random() * 2);
    return s;
  }

  /**
   * Render recipe layers into `out`, starting at time t. Returns the time the last layer ends.
   * opts: { pitch (freq multiplier), scale (time multiplier), far (skip `hi` layers), vol,
   *         voice (bookkeeping object from the voice manager: collects layer records) }
   */
  layers(layers, t, out, opts = {}) {
    const ac = this.ac, pool = this.pool, voice = opts.voice || null;
    const pitch = opts.pitch || 1, scale = opts.scale || 1, far = !!opts.far, vol = opts.vol == null ? 1 : opts.vol;
    let end = t;
    for (let i = 0; i < layers.length; i++) {
      const L = layers[i];
      if (far && L.hi) continue;
      const v = L.v * vol;
      if (v < 0.004) continue;
      const jit = L.r ? 1 + (Math.random() * 2 - 1) * L.r : 1;
      const f1 = L.f * pitch * jit, f2 = L.f2 ? L.f2 * pitch * jit : 0;
      const t0 = t + (L.at || 0) * scale;
      const a = Math.max(0.001, (L.a || 0.002) * scale), d = Math.max(0.01, L.d * scale);
      const g = pool.gain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(v, t0 + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
      g.connect(out);
      let src, flt = null;
      if (L.n) {
        src = ac.createBufferSource();
        src.buffer = this.noise(L.n);
        flt = pool.filter();
        flt.type = FILTER[L.ft] || 'lowpass';
        flt.Q.value = L.q || 0.7;
        flt.frequency.setValueAtTime(f1, t0);
        if (f2) flt.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + a + d);
        src.connect(flt);
        flt.connect(g);
        src.start(t0, Math.random() * 0.9);
      } else {
        src = ac.createOscillator();
        src.type = OSC[L.t] || 'sine';
        src.frequency.setValueAtTime(f1, t0);
        if (f2) src.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + a + d);
        if (L.flt) {
          flt = pool.filter();
          flt.type = 'bandpass';
          flt.frequency.value = L.flt.f * pitch;
          flt.Q.value = L.flt.q || 1;
          src.connect(flt);
          flt.connect(g);
        } else {
          src.connect(g);
        }
        src.start(t0);
      }
      src.stop(t0 + a + d + 0.05);
      if (voice) {
        const rec = { src, flt, g, done: false };
        voice.layers.push(rec);
        voice.live++;
        src.onended = () => this.freeLayer(voice, rec, false);
      }
      if (t0 + a + d > end) end = t0 + a + d;
    }
    return end;
  }

  /** Disconnect one layer and return its helper nodes to the pool. Idempotent. */
  freeLayer(voice, rec, force) {
    if (rec.done) return;
    rec.done = true;
    rec.src.onended = null;
    if (force) { try { rec.src.stop(); } catch (e) { /* not started yet */ } }
    try { rec.src.disconnect(); } catch (e) { /* ignore */ }
    this.pool.release('f', rec.flt);
    this.pool.release('g', rec.g);
    rec.src = rec.flt = rec.g = null;
    if (--voice.live <= 0 && this.onVoiceEnd) this.onVoiceEnd(voice);
  }
}
