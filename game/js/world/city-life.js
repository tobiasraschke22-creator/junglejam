// Berlin street life that only touches existing data / one tiny draw call:
//  - traffic lights switch red / yellow / green by rewriting instance colours of the shared glow pool (no new meshes),
//  - a few street lamps flicker now and then at dusk / night (same pool),
//  - rooftop smoke: ONE Points mesh, particles animated analytically in the vertex shader (not on quality "low").
import * as THREE from 'three';
import { PROPS } from './layout.js';

const T = 18, GREEN = 7, YELLOW = 9;      // signal cycle: green [0,7) yellow [7,9) red [9,18)
const sizeOf = (a, o) => [Math.hypot(a[o], a[o + 1], a[o + 2]), Math.hypot(a[o + 4], a[o + 5], a[o + 6]), Math.hypot(a[o + 8], a[o + 9], a[o + 10])];
const near = (v, t) => Math.abs(v - t) < 0.02;

/** Finds traffic-light bulbs and lamp heads in the 'destruct-cglow' instance pool (by their box sizes). */
function scanGlow(mesh) {
  const m = mesh.instanceMatrix.array, c = mesh.instanceColor.array, groups = new Map(), lamps = [];
  for (let i = 0; i < mesh.count; i++) {
    const o = i * 16, [sx, sy, sz] = sizeOf(m, o);
    if (near(sx, 0.14) && near(sy, 0.14) && near(sz, 0.04)) {
      const k = Math.round(m[o + 12] * 20) + ',' + Math.round(m[o + 14] * 20);
      let g = groups.get(k);
      if (!g) groups.set(k, g = { bulbs: [], axis: Math.abs(m[o + 10]) > Math.abs(m[o + 8]) ? 0 : 1, state: -1 });
      g.bulbs.push({ i, y: m[o + 13] });
    } else if (near(sx, 0.55) && near(sy, 0.1) && near(sz, 0.3) && (i * 2654435761 >>> 0) % 5 === 0) {
      lamps.push({ i, base: [c[i * 3], c[i * 3 + 1], c[i * 3 + 2]], next: Math.random() * 6, until: 0, f: 1 });
    }
  }
  const lights = [];
  for (const g of groups.values()) {
    if (g.bulbs.length !== 3) continue;
    g.bulbs.sort((a, b) => b.y - a.y);
    for (const b of g.bulbs) b.base = [c[b.i * 3], c[b.i * 3 + 1], c[b.i * 3 + 2]];
    lights.push(g);
  }
  return { lights, lamps };
}

const SMOKE_V = /* glsl */`
attribute vec4 aP; uniform float uTime, uScale, uAmt; varying float vA;
void main() {
  float life = 7.0, age = fract(uTime / life + aP.w);
  vec3 p = aP.xyz + vec3(1.3, 1.2, 0.5) * age * life + vec3(sin(age * 9.0 + aP.w * 40.0), 0.0, cos(age * 7.0 + aP.w * 30.0)) * 0.35 * age * 3.0;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vA = (1.0 - age) * smoothstep(0.0, 0.08, age) * 0.42 * uAmt;
  gl_PointSize = clamp((0.6 + age * 3.2) * uScale / max(0.5, -mv.z), 1.0, 90.0) * step(0.01, vA);
}`;
const SMOKE_F = /* glsl */`
uniform vec3 uCol; varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0, a = (1.0 - smoothstep(0.2, 1.0, r)) * vA;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uCol, a);
  #include <colorspace_fragment>
}`;

function buildSmoke(ctx, atmo) {
  if (ctx.quality.key === 'low') return null;
  const alt = PROPS.filter((b) => b.type === 'apt' && b.style === 'altbau' && Math.abs(b.z) > 12);
  const src = [];
  for (let i = 0; i < alt.length && src.length < 6; i += 3) {
    const b = alt[(i * 5 + 1) % alt.length], c = Math.cos(b.rot), s = Math.sin(b.rot), lx = b.w * 0.3, lz = b.d * 0.22;
    src.push({ x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c, y: (b.floors || 4) * 3.4 + 0.6, floors: b.floors || 4 });
  }
  const PER = 7, N = src.length * PER, aP = new Float32Array(N * 4);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('aP', new THREE.BufferAttribute(aP, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const night = atmo.tod === 'night';
  const uniforms = { uTime: { value: 0 }, uScale: { value: 500 }, uAmt: { value: 1 }, uCol: { value: new THREE.Color(night ? 0.2 : 0.62, night ? 0.2 : 0.62, night ? 0.22 : 0.64) } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: SMOKE_V, fragmentShader: SMOKE_F, transparent: true, depthWrite: false }));
  pts.frustumCulled = false; pts.name = 'chimney-smoke'; pts.renderOrder = 6;
  ctx.scene.add(pts);
  const fill = () => src.forEach((s, k) => { for (let j = 0; j < PER; j++) aP.set([s.x, s.y, s.z, (j + (k * 0.37) % 1) / PER], (k * PER + j) * 4); geo.attributes.aP.needsUpdate = true; });
  fill();
  let fixed = false;
  return {
    update(dt) {
      uniforms.uTime.value += dt;
      uniforms.uScale.value = ctx.renderer.domElement.height / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
    },
    // once the buildings exist: put the smoke on the real roof (ray down onto the highest collider)
    fixRoofs() {
      if (fixed) return;
      fixed = true;
      for (const s of src) {
        const h = ctx.physics.raycast(new THREE.Vector3(s.x, 40, s.z), new THREE.Vector3(0, -1, 0), 60, { terrain: false, colliders: true, actors: false });
        if (h && h.point.y > s.floors * 3 && h.point.y < s.floors * 3.9 + 1) s.y = h.point.y + 0.5;
      }
      fill();
    },
  };
}

export function createCityLife(ctx, atmo) {
  const smoke = buildSmoke(ctx, atmo);
  const night = atmo.tod === 'night' || atmo.tod === 'dusk';
  let glow = null, scanned = false, clock = Math.random() * T, warm = 0;
  const colorAt = (arr, i, base, k) => { arr[i * 3] = base[0] * k; arr[i * 3 + 1] = base[1] * k; arr[i * 3 + 2] = base[2] * k; };

  return {
    update(dt) {
      smoke?.update(dt);
      clock += dt;
      warm += dt;
      if (!scanned) {
        if (warm < 0.5) return;
        const mesh = ctx.scene.getObjectByName('destruct-cglow');
        if (!mesh || !mesh.instanceColor || mesh.count < 1) { warm = 0; return; }
        scanned = true; glow = { mesh, ...scanGlow(mesh) };
        smoke?.fixRoofs();
      }
      if (!glow) return;
      const { mesh, lights, lamps } = glow, m = mesh.instanceMatrix.array, c = mesh.instanceColor.array;
      let dirty = false;
      for (const g of lights) {
        const ph = (clock + g.axis * 9) % T, st = ph < GREEN ? 2 : ph < YELLOW ? 1 : 0;   // lit bulb index: 0 red 1 yellow 2 green
        if (st === g.state) continue;
        g.state = st; dirty = true;
        g.bulbs.forEach((b, k) => { if (m[b.i * 16] !== 0) colorAt(c, b.i, b.base, k === st ? 1 : 0.07); });
      }
      if (night) for (const l of lamps) {
        if (m[l.i * 16] === 0) continue;
        if (clock > l.next && l.until === 0) l.until = clock + 0.25 + Math.random() * 0.35;
        if (l.until) {
          const f = clock > l.until ? 1 : (Math.random() < 0.5 ? 0.25 + Math.random() * 0.45 : 0.85);
          if (clock > l.until) { l.until = 0; l.next = clock + 3 + Math.random() * 9; }
          colorAt(c, l.i, l.base, f); l.f = f; dirty = true;
        }
      }
      if (dirty) { mesh.instanceColor.clearUpdateRanges(); mesh.instanceColor.needsUpdate = true; }
    },
  };
}
