// Tropical rain bed: broadband hiss + patter + low roar with slow gusts. Returns { stop() }.
export function createRainBed(e) {
  const ac = e.ac;
  const out = ac.createGain();
  out.gain.value = 0;
  out.gain.setTargetAtTime(0.28, ac.currentTime, 1.2);   // fade in; quiet enough not to mask gunfire
  out.connect(e.amb);
  const nodes = [];
  const lfo = (freq, depth, target) => {
    const o = ac.createOscillator(); o.frequency.value = freq;
    const g = ac.createGain(); g.gain.value = depth;
    o.connect(g); g.connect(target); o.start(); nodes.push(o);
  };
  // hiss
  const s1 = e.loopNoise('w');
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9500;
  const g1 = ac.createGain(); g1.gain.value = 0.22;
  s1.connect(hp); hp.connect(lp); lp.connect(g1); g1.connect(out);
  lfo(0.11, 0.07, g1.gain);                                // gusts
  lfo(0.07, 1200, lp.frequency);
  // leaf patter
  const s2 = e.loopNoise('p');
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.7;
  const g2 = ac.createGain(); g2.gain.value = 0.14;
  s2.connect(bp); bp.connect(g2); g2.connect(out);
  lfo(14, 0.05, g2.gain); lfo(0.17, 0.05, g2.gain);
  // low roar of heavy rain
  const s3 = e.loopNoise('b');
  const lp3 = ac.createBiquadFilter(); lp3.type = 'lowpass'; lp3.frequency.value = 500;
  const g3 = ac.createGain(); g3.gain.value = 0.2;
  s3.connect(lp3); lp3.connect(g3); g3.connect(out);
  lfo(0.09, 0.07, g3.gain);
  nodes.push(s1, s2, s3);
  return {
    stop() {
      out.gain.setTargetAtTime(0, ac.currentTime, 0.5);
      setTimeout(() => { for (const n of nodes) { try { n.stop(); } catch (err) { /* ignore */ } } try { out.disconnect(); } catch (err) { /* ignore */ } }, 2500);
    },
  };
}
