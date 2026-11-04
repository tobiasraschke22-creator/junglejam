// Continuous engine voice for vehicles (pitch follows rpm). One voice per key, created on demand.
const MAX_ENGINES = 6;

export function createEngineVoices(e) {
  const ac = e.ac;
  const voices = new Map();

  function make() {
    const out = ac.createGain();
    out.gain.value = 0;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 1.2;
    const saw = ac.createOscillator(); saw.type = 'sawtooth'; saw.frequency.value = 40;
    const sq = ac.createOscillator(); sq.type = 'square'; sq.frequency.value = 20;
    const sub = ac.createOscillator(); sub.type = 'sine'; sub.frequency.value = 20;
    const g1 = ac.createGain(); g1.gain.value = 0.35;
    const g2 = ac.createGain(); g2.gain.value = 0.18;
    const g3 = ac.createGain(); g3.gain.value = 0.5;
    saw.connect(g1); sq.connect(g2); sub.connect(g3);
    g1.connect(lp); g2.connect(lp); g3.connect(lp);
    const rumble = e.loopNoise('b');
    const rg = ac.createGain(); rg.gain.value = 0.5;
    rumble.connect(rg); rg.connect(lp);
    // slow wobble = uneven combustion
    const lfo = ac.createOscillator(); lfo.frequency.value = 9;
    const lg = ac.createGain(); lg.gain.value = 0.024;
    lfo.connect(lg); lg.connect(out.gain);
    lp.connect(out); out.connect(e.sfx);
    saw.start(); sq.start(); sub.start(); lfo.start();
    return { out, lp, saw, sq, sub, lfo, rumble };
  }

  return {
    /** rpm 0..1, load 0..1, vol 0..1 */
    set(key, rpm, load, vol, pitch = 1) {
      let v = voices.get(key);
      if (!v) {
        if (voices.size >= MAX_ENGINES) return;     // oscillator voices are expensive: only the nearest few
        v = make(); voices.set(key, v);
      }
      const t = ac.currentTime, tc = 0.06;
      const f = (38 + rpm * 70) * pitch;
      v.saw.frequency.setTargetAtTime(f, t, tc);
      v.sq.frequency.setTargetAtTime(f * 0.5, t, tc);
      v.sub.frequency.setTargetAtTime(f * 0.5, t, tc);
      v.lp.frequency.setTargetAtTime((260 + rpm * 900 + load * 700) * (0.5 + 0.5 * pitch), t, tc);
      v.lfo.frequency.setTargetAtTime(6 + rpm * 20, t, 0.1);
      v.out.gain.setTargetAtTime(Math.min(1, vol) * 0.2 * (0.28 + 0.22 * load + 0.12 * rpm) * (pitch < 1 ? 1.5 : 1), t, 0.08);
    },
    stop(key) {
      const v = voices.get(key);
      if (!v) return;
      const t = ac.currentTime;
      v.out.gain.setTargetAtTime(0, t, 0.08);
      voices.delete(key);
      setTimeout(() => { try { v.saw.stop(); v.sq.stop(); v.sub.stop(); v.lfo.stop(); v.rumble.stop(); v.out.disconnect(); } catch (err) { /* ignore */ } }, 600);
    },
  };
}
