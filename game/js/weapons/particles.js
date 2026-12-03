// Pooled soft-point particle system (one draw call per blend mode). Struct-of-arrays, no per-frame
// allocation. Particles are swap-removed so the live ones always occupy [0, n).
import * as THREE from 'three';
import { blastPush } from './blast-push.js';

export const F_GROUND = 1;   // stop when hitting the terrain
export const F_FLUTTER = 2;  // leaf-like sideways wobble
export const F_WIND = 4;     // smoke: drifts with the wind (this.wind), stretches along it and erodes (rich shader)

const VERT = /* glsl */`
attribute float aSize; attribute float aAlpha; attribute vec3 aColor; attribute float aSeed; attribute float aGap;
uniform float uScale; uniform float uFogD;
varying vec3 vColor; varying float vAlpha; varying float vSeed; varying float vFog; varying float vGap; varying vec2 vWu;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float dist = max(-mv.z, 0.05);
  gl_PointSize = clamp(aSize * uScale / dist, 1.5, 420.0);
  gl_Position = projectionMatrix * mv;
  // soft edges without a depth buffer: fade near the camera (no hard clip) and towards the terrain (aGap = height above ground in radii)
  float nf = clamp((dist - 0.3) / (aSize * 0.5 + 0.2), 0.0, 1.0);
  vColor = aColor; vAlpha = aAlpha * nf * nf * (3.0 - 2.0 * nf); vSeed = aSeed; vGap = aGap;
  vWu = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xy;
  vFog = 1.0 - exp(-uFogD * uFogD * dist * dist);
}`;

const FRAG = /* glsl */`
uniform vec3 uFogColor; uniform float uAdd;
varying vec3 vColor; varying float vAlpha; varying float vSeed; varying float vFog; varying float vGap; varying vec2 vWu;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p) * 2.0;
  float ang = atan(p.y, p.x);
  float lump = 1.0 + 0.16 * sin(ang * 3.0 + vSeed * 6.28) + 0.09 * sin(ang * 7.0 + vSeed * 17.0);
  float a = smoothstep(1.0, 0.3, d * lump) * vAlpha;
  float n = 0.78 + 0.22 * sin(p.x * 11.0 + vSeed * 40.0) * sin(p.y * 11.0 + vSeed * 23.0);
  a *= mix(n, 1.0, uAdd);
  a *= smoothstep(-0.1, 0.3, vGap + dot(vec2(p.x, -p.y) * 2.0, vWu));   // soft where the sprite meets the ground
  vec3 c = mix(vColor, uFogColor, vFog * (1.0 - uAdd));
  a *= 1.0 - vFog * uAdd * 0.85;
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;


// Richer look (medium/high): rotated billow noise breaks up the round sprite, smoke gets a sun-side highlight,
// fire gets a white-hot core and ragged flame tongues. Same sprite count, a little more ALU per fragment.
const FRAG_RICH = /* glsl */`
uniform vec3 uFogColor; uniform float uAdd; uniform vec3 uLd; uniform vec2 uWv;
varying vec3 vColor; varying float vAlpha; varying float vSeed; varying float vFog; varying float vGap; varying vec2 vWu;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float cs = cos(vSeed * 6.2831), sn = sin(vSeed * 6.2831);
  // wind: the puff is narrowed across the wind direction (view space), so it reads as a smear drifting downwind
  float ws = length(uWv);
  vec2 pw = ws > 0.001 ? vec2(-uWv.y, uWv.x) / ws : vec2(0.0);
  vec2 ps = p + pw * dot(p, pw) * ws * 1.4 * (1.0 - uAdd);
  vec2 q = mat2(cs, -sn, sn, cs) * ps;
  float d = length(q) * 2.0;
  float n = vn(q * 5.5 + vSeed * 31.0) * 0.62 + vn(q * 12.0 + vSeed * 13.0) * 0.38;
  float rag = 1.0 + (n - 0.5) * mix(0.75, 0.95, uAdd);
  float a = smoothstep(1.0, 0.22, d * rag) * vAlpha;
  vec3 c = vColor;
  if (uAdd > 0.5) {
    float core = smoothstep(0.62, 0.0, d * (1.1 + (0.5 - n) * 0.5));
    c = mix(c, vec3(1.0, 0.9, 0.62) * 1.5, core * 0.55 * smoothstep(0.0, 0.5, vAlpha));
    a *= 0.7 + 0.5 * n;
    a *= 1.0 - vFog * 0.85;
  } else {
    float sideLit = dot(p * 2.0, uLd.xy) * uLd.z;                 // brighter towards the sun, darker away
    c *= 1.0 + sideLit * 0.55 - (1.0 - n) * 0.18 * (1.0 - d);
    a *= 0.62 + 0.55 * n;
    float dis = clamp(1.0 - vAlpha * 2.4, 0.0, 1.0);                 // old, thin smoke dissolves: holes open up as it fades
    a *= smoothstep(dis - 0.25, dis + 0.05, n * 0.9 + 0.1);
    c = mix(c, uFogColor, vFog);
  }
  a *= smoothstep(-0.1, 0.3, vGap + dot(vec2(p.x, -p.y) * 2.0, vWu));   // soft where the sprite meets the ground
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const _c = new THREE.Color();
const _w = new THREE.Vector3();
export function lin(hex) { _c.set(hex); return [_c.r, _c.g, _c.b]; }

export class Particles {
  constructor(scene, cap, additive, rich = false) {
    this.cap = cap;
    this.n = 0;
    this.additive = additive;
    const f = (k) => new Float32Array(cap * k);
    this.pos = f(3); this.col = f(3); this.size = f(1); this.alpha = f(1); this.seed = f(1);
    this.vel = f(3); this.age = f(1); this.life = f(1);
    this.s0 = f(1); this.s1 = f(1); this.a0 = f(1); this.grav = f(1); this.drag = f(1);
    this.c0 = f(3); this.c1 = f(3);
    this.flags = new Uint8Array(cap);

    const g = new THREE.BufferGeometry();
    const mk = (arr, k, name) => {
      const a = new THREE.BufferAttribute(arr, k);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    this.attrPos = mk(this.pos, 3, 'position');
    this.attrCol = mk(this.col, 3, 'aColor');
    this.attrSize = mk(this.size, 1, 'aSize');
    this.attrAlpha = mk(this.alpha, 1, 'aAlpha');
    mk(this.seed, 1, 'aSeed');
    this.gap = f(1); this.attrGap = mk(this.gap, 1, 'aGap');   // height above the terrain in sprite radii (soft ground contact)
    g.setDrawRange(0, 0);
    this.uniforms = {
      uScale: { value: 800 }, uFogD: { value: 0 }, uFogColor: { value: new THREE.Color(0x9fbfa8) }, uAdd: { value: additive ? 1 : 0 }, uLd: { value: new THREE.Vector3(0, 0, 0) }, uWv: { value: new THREE.Vector2(0, 0) },
    };
    this.wind = { x: 0, z: 0 };
    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERT, fragmentShader: rich ? FRAG_RICH : FRAG,
      transparent: true, depthWrite: false, depthTest: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 11 : 10;
    scene.add(this.points);
  }

  /** World wind (m/s, xz) for F_WIND particles; also the view-space smear direction of the rich shader. */
  setWind(x, z, camera) {
    this.wind.x = x; this.wind.z = z;
    _w.set(x, 0, z).transformDirection(camera.matrixWorldInverse);
    const s = Math.min(0.6, Math.hypot(x, z) * 0.4);
    this.uniforms.uWv.value.set(_w.x * s, -_w.y * s);
  }

  /** Sun direction in view space (x right, y down on screen) + strength; used by the rich shader. */
  setLight(x, y, k) { this.uniforms.uLd.value.set(x, y, k); }

  /** c0/c1 are [r,g,b] linear arrays (use lin(hex)). */
  emit(x, y, z, vx, vy, vz, life, s0, s1, c0, c1, a0, grav = 0, drag = 0, flags = 0) {
    let i;
    if (this.n < this.cap) i = this.n++;
    else i = (Math.random() * this.cap) | 0;     // pool full: recycle a random one
    const k = i * 3;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z;
    this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.c0[k] = c0[0]; this.c0[k + 1] = c0[1]; this.c0[k + 2] = c0[2];
    this.c1[k] = c1[0]; this.c1[k + 1] = c1[1]; this.c1[k + 2] = c1[2];
    this.col[k] = c0[0]; this.col[k + 1] = c0[1]; this.col[k + 2] = c0[2];
    this.age[i] = 0; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.a0[i] = a0;
    this.size[i] = s0; this.alpha[i] = 0; this.seed[i] = Math.random(); this.gap[i] = 9;
    this.grav[i] = grav; this.drag[i] = drag; this.flags[i] = flags;
    this.attrSeedDirty = true;
  }

  /** Explosion pressure: shove the live particles away from (x, y, z). */
  blast(x, y, z, radius, power) { return blastPush(this.pos, this.vel, this.n, null, x, y, z, radius, power); }

  _copy(dst, src) {
    const d = dst * 3, s = src * 3;
    for (let j = 0; j < 3; j++) {
      this.pos[d + j] = this.pos[s + j]; this.vel[d + j] = this.vel[s + j];
      this.col[d + j] = this.col[s + j]; this.c0[d + j] = this.c0[s + j]; this.c1[d + j] = this.c1[s + j];
    }
    this.gap[dst] = this.gap[src]; this.size[dst] = this.size[src]; this.alpha[dst] = this.alpha[src]; this.seed[dst] = this.seed[src];
    this.age[dst] = this.age[src]; this.life[dst] = this.life[src];
    this.s0[dst] = this.s0[src]; this.s1[dst] = this.s1[src]; this.a0[dst] = this.a0[src];
    this.grav[dst] = this.grav[src]; this.drag[dst] = this.drag[src]; this.flags[dst] = this.flags[src];
  }

  update(dt, camera, renderer, scene, heightAt) {
    // uniforms
    const h = renderer.domElement.height || 720;
    this.uniforms.uScale.value = h / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const fog = scene.fog;
    this.uniforms.uFogD.value = fog ? (fog.density !== undefined ? fog.density : 2.2 / Math.max(10, fog.far)) : 0;
    if (fog) this.uniforms.uFogColor.value.copy(fog.color);
    if (this.n === 0) return;

    const P = this.pos, V = this.vel;
    for (let i = 0; i < this.n;) {
      const age = (this.age[i] += dt);
      const life = this.life[i];
      let dead = age >= life;
      const k = i * 3;
      if (!dead) {
        const u = age / life;
        const drag = Math.exp(-this.drag[i] * dt);
        V[k] *= drag; V[k + 1] = V[k + 1] * drag - this.grav[i] * dt; V[k + 2] *= drag;
        if (this.flags[i] & F_WIND) {
          const wk = dt * 0.45 * Math.min(1, age * 0.7);
          V[k] += (this.wind.x * 1.6 - V[k]) * wk; V[k + 2] += (this.wind.z * 1.6 - V[k + 2]) * wk;
        }
        if (this.flags[i] & F_FLUTTER) {
          V[k] += Math.sin(age * 7 + this.seed[i] * 20) * dt * 3;
          V[k + 2] += Math.cos(age * 6 + this.seed[i] * 11) * dt * 3;
        }
        P[k] += V[k] * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += V[k + 2] * dt;
        if ((this.flags[i] & F_GROUND) && P[k + 1] < heightAt(P[k], P[k + 2]) + 0.02) {
          P[k + 1] = heightAt(P[k], P[k + 2]) + 0.02;
          V[k] = V[k + 1] = V[k + 2] = 0;
          this.grav[i] = 0;
          this.life[i] = Math.min(life, age + 0.35);
        }
        this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(u);
        this.gap[i] = (P[k + 1] - heightAt(P[k], P[k + 2])) / Math.max(0.05, this.size[i] * 0.5);
        const fadeIn = Math.min(1, age * 14);
        this.alpha[i] = this.a0[i] * fadeIn * (1 - u) * (1 - u * u * 0.3);
        const c = i * 3;
        this.col[c] = this.c0[c] + (this.c1[c] - this.c0[c]) * u;
        this.col[c + 1] = this.c0[c + 1] + (this.c1[c + 1] - this.c0[c + 1]) * u;
        this.col[c + 2] = this.c0[c + 2] + (this.c1[c + 2] - this.c0[c + 2]) * u;
        i++;
      } else {
        const last = --this.n;
        if (i !== last) this._copy(i, last);
        dead = true;
      }
    }
    this.points.geometry.setDrawRange(0, this.n);
    this.attrPos.needsUpdate = true;
    this.attrCol.needsUpdate = true;
    this.attrSize.needsUpdate = true;
    this.attrAlpha.needsUpdate = true;
    this.attrGap.needsUpdate = true;
    const sd = this.points.geometry.attributes.aSeed;
    sd.needsUpdate = true;
  }
}
