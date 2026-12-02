// Altstadt ambience (replaces the jungle bed on urban-altstadt): dry wind between the walls, a faint distant town murmur,
// flies buzzing in and out. No birds, no cicadas. Same call as createAmbient: update(dt, busy).
export function createTownAmbient(e, ctx) {
  const ac = e.ac, bus = ac.createGain();
  bus.gain.value = 0.5;
  bus.connect(e.amb);
  const lfo = (freq, depth, target) => { const o = ac.createOscillator(); o.frequency.value = freq; const g = ac.createGain(); g.gain.value = depth; o.connect(g); g.connect(target); o.start(); };
  const band = (kind, freq, q, gain, type = 'bandpass') => {
    const src = e.loopNoise(kind), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(bus);
    return { f, g };
  };
  const wind = band('b', 380, 0.4, 0.15, 'lowpass');             // wind in the lanes, slow gusts
  lfo(0.07, 160, wind.f.frequency); lfo(0.05, 0.07, wind.g.gain);
  const hiss = band('p', 2600, 0.5, 0.03); lfo(0.17, 0.02, hiss.g.gain);   // sand / dust hiss
  const murmur = band('p', 420, 0.8, 0.045); lfo(0.11, 0.025, murmur.g.gain);   // far crowd
  const hum = band('b', 140, 1.2, 0.03); lfo(0.04, 0.015, hum.g.gain);          // distant traffic / generators
  // flies: buzz bursts at random places left / right
  const fly = () => {
    try {
      const t = ac.currentTime + 0.02, o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
      const pan = e.hasPan ? ac.createStereoPanner() : null, f0 = 150 + Math.random() * 90, dur = 0.7 + Math.random() * 1.6;
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); lp.type = 'lowpass'; lp.frequency.value = 900;
      for (let i = 1; i < 8; i++) o.frequency.linearRampToValueAtTime(f0 * (0.85 + Math.random() * 0.4), t + (dur * i) / 8);
      const v = 0.012 + Math.random() * 0.02;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.15); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(lp);
      if (pan) { pan.pan.value = Math.random() * 1.8 - 0.9; lp.connect(pan); pan.connect(bus); } else lp.connect(bus);
      o.start(t); o.stop(t + dur + 0.05);
    } catch (err) { /* context closed: skip */ }
  };
  let next = 1;
  return {
    update(dt, busy) {
      next -= dt;
      if (next <= 0) { next = 0.8 + Math.random() * 3.2; if (!busy) fly(); }
    },
  };
}
