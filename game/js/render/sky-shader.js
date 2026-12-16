// Sky dome shader. Niedrig: the original gradient + sun + 4-octave clouds (exactly as before, no define).
// Mittel and up (SKY_RICH): Rayleigh-like horizon band, sun-side haze, clouds with self-shadow (silver edges, darker
// undersides) and a thin high cirrus layer. Ultra (SKY_ULTRA): 6 octaves + a second cloud layer + softer sun disc.
export const VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww * vec4(1.0, 1.0, 0.99999, 1.0);
}`;

export const FRAG = /* glsl */`
uniform vec3 uSun, uSunCol, uHorizon, uZenith;
uniform float uTime, uOver, uFlash, uNight;
varying vec3 vDir;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
#ifdef SKY_ULTRA
#define OCT 6
#elif defined(SKY_RICH)
#define OCT 5
#else
#define OCT 4
#endif
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < OCT; i++) { s += vn(p) * a; p = p * 2.07 + 11.3; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float e = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(e, 0.0, 1.0), 0.42));
  float s = max(dot(d, uSun), 0.0);
#ifdef SKY_RICH
  // horizon band (thicker air) and warm haze around the sun
  float hz = pow(1.0 - clamp(abs(e), 0.0, 1.0), 6.0);
  col = mix(col, uHorizon * 1.05 + vec3(0.02), hz * 0.4 * (1.0 - uNight));
  col += uSunCol * pow(s, 4.0) * hz * 0.5 * (1.0 - uOver) * (1.0 - uNight);
  col = mix(col, col * vec3(0.93, 0.97, 1.06), smoothstep(0.35, 1.0, e) * 0.5);   // deeper, cooler zenith
  #ifdef SKY_ULTRA
  col += uSunCol * (pow(s, 2600.0) * 12.0 * (1.0 - uNight) + pow(s, 120.0) * 0.55 + pow(s, 22.0) * 0.08 + pow(s, 6.0) * 0.05) * (1.0 - uOver);
  #else
  col += uSunCol * (pow(s, 2200.0) * 14.0 * (1.0 - uNight) + pow(s, 90.0) * 0.5 + pow(s, 7.0) * 0.12) * (1.0 - uOver);
  #endif
#else
  col += uSunCol * (pow(s, 2200.0) * 14.0 * (1.0 - uNight) + pow(s, 90.0) * 0.45 + pow(s, 7.0) * 0.12) * (1.0 - uOver);
#endif
  float cc = 0.5;
  if (uNight > 0.01) {
    // stars (cell-hashed points, twinkling) and a moon disc at the light direction
    vec3 sp = d * 260.0;
    vec3 cell = floor(sp), fr = fract(sp) - 0.5;
    float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float st = step(0.987, h) * (1.0 - smoothstep(0.0, 0.34, length(fr))) * (0.55 + 0.45 * sin(uTime * 2.0 + h * 90.0));
    col += vec3(0.85, 0.9, 1.0) * st * smoothstep(0.02, 0.25, e) * uNight * (1.0 - uOver * 0.95);
    float md = smoothstep(0.99935, 0.99965, s);
    col += vec3(0.82, 0.88, 1.0) * md * 2.2 * uNight * (1.0 - uOver * 0.8);
    col += vec3(0.35, 0.45, 0.7) * pow(s, 60.0) * 0.5 * uNight * (1.0 - uOver);
  }
  // Low sunlight crosses a longer path. A rose band sits between the
  // amber horizon and the cool upper sky, fading under cloud cover.
  float sunset = (1.0 - smoothstep(0.18, 0.47, uSun.y)) * (1.0 - uNight) * (1.0 - uOver);
  float band = smoothstep(0.0,0.12,e) * (1.0 - smoothstep(0.12,0.52,e));
  col = mix(col, vec3(0.98,0.23,0.22), sunset * band * (0.32 - 0.19*s));
  if (e > 0.0) {
    vec2 uv = d.xz / (e + 0.14) * 0.62 + vec2(uTime * 0.006, uTime * 0.002);
    float c = fbm(uv);
    cc = c;
    float cl = smoothstep(0.50 - 0.5 * uOver, 0.82 - 0.3 * uOver, c) * smoothstep(0.0, 0.22, e);
    float lit = 0.80 + 0.35 * pow(s, 3.0);
    vec3 ccol = mix(vec3(0.72, 0.78, 0.82), vec3(1.0, 0.98, 0.93), smoothstep(0.55, 0.9, c)) * lit;
#ifdef SKY_RICH
    // self-shadow: density a step toward the sun; thinner there = bright silver rim, thicker = dark underside
    vec2 toSun = normalize(uSun.xz + 1e-4) * 0.06;
    float c2 = fbm(uv + toSun);
    float rim = clamp((c - c2) * 5.0 + 0.5, 0.0, 1.0);
    ccol *= mix(0.68, 1.12, rim);
    ccol += uSunCol * pow(rim, 3.0) * 0.18 * pow(s, 2.0) * (1.0 - uOver);
    ccol = mix(ccol, uHorizon * 0.95, hz * 0.45);                                 // distant clouds fade into the haze
#endif
    // Cool dense cloud bases and translucent peach edges facing the sun.
    float edgeLight = (1.0 - smoothstep(0.54,0.84,c)) * (0.35 + 0.65*s*s);
    ccol *= mix(vec3(0.60,0.72,0.89),vec3(1.13,1.05,0.97),edgeLight);
    ccol = mix(ccol, mix(vec3(0.19,0.12,0.29), vec3(1.95,0.66,0.24), edgeLight), sunset);
    ccol *= mix(vec3(1.0), vec3(0.43,0.62,1.0), uNight);
    ccol *= (1.0 - 0.5 * uOver) * (1.0 - 0.93 * uNight);
    col = mix(col, ccol, cl * (0.78 + 0.2 * uOver));
#ifdef SKY_ULTRA
    vec2 uv2 = d.xz / (e + 0.3) * 1.9 + vec2(uTime * 0.012, -uTime * 0.004) + 7.7;   // thin high cirrus
    float ci = smoothstep(0.55, 0.9, fbm(uv2 * vec2(1.0, 2.6))) * smoothstep(0.05, 0.4, e) * (1.0 - uOver * 0.7);
    col = mix(col, mix(vec3(0.9, 0.93, 0.98), uSunCol, pow(s, 6.0) * 0.5) * (1.0 - 0.93 * uNight), ci * 0.28);
#endif
  }
  col += vec3(0.75, 0.82, 1.0) * uFlash * (0.5 + cc);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
