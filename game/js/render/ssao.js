// Ultra: screen-space ambient occlusion from the depth buffer alone (no second scene render, no normal pass).
//  1. AO at half resolution: 12 hemisphere samples around a view-space normal rebuilt from depth, interleaved-gradient noise.
//  2. Depth-aware 4x4 blur + multiply into the scene colour at full resolution.
// Two full-screen draws; scene draw calls are untouched. The scene render target needs a depth texture (postfx.js).
// Works on linear HDR colour (before tone mapping), so shadows keep their colour and only the ambient part darkens
// (strength fades with the pixel's brightness: lit surfaces keep most of their light).
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const COMMON = /* glsl */`
uniform sampler2D tDepth;
uniform mat4 uProj, uProjInv;
varying vec2 vUv;
float rawD(vec2 uv) { return texture2D(tDepth, uv).x; }
vec3 viewPos(vec2 uv, float d) { vec4 c = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return c.xyz / (abs(c.w) > 1e-9 ? c.w : 1e-9); }
`;

const AO_FRAG = /* glsl */`${COMMON}
uniform vec2 uTexel;   // one depth texel
uniform float uRadius, uTime;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  float d0 = rawD(vUv);
  if (d0 >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = viewPos(vUv, d0);
  if (-P.z < 1.0) { gl_FragColor = vec4(1.0); return; }   // first-person weapon: no occlusion
  vec2 tx = uTexel;
  vec3 pr = viewPos(vUv + vec2(tx.x, 0.0), rawD(vUv + vec2(tx.x, 0.0)));
  vec3 pl = viewPos(vUv - vec2(tx.x, 0.0), rawD(vUv - vec2(tx.x, 0.0)));
  vec3 pu = viewPos(vUv + vec2(0.0, tx.y), rawD(vUv + vec2(0.0, tx.y)));
  vec3 pd = viewPos(vUv - vec2(0.0, tx.y), rawD(vUv - vec2(0.0, tx.y)));
  vec3 dx = abs(pr.z - P.z) < abs(P.z - pl.z) ? pr - P : P - pl;
  vec3 dy = abs(pu.z - P.z) < abs(P.z - pd.z) ? pu - P : P - pd;
  vec3 N = cross(dx, dy); N *= inversesqrt(max(dot(N, N), 1e-12));
  if (dot(N, P) > 0.0) N = -N;
  vec3 T = abs(N.y) < 0.95 ? cross(N, vec3(0.0, 1.0, 0.0)) : cross(N, vec3(1.0, 0.0, 0.0)); T *= inversesqrt(max(dot(T, T), 1e-12));
  vec3 B = cross(N, T);
  float rad = uRadius * (0.75 + 0.5 * ign(gl_FragCoord.xy + uTime));
  float rot = ign(gl_FragCoord.xy) * 6.2831853;
  float occ = 0.0;
  for (int i = 0; i < 12; i++) {
    float fi = float(i);
    float a = fi * 2.399963 + rot, r = sqrt((fi + 0.5) / 12.0);
    vec3 h = vec3(cos(a) * r, sin(a) * r, sqrt(max(0.0, 1.0 - r * r)));
    float sc = mix(0.2, 1.0, (fi + 1.0) / 12.0 * (fi + 1.0) / 12.0);
    vec3 S = P + (T * h.x + B * h.y + N * h.z) * rad * sc;
    vec4 cs = uProj * vec4(S, 1.0);
    vec2 suv = cs.xy / cs.w * 0.5 + 0.5;
    float sd = rawD(suv);
    if (sd >= 0.99999) continue;
    vec3 Q = viewPos(suv, sd);
    float range = clamp(2.0 - abs(P.z - Q.z) / rad, 0.0, 1.0);   // full up to one radius of depth difference, none beyond two (no halos)
    occ += (Q.z >= S.z + 0.04 * rad ? 1.0 : 0.0) * range;
  }
  float ao = 1.0 - occ / 12.0;
  float fade = 1.0 - smoothstep(55.0, 110.0, -P.z);   // far away the occlusion is invisible anyway
  gl_FragColor = vec4(vec3(mix(1.0, ao, fade)), 1.0);
}`;

const APPLY_FRAG = /* glsl */`${COMMON}
uniform sampler2D tDiffuse, tAO;
uniform vec2 uAoTexel;
uniform float uStrength;
void main() {
  vec4 col = texture2D(tDiffuse, vUv);
  float d0 = rawD(vUv);
  if (d0 >= 0.99999) { gl_FragColor = col; return; }
  float z0 = -viewPos(vUv, d0).z;
  float sum = 0.0, wsum = 0.0;
  for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) {
    vec2 uv = vUv + (vec2(float(x), float(y)) - 0.5) * uAoTexel;
    float z = -viewPos(uv, rawD(uv)).z;
    float w = 1.0 / (0.002 + abs(z - z0) * 6.0 / max(z0, 1.0));
    sum += texture2D(tAO, uv).r * w; wsum += w;
  }
  float ao = clamp(sum / max(wsum, 1e-6), 0.0, 1.0);
  float lum = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722));
  float k = uStrength * (1.0 - 0.45 * smoothstep(1.0, 4.0, lum));   // bright sunlit pixels keep more of their light
  gl_FragColor = vec4(col.rgb * mix(1.0, ao, clamp(k, 0.0, 1.0)), col.a);
}`;

export class AOPass extends Pass {
  constructor(camera, size) {
    super();
    this.camera = camera;
    this.needsSwap = true;
    this.strength = 1.0;
    this.radius = 1.1;
    this.aoRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    const shared = { tDepth: { value: null }, uProj: { value: new THREE.Matrix4() }, uProjInv: { value: new THREE.Matrix4() } };
    this.aoMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: AO_FRAG, depthTest: false, depthWrite: false,
      uniforms: { ...shared, uTexel: { value: new THREE.Vector2() }, uRadius: { value: this.radius }, uTime: { value: 0 } } });
    this.applyMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: APPLY_FRAG, depthTest: false, depthWrite: false,
      uniforms: { ...shared, tDiffuse: { value: null }, tAO: { value: this.aoRT.texture }, uAoTexel: { value: new THREE.Vector2() }, uStrength: { value: this.strength } } });
    this.quad = new FullScreenQuad(this.aoMat);
    if (size) this.setSize(size.x, size.y);
  }

  setSize(w, h) {
    const aw = Math.max(2, Math.round(w / 2)), ah = Math.max(2, Math.round(h / 2));
    this.aoRT.setSize(aw, ah);
    this.aoMat.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.applyMat.uniforms.uAoTexel.value.set(1 / aw, 1 / ah);
  }

  render(renderer, writeBuffer, readBuffer) {
    const depth = readBuffer.depthTexture;
    if (!depth) { this.needsSwap = false; return; }   // no depth texture: leave the picture unchanged (no swap)
    this.needsSwap = true;
    const cam = this.camera;
    for (const m of [this.aoMat, this.applyMat]) {
      m.uniforms.tDepth.value = depth;
      m.uniforms.uProj.value.copy(cam.projectionMatrix);
      m.uniforms.uProjInv.value.copy(cam.projectionMatrixInverse);
    }
    this.aoMat.uniforms.uRadius.value = this.radius;
    this.aoMat.uniforms.uTime.value = (this.aoMat.uniforms.uTime.value + 1.7) % 64;
    this.applyMat.uniforms.uStrength.value = this.strength;
    this.applyMat.uniforms.tDiffuse.value = readBuffer.texture;
    this.quad.material = this.aoMat;
    renderer.setRenderTarget(this.aoRT); this.quad.render(renderer);
    this.quad.material = this.applyMat;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
  }

  dispose() { this.aoRT.dispose(); this.aoMat.dispose(); this.applyMat.dispose(); this.quad.dispose(); }
}
