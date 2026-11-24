// Shared shader inputs for the cheap "world reacts" effects (no extra draw calls, no passes):
//   uWet   rain wetness 0..1 (weather.js writes it; raindrops on glass/roofs, wet asphalt read it)
//   walk   up to 6 moving bodies (x, y, z, radius) that push grass and leaves aside (one uniform array)
//   rip    8 recent water ripples (x, z, birth time, max radius) read by the river shader; ripT = their clock
//   wind   slowly turning gust direction (world xz, metres per second) for smoke
// Singleton: the page loads one map per session. Everything stays at 0 / far away until something uses it.
import * as THREE from 'three';

export const WALKERS = 6, RIPPLES = 8;
export const FX = {
  uWet: { value: 0 },
  walk: { value: Array.from({ length: WALKERS }, () => new THREE.Vector4(0, -1e4, 0, 0)) },
  rip: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -1e4, 1)) },
  ripT: { value: 0 },
  wind: new THREE.Vector2(1.1, 0.5),
};
let windT = 0;

/** Slowly changing wind (about 1 m/s, gusts to 2): smoke and haze drift with it. */
export function updateWind(dt) {
  windT += dt;
  const a = 0.45 + Math.sin(windT * 0.05) * 0.7, s = 1.1 + Math.sin(windT * 0.31) * 0.5 + Math.sin(windT * 0.83) * 0.25;
  FX.wind.set(Math.cos(a) * s, Math.sin(a) * s);
}

/** The 6 bodies closest to the camera (bots, player, vehicles) become bend sources. Moving ones push wider. */
export function updateWalkers(ctx) {
  const cam = ctx.camera.position, W = FX.walk.value;
  let n = 0;
  const put = (x, y, z, r, speed) => {
    const dx = x - cam.x, dz = z - cam.z, d2 = dx * dx + dz * dz;
    if (d2 > 1600) return;
    r *= 0.5 + 0.5 * Math.min(1, speed / 3);
    let slot = n < WALKERS ? n++ : -1;
    if (slot < 0) { // replace the farthest one if this is closer
      let far = 0, fd = -1;
      for (let i = 0; i < WALKERS; i++) { const e = W[i], ex = e.x - cam.x, ez = e.z - cam.z, ed = ex * ex + ez * ez; if (ed > fd) { fd = ed; far = i; } }
      if (fd <= d2) return;
      slot = far;
    }
    W[slot].set(x, y, z, r);
  };
  const actors = ctx.match?.actors;
  if (actors) for (const a of actors) { if (a.alive && !a.vehicle) put(a.position.x, a.position.y, a.position.z, a.crouching ? 0.7 : 1.0, Math.hypot(a.velocity.x, a.velocity.z)); }
  const vl = ctx.vehicles?.list;
  if (vl) for (const v of vl) { if (v.body && !v.wreck) { const b = v.body.position, vv = v.body.velocity; put(b.x, b.y - 0.8, b.z, v.isTank ? 3.4 : 2.6, Math.hypot(vv.x, vv.z) + 1.5); } }
  for (let i = n; i < WALKERS; i++) W[i].set(0, -1e4, 0, 0);
}

/** GLSL: displacement (world xz) pushing a point at world position `p` away from the walkers. */
export const BEND_GLSL = `
uniform vec4 uWalk[${WALKERS}];
vec2 jsBend(vec3 p, float k) {
  vec2 o = vec2(0.0);
  for (int i = 0; i < ${WALKERS}; i++) {
    vec4 w = uWalk[i];
    vec2 d = p.xz - w.xz;
    float r = w.w * 1.6, l2 = dot(d, d);
    float f = (1.0 - smoothstep(0.0, max(r * r, 1e-4), l2)) * (1.0 - smoothstep(0.8, 2.2, abs(p.y - w.y)));   // edges never equal (empty slots have r = 0)
    o += d * (f * w.w * 0.9 * inversesqrt(l2 + 0.04));
  }
  return o * k;
}`;
