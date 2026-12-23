// Quiet jungle bed: insects, wind, river (near the river only) and random birds.
import { riverX, FEATURES } from '../world/layout.js';
import { MAP_VARIANT } from '../maps/active.js';
import { createTownAmbient } from './ambient-town.js';

export function createAmbient(e, ctx) {
  if (MAP_VARIANT === 'urban-altstadt') return createTownAmbient(e, ctx);   // wind, flies and a far town murmur instead of the jungle bed
  const ac = e.ac;
  const bus = ac.createGain();
  bus.gain.value = 0.5;
  bus.connect(e.amb);

  const lfo = (freq, depth, target) => {
    const o = ac.createOscillator();
    o.frequency.value = freq;
    const g = ac.createGain();
    g.gain.value = depth;
    o.connect(g);
    g.connect(target);
    o.start();
    return o;
  };

  // --- insects (cicada shimmer in two bands)
  const insect = (freq, q, base, mod, modDepth, slow) => {
    const src = e.loopNoise('w');
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    const g = ac.createGain();
    g.gain.value = base;
    src.connect(bp); bp.connect(g); g.connect(bus);
    lfo(mod, modDepth, g.gain);
    lfo(slow, base * 0.6, g.gain);
  };
  const works=MAP_VARIANT==='eisenwald';
  const mark=works||MAP_VARIANT.startsWith('kiefernbruch');
  // A loose shutter rings in the wind. Position the source at the nearest hall.
  let metalTimer=4;
  function shutter(p){
    const hall=p.z<0?[-16,-16]:[11,17];
    const d=Math.hypot(p.x-hall[0],p.z-hall[1]);
    if(d>56)return;
    const source=ac.createPanner();
    source.panningModel='equalpower';source.refDistance=6;source.rolloffFactor=1.4;
    source.setPosition(hall[0],5,hall[1]);source.connect(bus);
    for(const f of [224,361,645]){
      const o=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime;
      o.frequency.value=f;
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.exponentialRampToValueAtTime(.033,t+.015);
      gain.gain.exponentialRampToValueAtTime(.0001,t+1.6);
      o.connect(gain);gain.connect(source);o.start(t);o.stop(t+1.7);
    }
  }
  if (FEATURES.snow) { /* Winter: keine Insekten */ } else if(!mark){
  insect(5200, 7, 0.05, 41, 0.035, 0.11);
  insect(3600, 6, 0.04, 29, 0.025, 0.07);
  insect(7600, 8, 0.025, 53, 0.02, 0.17);

  }else{
    insect(3700,5,.011,9,.004,.13);
  }
  function owl(){
   for(const [delay,freq,length] of [[0,511,.42],[.79,433,.91]]){
    const t=ac.currentTime+delay,o=ac.createOscillator(),v=ac.createGain();
    o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*.83,t+length);
    v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.052,t+.08);v.gain.exponentialRampToValueAtTime(.0001,t+length);
    o.connect(v);v.connect(bus);o.start(t);o.stop(t+length+.02);
   }
  }
  // --- wind + leaf rustle
  {
    const src = e.loopNoise('b');
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = ac.createGain();
    g.gain.value = 0.16;
    src.connect(lp); lp.connect(g); g.connect(bus);
    lfo(0.08, 180, lp.frequency);
    lfo(0.05, 0.07, g.gain);
    const r = e.loopNoise('p');
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.5;
    const rg = ac.createGain();
    rg.gain.value = 0.045;
    r.connect(bp); bp.connect(rg); rg.connect(bus);
    lfo(0.21, 0.03, rg.gain);
  }

  // --- river (volume follows distance to the river)
  const riverGain = ac.createGain();
  riverGain.gain.value = 0;
  {
    const src = e.loopNoise('p');
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.4;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3200;
    src.connect(bp); bp.connect(lp); lp.connect(riverGain); riverGain.connect(bus);
    lfo(0.3, 0.05, riverGain.gain);
  }

  // --- birds
  const chirp = () => {
    if (FEATURES.snow && Math.random() < 0.8) return;                       // Winter: nur selten ein Vogel
    try { chirpNow(); } catch (err) { /* context closed or suspended: skip this bird */ }
  };
  const chirpNow = () => {
    const t = ac.currentTime + 0.02;
    const kind = Math.random();
    const o = ac.createOscillator();
    o.type = 'sine';
    const g = ac.createGain();
    const pan = e.hasPan ? ac.createStereoPanner() : null;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = rndr(2500, 6000);
    o.connect(g); g.connect(lp);
    if (pan) { pan.pan.value = rndr(-0.9, 0.9); lp.connect(pan); pan.connect(bus); } else lp.connect(bus);
    const vol = rndr(0.03, 0.09);
    g.gain.setValueAtTime(0.0001, t);
    let end = t;
    if (kind < 0.5) {
      // trill of short rising notes
      const n = 3 + Math.floor(Math.random() * 5);
      const f0 = rndr(2800, 4600), step = 0.045 + Math.random() * 0.03;
      for (let i = 0; i < n; i++) {
        const s = t + i * step;
        o.frequency.setValueAtTime(f0 + i * 60, s);
        o.frequency.exponentialRampToValueAtTime(f0 * rndr(1.15, 1.4) + i * 60, s + step * 0.7);
        g.gain.linearRampToValueAtTime(vol, s + 0.008);
        g.gain.linearRampToValueAtTime(vol * 0.15, s + step * 0.85);
      }
      end = t + n * step + 0.05;
    } else if (kind < 0.85) {
      // two-note whistle with vibrato
      const f0 = rndr(1500, 2400);
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 1.3, t + 0.22);
      o.frequency.setValueAtTime(f0 * 0.8, t + 0.3);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.62, t + 0.62);
      g.gain.linearRampToValueAtTime(vol, t + 0.04);
      g.gain.linearRampToValueAtTime(vol * 0.7, t + 0.22);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.26);
      g.gain.linearRampToValueAtTime(vol, t + 0.32);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.64);
      const v = ac.createOscillator();
      v.frequency.value = 22;
      const vg = ac.createGain();
      vg.gain.value = 40;
      v.connect(vg); vg.connect(o.frequency);
      v.start(t); v.stop(t + 0.7);
      end = t + 0.7;
    } else {
      // raspy tropical squawk
      o.type = 'sawtooth';
      lp.frequency.value = 1400;
      const f0 = rndr(600, 900);
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.6, t + 0.28);
      g.gain.linearRampToValueAtTime(vol * 0.5, t + 0.03);
      g.gain.linearRampToValueAtTime(0.0001, t + 0.3);
      end = t + 0.32;
    }
    g.gain.linearRampToValueAtTime(0.0001, end + 0.02);
    o.start(t);
    o.stop(end + 0.05);
  };

  let nextBird = 1.5;
  let riverT = 0;
  return {
    /** busy: the voice budget is nearly full, so skip the optional birds. */
    update(dt, busy) {
      if(works&&(metalTimer-=dt)<=0){
        metalTimer=rndr(13,32);
        if(!busy&&ctx.player)shutter(ctx.player.position);
      }
      nextBird -= dt;
      if (nextBird <= 0) {
        const dusk=mark&&(['night','dusk'].includes(ctx.settings.timeOfDay)||ctx.nightMix>.4);
        nextBird = dusk?rndr(9,24):mark?rndr(3,10):rndr(1.2,5.5);
        if(dusk&&!busy)owl();
        const burst = busy||dusk ? 0 : Math.random() < 0.3 ? 2 : 1;
        for (let i = 0; i < burst; i++) setTimeout(chirp, i * 180);
      }
      riverT -= dt;
      if (riverT <= 0 && ctx.player) {
        riverT = 0.25;
        const p = ctx.player.position;
        const d = FEATURES.sea?Math.max(0,FEATURES.sea.shore(p.x,p.z)):works?Math.hypot(p.x-34,Math.max(0,Math.abs(p.z)-31))*2:mark?Math.hypot(p.x-34,p.z-18)*2:Math.abs(p.x - riverX(p.z));
        const level = Math.max(0, Math.min(1, 1 - (d - 3) / 50));
        riverGain.gain.setTargetAtTime(level * level * 0.5, ac.currentTime, 0.3);
      }
    },
  };
}

function rndr(a, b) { return a + Math.random() * (b - a); }
