// Neonviertel world effects (CITY.extras, called from world/city-world.js): coloured glow mesh (1 draw call, additive, vertex colours:
// a soft light patch on the wall behind every sign + a coloured pool on the wet ground in front of it), steam from gullies and pots
// (1 Points mesh, vertex-shader animation), a few real coloured lights (Mittel and up, moved to the sign clusters near the camera)
// and random neon flicker. Power cut: ctx.destruct._core.neon.setPower(k) dims every glow part (emergency lights stay), the glow mesh and the lights.
import * as THREE from 'three';

const STEAM_V = /* glsl */`
attribute vec4 aP; uniform float uTime, uScale; varying float vA;
void main() {
  float life = 4.0, age = fract(uTime / life + aP.w);
  vec3 p = aP.xyz + vec3(0.25 * sin(age * 7.0 + aP.w * 30.0), age * 2.6, 0.25 * cos(age * 6.0 + aP.w * 20.0)) + vec3(0.5, 0.0, 0.2) * age * age;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vA = (1.0 - age) * smoothstep(0.0, 0.1, age) * 0.34;
  gl_PointSize = clamp((0.5 + age * 2.2) * uScale / max(0.5, -mv.z), 1.0, 70.0);
}`;
const STEAM_F = /* glsl */`
uniform vec3 uCol; varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0, a = (1.0 - smoothstep(0.15, 1.0, r)) * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uCol, a);
  #include <colorspace_fragment>
}`;

function buildGlow(ctx, ne, low) {
  const H = ne.halos, per = 12 * 3, pos = new Float32Array(H.length * per * 3), col = new Float32Array(H.length * per * 3);
  let o = 0;
  const v = (x, y, z, c, k) => { pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; col[o] = c[0] * k; col[o + 1] = c[1] * k; col[o + 2] = c[2] * k; o += 3; };
  for (const h of H) {
    const ex = h.nz, ez = -h.nx, d = 0.12, x = h.x + h.nx * d, z = h.z + h.nz * d, hw = h.w / 2, hh = h.h / 2;   // (ex, ez) = along the facade
    const P = [[x - ex * hw, h.y - hh, z - ez * hw], [x + ex * hw, h.y - hh, z + ez * hw], [x + ex * hw, h.y + hh, z + ez * hw], [x - ex * hw, h.y + hh, z - ez * hw]];
    for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; v(x, h.y, z, h.c, 0.2); v(a[0], a[1], a[2], h.c, 0); v(b[0], b[1], b[2], h.c, 0); }
    const gy = ctx.physics.heightAt(h.x + h.nx * 2, h.z + h.nz * 2) + 0.03, gx = h.x + h.nx * 2, gz = h.z + h.nz * 2, R = Math.min(5, 1.6 + h.w * 0.45);
    for (let s = 0; s < 8; s++) {
      const a0 = (s / 8) * 6.2832, a1 = ((s + 1) / 8) * 6.2832;
      v(gx, gy, gz, h.c, low ? 0.2 : 0.3); v(gx + Math.cos(a0) * R, gy, gz + Math.sin(a0) * R * 0.7, h.c, 0); v(gx + Math.cos(a1) * R, gy, gz + Math.sin(a1) * R * 0.7, h.c, 0);
    }
    if (o > pos.length - per * 3) break;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, o), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, o), 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 1 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'neon-glow';
  ctx.scene.add(mesh);
  return mat;
}

function buildSteam(ctx, src, low) {
  const PER = low ? 4 : 8, N = src.length * PER, aP = new Float32Array(N * 4);
  src.forEach((s, k) => { for (let j = 0; j < PER; j++) aP.set([s.x, s.y, s.z, (j + (k * 0.37) % 1) / PER], (k * PER + j) * 4); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('aP', new THREE.BufferAttribute(aP, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const u = { uTime: { value: 0 }, uScale: { value: 500 }, uCol: { value: new THREE.Color(0.62, 0.52, 0.72) } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: STEAM_V, fragmentShader: STEAM_F, transparent: true, depthWrite: false }));
  pts.frustumCulled = false; pts.renderOrder = 6; pts.name = 'neon-steam';
  ctx.scene.add(pts);
  return u;
}

export default function createExtras(ctx) {
  const low = ctx.quality.key === 'low', lights = [], LCOL = [0x20e0ff, 0xff2fa0, 0xffa030];
  if (ctx.quality.lvl >= 1) for (const c of LCOL) { const l = new THREE.PointLight(c, 0, 14, 2); l.position.set(0, -50, 0); ctx.scene.add(l); lights.push(l); }
  let glowMat = null, steam = null, ne = null, clock = 0, scan = 0, lightT = 0, flick = [], fT = 1;
  const pools = () => ctx.destruct._core.pools;

  function ready() {
    const S = ctx.destruct?._core;
    if (!S?.neon || !S.neon.parts.length) return false;
    ne = S.neon;
    glowMat = buildGlow(ctx, ne, low);
    if (ne.steam?.length) steam = buildSteam(ctx, ne.steam, low);
    for (let i = 0; i < 40 && ne.parts.length; i++) flick.push(ne.parts[Math.floor(Math.random() * ne.parts.length)]);
    return true;
  }

  return {
    update(dt) {
      clock += dt;
      if (!ne) { scan += dt; if (scan > 0.6) { scan = 0; ready(); } return; }
      const k = ne.power ?? 1;
      glowMat.opacity = Math.min(1, 0.15 + k * 0.85);
      if (steam) { steam.uTime.value += dt; steam.uScale.value = ctx.renderer.domElement.height / (2 * Math.tan(ctx.camera.fov * Math.PI / 360)); }
      fT -= dt;
      if (fT <= 0 && k >= 1) {                                   // random flicker of single neon pieces
        fT = 0.15 + Math.random() * 0.5;
        const e = flick[Math.floor(Math.random() * flick.length)], pl = pools()[e.part.poolName];
        if (pl) { pl.setColor(e.part.idx, e.base, 0.12); setTimeout(() => { if (ne.power >= 1) pl.setColor(e.part.idx, e.base, 1); }, 90 + Math.random() * 120); }
      }
      lightT -= dt;
      if (lights.length && lightT <= 0) {                        // the three real lights hop to the nearest sign clusters
        lightT = 0.4;
        const c = ctx.camera.position, near = ne.halos.map((h) => ({ h, d: (h.x - c.x) ** 2 + (h.z - c.z) ** 2 + (h.y - c.y) ** 2 })).filter((e) => e.d < 1600).sort((a, b) => a.d - b.d);
        lights.forEach((l, i) => {
          const e = near[i * 3] || near[i];
          if (e) { l.position.set(e.h.x + e.h.nx * 2.6, e.h.y, e.h.z + e.h.nz * 2.6); l.color.setRGB(e.h.c[0], e.h.c[1], e.h.c[2]); l.userData.on = 1; } else l.userData.on = 0;
        });
      }
      for (const l of lights) l.intensity = (l.userData.on ? 16 : 0) * k;
    },
  };
}
