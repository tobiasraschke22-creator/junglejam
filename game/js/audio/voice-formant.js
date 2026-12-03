// Procedural call syllables (formant synthesis): turns a short German text into vowel/consonant sounds.
// A sawtooth "voice" runs through two band-pass formants per vowel; consonants are short noise bursts.
// Output goes to `dest` (a node chain built by voice.js: distance, pan, radio filter). Returns the duration in s.
const VOWELS = {           // [F1, F2] Hz
  a: [750, 1250], e: [480, 1900], i: [300, 2300], o: [500, 900], u: [330, 800],
  ä: [550, 1800], ö: [450, 1500], ü: [300, 1650],
};
const BURST = { s: [6500, 0.09], z: [5500, 0.07], f: [4500, 0.08], h: [2500, 0.06], k: [2000, 0.04], t: [3500, 0.035], p: [1200, 0.035], g: [1500, 0.04], d: [2800, 0.035], b: [900, 0.035], c: [4000, 0.07] };

/** Split text into events: { v: [f1,f2] } vowel, { n: [freq, dur] } noise, { gap: s } pause. */
export function syllables(text) {
  const t = text.toLowerCase().replace(/ß/g, 's').replace(/sch/g, 'c').replace(/ei/g, 'a').replace(/eu/g, 'o').replace(/ie/g, 'i');
  const out = [];
  for (const ch of t) {
    if (VOWELS[ch]) out.push({ v: VOWELS[ch] });
    else if (BURST[ch]) out.push({ n: BURST[ch] });
    else if ('lmnrwjvxy'.includes(ch)) out.push({ v: [380, 1100], short: true });
    else if (ch === ' ') out.push({ gap: 0.05 });
    else if (ch === '!' || ch === '?') out.push({ gap: 0.02 });
  }
  return out;
}

export function speakFormant(e, text, dest, pitch, startAt) {
  const ac = e.ac;
  let t = startAt;
  const evs = syllables(text);
  for (let i = 0; i < evs.length; i++) {
    const ev = evs[i];
    if (ev.gap) { t += ev.gap; continue; }
    if (ev.n) {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = e.noise('w'); f.type = 'bandpass'; f.frequency.value = ev.n[0]; f.Q.value = 1.2;
      g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + ev.n[1]);
      s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5, ev.n[1] + 0.02);
      t += ev.n[1] * 0.8;
      continue;
    }
    const d = ev.short ? 0.045 : 0.1 + (i === evs.length - 1 ? 0.06 : 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(pitch * 1.08, t); o.frequency.linearRampToValueAtTime(pitch * (i === evs.length - 1 ? 0.88 : 1), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(ev.short ? 0.5 : 0.9, t + 0.015); g.gain.linearRampToValueAtTime(0.0001, t + d);
    for (const fr of ev.v) {
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fr; f.Q.value = 5;
      o.connect(f); f.connect(g);
    }
    g.connect(dest); o.start(t); o.stop(t + d + 0.02);
    t += d * 0.9;
  }
  return t - startAt;
}
