// Procedural call speech (formant synthesis): turns a short German text into voiced vowels, glides and consonants.
// One sawtooth "glottis" runs through three parallel band-pass formants whose centres glide from sound to sound (smooth
// transitions); consonants are noise bursts (fricatives, plosives with closure) or formant loci (nasals, b/d/g, l/r).
// Output goes to `dest` through a soft limiter (peak < 0.9). `color` 0..2 picks a voice colour. Returns the duration in s.
const VOWELS = {           // [F1, F2, F3] Hz
  a: [760, 1250, 2500], e: [470, 1950, 2600], i: [290, 2300, 3000], o: [490, 900, 2450], u: [330, 780, 2400],
  ä: [560, 1800, 2550], ö: [450, 1500, 2400], ü: [300, 1650, 2300],
};
const LIQUID = {           // voiced continuants: [F1, F2, F3, level, dur]
  m: [250, 1050, 2200, 0.45, 0.07], n: [260, 1450, 2400, 0.45, 0.07], l: [360, 1150, 2800, 0.7, 0.06], r: [420, 1300, 1700, 0.6, 0.06],
  w: [300, 700, 2300, 0.55, 0.05], v: [300, 750, 2300, 0.5, 0.05], j: [280, 2200, 3000, 0.6, 0.05], x: [450, 1500, 2500, 0.4, 0.06], y: [300, 1650, 2300, 0.6, 0.06],
};
const FRIC = { s: [6200, 0.11, 1.0], z: [5400, 0.09, 0.9], f: [4200, 0.09, 0.55], h: [2600, 0.07, 0.5], c: [3400, 0.12, 0.85], q: [2000, 0.05, 0.6] };   // [centre, dur, level]
const PLOS = { p: [1200, 0.04, 0.55], t: [3600, 0.045, 0.7], k: [2000, 0.05, 0.7] };                                                            // unvoiced stops
const VSTOP = { b: [[300, 800, 2200], 0.035, 0.35], d: [[300, 1700, 2600], 0.035, 0.4], g: [[300, 1350, 2300], 0.04, 0.4] };                    // voiced stops: locus
export const COLORS = [
  { s: 0.9, q: 1.0, breath: 0.0, tilt: 0.9 },     // deep, chesty
  { s: 1.0, q: 1.2, breath: 0.1, tilt: 1.0 },     // normal
  { s: 1.12, q: 0.9, breath: 0.25, tilt: 1.15 },  // bright, slightly breathy
];
let curve = null;
function limiter() {
  if (curve) return curve;
  curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) { const x = (i / (curve.length - 1)) * 2 - 1; curve[i] = 0.86 * Math.tanh(1.8 * x); }
  return curve;
}

/** Split text into events (vowel, liquid, fricative, plosive, voiced stop, gap). */
export function syllables(text) {
  const t = text.toLowerCase().replace(/ß/g, 's').replace(/sch/g, 'c').replace(/ei/g, 'ai').replace(/eu/g, 'oi').replace(/ie/g, 'i').replace(/ch/g, 'c').replace(/tz/g, 'z');
  const out = [];
  for (let k = 0; k < t.length; k++) {
    const ch = t[k];
    if (ch === 'a' && t[k + 1] === 'i') { out.push({ v: VOWELS.a }, { v: VOWELS.i, short: true }); k++; }
    else if (ch === 'o' && t[k + 1] === 'i') { out.push({ v: VOWELS.o }, { v: VOWELS.i, short: true }); k++; }
    else if (VOWELS[ch]) out.push({ v: VOWELS[ch] });
    else if (LIQUID[ch]) out.push({ l: LIQUID[ch] });
    else if (FRIC[ch]) out.push({ f: FRIC[ch] });
    else if (PLOS[ch]) out.push({ p: PLOS[ch] });
    else if (VSTOP[ch]) out.push({ b: VSTOP[ch] });
    else if (ch === ' ') out.push({ gap: 0.06 });
    else if (ch === '!' || ch === '?') out.push({ gap: 0.03 });
  }
  return out;
}

function burst(e, dest, t, freq, dur, level, q) {
  const ac = e.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = e.noise('w'); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(level, t + Math.min(0.008, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 1.2, dur + 0.03);
}

export function speakFormant(e, text, dest, pitch, startAt, color = 1) {
  const ac = e.ac, C = COLORS[color % COLORS.length] || COLORS[1];
  const evs = syllables(text);
  const scale = C.s * (1.06 - 0.14 * Math.min(1, Math.max(0, (pitch - 90) / 110)));
  const lim = ac.createWaveShaper(); lim.curve = limiter(); lim.connect(dest);
  const out = ac.createGain(); out.gain.value = 0.5; out.connect(lim);
  const amp = ac.createGain(); amp.gain.value = 0.0001; amp.connect(out);
  const osc = ac.createOscillator(); osc.type = 'sawtooth';
  const fs = [0, 1, 2].map((i) => {
    const f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'bandpass'; f.Q.value = [6, 8, 10][i] * C.q; g.gain.value = [1.5, 1.1, 0.7 * C.tilt][i];
    osc.connect(f); f.connect(g); g.connect(amp);
    return f;
  });
  let t = startAt, level = 0.0001, last = [500, 1500, 2500];
  const nVow = evs.filter((v) => v.v).length;
  let seen = 0;
  const f0 = (at, k) => osc.frequency.setValueAtTime(pitch * k, at);
  osc.frequency.setValueAtTime(pitch * 1.06, startAt);
  const glide = (at, F, tc) => { for (let i = 0; i < 3; i++) { fs[i].frequency.setTargetAtTime(F[i] * scale, at, tc); last[i] = F[i]; } };
  const setAmp = (at, v, ramp) => { amp.gain.setValueAtTime(level, at); amp.gain.linearRampToValueAtTime(v, at + ramp); level = v; };
  glide(startAt, last, 0.001);
  for (let i = 0; i < evs.length; i++) {
    const ev = evs[i], nxt = evs[i + 1];
    if (ev.gap) { setAmp(t, 0.0001, 0.02); t += ev.gap; continue; }
    if (ev.v) {
      seen++;
      const lastV = seen === nVow, d = (ev.short ? 0.05 : 0.11) + (lastV ? 0.07 : 0);
      glide(t, ev.v, 0.018);
      setAmp(t, ev.short ? 0.55 : 0.95, 0.018);
      const k = lastV ? 0.84 : (seen === 1 ? 1.1 : 1.0 - 0.015 * seen);      // stress on the first vowel, fall at the end
      osc.frequency.linearRampToValueAtTime(pitch * k, t + d);
      t += d;
      if (!nxt || nxt.gap) setAmp(t, 0.0001, 0.05);
      else setAmp(t, 0.4, 0.03);                                           // keep some voicing between sounds (smooth link)
    } else if (ev.l) {
      const [a, b, c, lv, d] = ev.l; glide(t, [a, b, c], 0.014); setAmp(t, lv, 0.014); t += d;
    } else if (ev.f) {
      const [fr, d, lv] = ev.f; setAmp(t, 0.12, 0.01);
      burst(e, out, t, fr, d, lv * (0.55 + C.breath), 1.6); t += d * 0.85;
    } else if (ev.p) {
      const [fr, d, lv] = ev.p; setAmp(t, 0.0001, 0.008); t += 0.035;     // closure
      burst(e, out, t, fr, d * 1.6, lv * 0.95, 1.4); setAmp(t, 0.15, 0.01); t += d * 1.3;
    } else if (ev.b) {
      const [F, d, lv] = ev.b; glide(t, F, 0.01); setAmp(t, 0.25, 0.01); t += 0.03;
      burst(e, out, t, F[1] + 700, d, lv * 0.7, 1.2); setAmp(t, 0.5, 0.01); t += d;
    }
  }
  amp.gain.setValueAtTime(level, t); amp.gain.linearRampToValueAtTime(0.0001, t + 0.04);
  const end = t + 0.08;
  osc.start(startAt); osc.stop(end + 0.05);
  osc.onended = () => { try { out.disconnect(); lim.disconnect(); } catch (err) { /* ignore */ } };
  return end - startAt;
}
