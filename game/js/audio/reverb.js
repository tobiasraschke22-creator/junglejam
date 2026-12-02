// Room reverb: ConvolverNode with a generated impulse response, a send from the sfx bus and a wet level that follows
// how enclosed the listener is (ceiling ray upwards + four short horizontal rays; caves and city maps get a base level).
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const DIRS = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)];
const OPTS = { terrain: false, actors: false };

function impulse(ac, seconds, damp) {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const k = 0.15 + t * damp;                                // later reflections get darker
      lp += (Math.random() * 2 - 1 - lp) * Math.min(1, 1 - k * 0.9);
      d[i] = lp * Math.pow(1 - t, 3.2) * (i < 400 ? i / 400 : 1);
    }
  }
  return buf;
}

export function createReverb(e, ctx, variant) {
  const ac = e.ac, id = String(variant || '');
  const cave = id === 'jungle-caves', city = id.startsWith('berlin') || id.startsWith('urban');
  const conv = ac.createConvolver();
  conv.buffer = impulse(ac, cave ? 2.6 : city ? 1.4 : 1.0, cave ? 0.6 : 0.8);
  const send = ac.createGain(); send.gain.value = 0.6;
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
  const wet = ac.createGain(); wet.gain.value = 0;
  e.sfx.connect(send); send.connect(hp); hp.connect(conv); conv.connect(wet); wet.connect(e.master);
  const base = cave ? 0.5 : city ? 0.07 : 0;
  let timer = 0, target = base, cur = 0;
  const S = { enclosure: 0, ceiling: 99 };

  function probe() {
    const cam = ctx.camera;
    if (!cam || !ctx.physics) return;
    const o = cam.position;
    const up = ctx.physics.raycast(o, UP, 14, OPTS);
    S.ceiling = up ? up.distance : 99;
    let walls = 0;
    for (const d of DIRS) if (ctx.physics.raycast(o, d, 9, OPTS)) walls++;
    S.enclosure = walls / 4;
    const roof = S.ceiling < 14 ? Math.min(1, Math.max(0, (14 - S.ceiling) / 10)) : 0;
    const room = roof * (0.35 + 0.65 * S.enclosure);
    target = Math.max(base, Math.min(0.9, room * 0.9 + (city ? S.enclosure * 0.18 : 0)));
  }

  return {
    state: S,
    update(dt) {
      timer -= dt;
      if (timer <= 0) { timer = 0.2; try { probe(); } catch (err) { target = base; } }
      cur += (target - cur) * Math.min(1, dt * 3);
      wet.gain.setTargetAtTime(cur * 0.8, ac.currentTime, 0.1);
    },
    wetLevel: () => cur,
  };
}
