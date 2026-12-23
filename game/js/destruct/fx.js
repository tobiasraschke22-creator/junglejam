// Tiny particle system (one THREE.Points draw call): dust puffs, splinters, flames, smoke, leaves.
import * as THREE from 'three';

const N_LOW = 520, N_RICH = 760;   // particle pool size (Mittel+ gets more room for the richer fire / smoke)

const VERT = `
attribute vec3 aCol;
attribute float aSize;
attribute float aAlpha;
attribute float aHard;
attribute float aSeed;
uniform float uScale;
varying vec3 vCol;
varying float vAlpha;
varying float vHard;
varying float vSeed;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uScale / max(0.1, -mv.z), 0.0, 220.0);
  vCol = aCol; vAlpha = aAlpha; vHard = aHard; vSeed = aSeed;
}`;
const FRAG = `
varying vec3 vCol;
varying float vAlpha;
varying float vHard;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float soft = smoothstep(1.0, 0.25, d);
  float hard = step(d, 0.95);
  float a = mix(soft, hard, vHard) * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vCol, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Richer soft sprites (medium/high): rotated noise billow + slight darkening towards the edge; hard chips unchanged.
const FRAG_RICH = `
varying vec3 vCol;
varying float vAlpha;
varying float vHard;
varying float vSeed;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  float hard = step(d, 0.95);
  float a, k = 1.0;
  if (vHard > 0.5) a = hard * vAlpha;
  else {
    float cs = cos(vSeed * 6.2831), sn = sin(vSeed * 6.2831);
    vec2 q = mat2(cs, -sn, sn, cs) * p;
    float n = vn(q * 6.0 + vSeed * 29.0) * 0.6 + vn(q * 13.0 + vSeed * 7.0) * 0.4;
    a = smoothstep(1.0, 0.2, d * (1.0 + (n - 0.5) * 0.8)) * vAlpha * (0.65 + 0.5 * n);
    k = 0.88 + 0.24 * n;
  }
  if (a < 0.01) discard;
  gl_FragColor = vec4(vCol * k, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const _c = new THREE.Color();
const _v2 = new THREE.Vector2();
const rnd = Math.random;

export function createFx(ctx) {
  const rich = ctx.quality?.key !== 'low';
  const N = rich ? N_RICH : N_LOW;
  const col1 = new Float32Array(N * 3), grad = new Uint8Array(N);   // Mittel+: end colour of the flame / smoke gradient
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const size = new Float32Array(N), alpha = new Float32Array(N), hard = new Float32Array(N), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) seed[i] = Math.random();
  const vel = new Float32Array(N * 3), life = new Float32Array(N), maxL = new Float32Array(N);
  const s0 = new Float32Array(N), s1 = new Float32Array(N), grav = new Float32Array(N), drag = new Float32Array(N), a0 = new Float32Array(N);
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -1000;
  let head = 0;

  const geo = new THREE.BufferGeometry();
  const dyn = (a, n) => new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', dyn(pos, 3));
  geo.setAttribute('aCol', dyn(col, 3));
  geo.setAttribute('aSize', dyn(size, 1));
  geo.setAttribute('aAlpha', dyn(alpha, 1));
  geo.setAttribute('aHard', dyn(hard, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 600 } }, vertexShader: VERT, fragmentShader: rich ? FRAG_RICH : FRAG,
    transparent: true, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.name = 'destruct-fx';
  ctx.scene.add(points);

  function emit(x, y, z, vx, vy, vz, l, a, b, rgb, g, dr, al, hd, rgb2) {
    const i = head; head = (head + 1) % N;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    _c.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
    life[i] = maxL[i] = l; s0[i] = a; s1[i] = b; grav[i] = g; drag[i] = dr; a0[i] = al; hard[i] = hd;
    size[i] = a; alpha[i] = 0;
    grad[i] = rgb2 && rich ? 1 : 0;
    if (grad[i]) { _c.setRGB(rgb2[0], rgb2[1], rgb2[2], THREE.SRGBColorSpace); col1[i * 3] = _c.r; col1[i * 3 + 1] = _c.g; col1[i * 3 + 2] = _c.b; }
  }

  const api = {
    /** Soft dust cloud. */
    dust(x, y, z, n, rgb, size = 0.5, spread = 1.2) {
      for (let i = 0; i < n; i++) {
        const sh = 0.75 + rnd() * 0.5;
        emit(x + (rnd() - 0.5) * spread * 0.4, y + (rnd() - 0.2) * spread * 0.3, z + (rnd() - 0.5) * spread * 0.4,
          (rnd() - 0.5) * spread, 0.3 + rnd() * 0.8, (rnd() - 0.5) * spread,
          0.9 + rnd() * 1.1, size * (0.5 + rnd() * 0.5), size * (2.2 + rnd() * 1.4),
          [rgb[0] * sh, rgb[1] * sh, rgb[2] * sh], -0.25, 1.6, 0.5, 0);
      }
    },
    /** Schwebende Staubwolke nach Einsturz oder Aufschlag: groß, dünn, zieht langsam ab. */
    cloud(x, y, z, n, rgb, size = 1.4) {
      if (!rich) n = Math.ceil(n / 2);
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.283, sp = 0.8 + rnd() * 1.8, sh = 0.85 + rnd() * 0.3;
        emit(x + Math.cos(a) * size * 0.4, y + rnd() * 0.5, z + Math.sin(a) * size * 0.4, Math.cos(a) * sp, 0.25 + rnd() * 0.4, Math.sin(a) * sp,
          2.8 + rnd() * 2.2, size * (0.6 + rnd() * 0.4), size * (2.4 + rnd()), [rgb[0] * sh, rgb[1] * sh, rgb[2] * sh], -0.06, 1.1, 0.3, 0);
      }
    },
    /** Hard little fragments flying along dir (unit vector or null). */
    chips(x, y, z, dir, n, rgb, speed = 4) {
      for (let i = 0; i < n; i++) {
        const sh = 0.6 + rnd() * 0.6;
        const bx = dir ? -dir.x * 0.5 : 0, by = dir ? -dir.y * 0.3 : 0, bz = dir ? -dir.z * 0.5 : 0;
        emit(x, y, z, (bx + rnd() - 0.5) * speed, (by + rnd() * 0.8) * speed * 0.8, (bz + rnd() - 0.5) * speed,
          0.45 + rnd() * 0.5, 0.05 + rnd() * 0.05, 0.03, [rgb[0] * sh, rgb[1] * sh, rgb[2] * sh], 16, 0.6, 1, 1);
      }
    },
    sparks(x, y, z, n) {
      for (let i = 0; i < n; i++) {
        emit(x, y, z, (rnd() - 0.5) * 6, rnd() * 5, (rnd() - 0.5) * 6, 0.25 + rnd() * 0.3, 0.06, 0.02, [1, 0.75, 0.3], 14, 0.2, 1, 1);
      }
    },
    flame(x, y, z, n) {
      for (let i = 0; i < n; i++) {
        emit(x + (rnd() - 0.5) * 0.4, y, z + (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.8, 1.5 + rnd() * 2, (rnd() - 0.5) * 0.8,
          0.4 + rnd() * 0.35, 1.0, 0.3, [1, 0.62 + rnd() * 0.3, 0.2], -1.2, 1, 0.9, 0, [0.75, 0.12, 0.03]);   // yellow core -> deep red tip
      }
    },
    /** Gas jet: white vapour streaming along dir (unit vector). */
    gas(x, y, z, dir, n) {
      for (let i = 0; i < n; i++) {
        const sp = 7 + rnd() * 7;
        emit(x, y, z, dir.x * sp + (rnd() - 0.5) * 2, dir.y * sp + (rnd() - 0.5) * 2, dir.z * sp + (rnd() - 0.5) * 2,
          0.7 + rnd() * 0.7, 0.3, 1.6 + rnd() * 0.9, [0.95, 0.97, 1], -0.3, 2.0, 0.7, 0);
      }
    },
    /** Water spray: blue-white droplets thrown along dir (or up), falling back down. */
    water(x, y, z, n, speed = 6, dir = null, spread = 1) {
      for (let i = 0; i < n; i++) {
        const sp = speed * (0.5 + rnd() * 0.9);
        const dx = dir ? dir.x : 0, dy = dir ? dir.y : 1, dz = dir ? dir.z : 0;
        emit(x, y, z, dx * sp + (rnd() - 0.5) * sp * spread, dy * sp + rnd() * sp * 0.3, dz * sp + (rnd() - 0.5) * sp * spread,
          0.6 + rnd() * 0.7, 0.26, 0.14, [0.78 + rnd() * 0.2, 0.9, 1], 15, 0.3, 0.9, 1);
      }
    },
    /** Low ground wave: a ring of mist expanding outward. */
    wave(x, y, z, r, n) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + rnd() * 0.3, sp = r / 0.9;
        emit(x, y + 0.2, z, Math.cos(a) * sp, 0.6 + rnd(), Math.sin(a) * sp, 0.9 + rnd() * 0.4, 0.5, 1.6, [0.85, 0.92, 1], 0.5, 1.0, 0.45, 0);
      }
    },
    ember(x, y, z, n) {
      for (let i = 0; i < n; i++) {
        emit(x, y, z, (rnd() - 0.5) * 1.6, 1.5 + rnd() * 2.5, (rnd() - 0.5) * 1.6, 0.8 + rnd() * 1.2, 0.07, 0.03, [1, 0.55 + rnd() * 0.3, 0.15], -1.5, 0.4, 1, 1, [0.5, 0.08, 0.02]);
      }
    },
    smoke(x, y, z, n, size = 0.7) {
      for (let i = 0; i < n; i++) {
        emit(x + (rnd() - 0.5) * 0.5, y, z + (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.6, 1 + rnd(), (rnd() - 0.5) * 0.6,
          1.3 + rnd() * 1.0, size, size * 3.2, [0.16, 0.16, 0.16], -0.3, 0.8, 0.5, 0, [0.42, 0.41, 0.4]);   // dark -> thin grey
      }
    },
    leaves(x, y, z, n) {
      for (let i = 0; i < n; i++) {
        emit(x + (rnd() - 0.5) * 2, y + (rnd() - 0.5), z + (rnd() - 0.5) * 2, (rnd() - 0.5) * 3, rnd() * 2, (rnd() - 0.5) * 3,
          1.2 + rnd() * 1.2, 0.12, 0.1, [0.2 + rnd() * 0.2, 0.45 + rnd() * 0.3, 0.12], 2.2, 1.2, 1, 1);
      }
    },
    update(dt) {
      mat.uniforms.uScale.value = (ctx.renderer.getDrawingBufferSize(_v2).y) / (2 * Math.tan((ctx.camera.fov * Math.PI) / 360));
      let any = false;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        any = true;
        life[i] -= dt;
        if (life[i] <= 0) { size[i] = 0; alpha[i] = 0; pos[i * 3 + 1] = -1000; continue; }
        const k = 1 - life[i] / maxL[i];
        const damp = Math.max(0, 1 - drag[i] * dt);
        vel[i * 3] *= damp; vel[i * 3 + 2] *= damp;
        vel[i * 3 + 1] = vel[i * 3 + 1] * (hard[i] > 0.5 ? 1 : damp) - grav[i] * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        size[i] = s0[i] + (s1[i] - s0[i]) * k;
        if (grad[i]) {
          const c = i * 3, e = Math.min(1, k * 1.4) * Math.min(1, dt * 4);
          col[c] += (col1[c] - col[c]) * e; col[c + 1] += (col1[c + 1] - col[c + 1]) * e; col[c + 2] += (col1[c + 2] - col[c + 2]) * e;
        }
        alpha[i] = a0[i] * Math.min(1, k * 7) * (1 - k * k);
      }
      if (any || api._dirty) {
        geo.attributes.position.needsUpdate = true;
        geo.attributes.aSize.needsUpdate = true;
        geo.attributes.aAlpha.needsUpdate = true;
        geo.attributes.aCol.needsUpdate = true;
        geo.attributes.aHard.needsUpdate = true;
        api._dirty = any;
      }
    },
  };
  return api;
}
