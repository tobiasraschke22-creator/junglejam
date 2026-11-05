// Levolution effects: big long-lived dust cloud (one Points draw call, only drawn after the event), camera shake,
// the on-screen banner and the small tower health bar.
import * as THREE from 'three';
import { registerSounds } from './sounds.js';

const N = 380;
const VERT = `
attribute vec3 aCol; attribute float aSize; attribute float aAlpha;
uniform float uScale; varying vec3 vCol; varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float z = max(0.1, -mv.z);
  gl_PointSize = clamp(aSize * uScale / z, 0.0, 900.0);
  vCol = aCol; vA = aAlpha * smoothstep(2.0, 16.0, z);   // never blind the camera sitting inside a puff
}`;
const FRAG = `
varying vec3 vCol; varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  float n = 0.78 + 0.22 * sin(c.x * 17.0 + c.y * 11.0) * cos(c.y * 13.0 - c.x * 7.0);
  float a = smoothstep(1.0, 0.15, d) * n * vA;
  if (a < 0.008) discard;
  gl_FragColor = vec4(vCol, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const CSS = `
#levo-banner{position:fixed;left:0;right:0;top:15%;text-align:center;z-index:70;pointer-events:none;opacity:0;font-family:Impact,'Arial Black',sans-serif;padding:0 16px}
#levo-banner small{display:block;letter-spacing:.55em;font-size:clamp(10px,1.6vw,15px);color:#ffb347;margin-bottom:.5em;text-shadow:0 1px 3px #000}
#levo-banner b{display:block;font-size:clamp(22px,5.6vw,58px);letter-spacing:.07em;color:#fff;text-shadow:0 0 22px #ff4a1c,0 3px 0 #7a1200,0 0 3px #000}
#levo-banner.go{animation:levo-in 5s ease-out forwards}
@keyframes levo-in{0%{opacity:0;transform:scale(1.4)}7%{opacity:1;transform:scale(1)}78%{opacity:1}100%{opacity:0}}
#levo-hp{position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:60;pointer-events:none;opacity:0;transition:opacity .4s;width:min(240px,50vw);text-align:center;font:700 11px/1.2 system-ui,sans-serif;letter-spacing:.18em;color:#f3e6d0;text-shadow:0 1px 2px #000}
#levo-hp.on{opacity:1}
#levo-hp i{display:block;height:5px;margin-top:3px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.35)}
#levo-hp i u{display:block;height:100%;width:100%;background:linear-gradient(90deg,#ff7a2a,#ffd35a);transform-origin:left}`;

/** opts.title = label of the small health bar (default Fernsehturm). */
export function createLevoFx(ctx, opts = {}) {
  registerSounds();
  // ---------------------------------------------------------------- DOM
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  const banner = document.createElement('div');
  banner.id = 'levo-banner';
  banner.innerHTML = '<small>LEVOLUTION</small><b></b>';
  document.body.appendChild(banner);
  const hp = document.createElement('div');
  hp.id = 'levo-hp';
  hp.innerHTML = (opts.title || 'FERNSEHTURM') + '<i><u></u></i>';
  document.body.appendChild(hp);
  let hpT = 0;

  // ---------------------------------------------------------------- dust cloud
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), alpha = new Float32Array(N);
  const vel = new Float32Array(N * 3), life = new Float32Array(N), maxL = new Float32Array(N);
  const s0 = new Float32Array(N), s1 = new Float32Array(N), a0 = new Float32Array(N), drag = new Float32Array(N), rise = new Float32Array(N);
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -1000;
  const geo = new THREE.BufferGeometry();
  const dyn = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', dyn(pos, 3)); geo.setAttribute('aCol', dyn(col, 3));
  geo.setAttribute('aSize', dyn(size, 1)); geo.setAttribute('aAlpha', dyn(alpha, 1));
  geo.setDrawRange(0, 0);                       // nothing drawn (and no draw call) until the first puff
  const mat = new THREE.ShaderMaterial({ uniforms: { uScale: { value: 600 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.renderOrder = 6; points.name = 'levo-dust';
  ctx.scene.add(points);
  let head = 0, active = 0;
  const rnd = Math.random;
  const _v2 = new THREE.Vector2();
  const _c = new THREE.Color();

  /** opts: { speed, up, size0, size1, life, rgb, alpha, drag, rise, spread } -- a ring/blob of slow big puffs. */
  function cloud(x, y, z, n, o = {}) {
    geo.setDrawRange(0, N);
    const speed = o.speed ?? 8, up = o.up ?? 3, spread = o.spread ?? 2;
    for (let k = 0; k < n; k++) {
      const i = head; head = (head + 1) % N;
      const a = rnd() * 6.283, sp = speed * (0.35 + rnd() * 0.75);
      pos[i * 3] = x + (rnd() - 0.5) * spread; pos[i * 3 + 1] = y + rnd() * 0.8; pos[i * 3 + 2] = z + (rnd() - 0.5) * spread;
      vel[i * 3] = Math.cos(a) * sp; vel[i * 3 + 1] = up * (0.3 + rnd()); vel[i * 3 + 2] = Math.sin(a) * sp;
      const sh = 0.82 + rnd() * 0.3, rgb = o.rgb || [0.64, 0.61, 0.56];
      _c.setRGB(rgb[0] * sh, rgb[1] * sh, rgb[2] * sh, THREE.SRGBColorSpace);
      col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
      life[i] = maxL[i] = (o.life ?? 8) * (0.7 + rnd() * 0.5);
      s0[i] = (o.size0 ?? 3) * (0.7 + rnd() * 0.6); s1[i] = (o.size1 ?? 16) * (0.7 + rnd() * 0.6);
      a0[i] = o.alpha ?? 0.5; drag[i] = o.drag ?? 0.9; rise[i] = o.rise ?? 0.35;
      size[i] = s0[i]; alpha[i] = 0;
    }
  }

  // ---------------------------------------------------------------- camera shake
  const shakes = [];
  const cam = ctx.camera;
  /** amp in "metres of jitter" at the listener, dur in s; `at` (Vector3) attenuates with distance. */
  function shake(amp, dur, at, reach = 260) {
    let f = 1;
    if (at && ctx.player) f = Math.max(0.12, 1 - Math.hypot(at.x - ctx.player.position.x, at.z - ctx.player.position.z) / reach);
    shakes.push({ amp: amp * f, dur, t: 0, ph: rnd() * 10 });
  }

  function update(dt) {
    mat.uniforms.uScale.value = ctx.renderer.getDrawingBufferSize(_v2).y / (2 * Math.tan((cam.fov * Math.PI) / 360));
    if (active > 0 || head > 0) {
      let any = 0;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { alpha[i] = 0; size[i] = 0; pos[i * 3 + 1] = -1000; continue; }
        any++;
        const k = 1 - life[i] / maxL[i], damp = Math.max(0, 1 - drag[i] * dt);
        vel[i * 3] *= damp; vel[i * 3 + 2] *= damp; vel[i * 3 + 1] = vel[i * 3 + 1] * damp + rise[i] * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        size[i] = s0[i] + (s1[i] - s0[i]) * Math.sqrt(k);
        alpha[i] = a0[i] * Math.min(1, k * 6) * (1 - k * k);
      }
      active = any;
      if (any) {
        geo.attributes.position.needsUpdate = true; geo.attributes.aSize.needsUpdate = true;
        geo.attributes.aAlpha.needsUpdate = true; geo.attributes.aCol.needsUpdate = true;
      }
    }
    if (hpT > 0) { hpT -= dt; if (hpT <= 0) hp.classList.remove('on'); }
    if (shakes.length) {
      let ox = 0, oy = 0, oz = 0, rz = 0, rx = 0;
      for (let i = shakes.length - 1; i >= 0; i--) {
        const s = shakes[i];
        s.t += dt;
        if (s.t >= s.dur) { shakes.splice(i, 1); continue; }
        const u = 1 - s.t / s.dur, a = s.amp * u * u * (s.t < 0.15 ? s.t / 0.15 : 1), t = s.t * 31 + s.ph;
        ox += Math.sin(t * 1.7) * a * 0.09; oy += Math.sin(t * 2.3 + 1) * a * 0.1; oz += Math.cos(t * 1.3) * a * 0.06;
        rz += Math.sin(t * 1.1) * a * 0.012; rx += Math.cos(t * 1.9) * a * 0.008;
      }
      cam.position.x += ox; cam.position.y += oy; cam.position.z += oz;
      cam.rotation.z += rz; cam.rotation.x += rx;
    }
  }

  return {
    cloud, shake, update,
    get cloudActive() { return active; },
    banner(text) {
      banner.querySelector('b').textContent = text;
      banner.classList.remove('go'); void banner.offsetWidth; banner.classList.add('go');
    },
    /** Show the tower health bar (fraction 0..1) for a few seconds. */
    health(frac) {
      hp.querySelector('u').style.transform = `scaleX(${Math.max(0, Math.min(1, frac))})`;
      hp.classList.add('on'); hpT = 6;
    },
    sound(name, at, volume) { ctx.audio?.play?.(name, at, volume ? { volume } : undefined); },
  };
}
