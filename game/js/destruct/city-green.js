// Berlin greenery: ONE instanced pool ('cgreen', 1 draw call for the whole city) of crossed alpha-cut quads.
// Used for grass in pavement cracks, shrubs around planters and ivy patches on walls (scaled flat against the wall).
// Procedural blade / leaf texture, tiny wind sway in the vertex shader. Tinted per instance.
import * as THREE from 'three';
import { fbm, hash2, clamp01 } from './noise.js';
import { FX, BEND_GLSL } from '../render/fxuniforms.js';

function greenTexture(aniso) {
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  const R = (i, s) => hash2(i, 3, s);
  for (let i = 0; i < 46; i++) {                       // grass blades fanning out of the bottom edge
    const x = 8 + R(i, 1) * (S - 16), h = 40 + R(i, 2) * 70, lean = (R(i, 3) - 0.5) * 34, w = 2 + R(i, 4) * 3;
    const l = 24 + R(i, 5) * 22;
    g.fillStyle = `hsl(${78 + R(i, 6) * 40},${42 + R(i, 7) * 22}%,${l}%)`;
    g.beginPath(); g.moveTo(x - w, S); g.quadraticCurveTo(x + lean * 0.3, S - h * 0.6, x + lean, S - h); g.quadraticCurveTo(x + lean * 0.3 + w * 0.4, S - h * 0.55, x + w, S); g.fill();
  }
  for (let i = 0; i < 26; i++) {                       // small leaves (shrub / ivy look)
    const x = 14 + R(i, 11) * (S - 28), y = 30 + R(i, 12) * (S - 36), r = 5 + R(i, 13) * 6;
    g.save(); g.translate(x, y); g.rotate(R(i, 14) * 6.28);
    g.fillStyle = `hsl(${90 + R(i, 15) * 34},${38 + R(i, 16) * 25}%,${20 + R(i, 17) * 22}%)`;
    g.beginPath(); g.ellipse(0, 0, r, r * 0.55, 0, 0, 6.28); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
  void fbm; void clamp01;
  return t;
}

/** Two vertical quads crossed at 90 degrees, 1 x 1 m, pivot at the bottom centre (y 0..1). */
export function greenGeometry() {
  const q = (nx, nz) => {
    const x = nx * 0.5, z = nz * 0.5;
    return { p: [-x, 0, -z, x, 0, z, x, 1, z, -x, 1, -z], uv: [0, 0, 1, 0, 1, 1, 0, 1] };
  };
  const a = q(1, 0), b = q(0, 1), pos = [...a.p, ...b.p], uv = [...a.uv, ...b.uv];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(8).fill(0).flatMap(() => [0, 1, 0]), 3));   // lit like the ground: no dark faces
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return geo;
}

/** bend (medium/high): grass, shrubs and ivy lean away from people and vehicles walking through (one uniform array). */
export function greenMaterial(aniso, uTime, bend = false) {
  const m = new THREE.MeshLambertMaterial({ map: greenTexture(aniso), side: THREE.DoubleSide, alphaTest: 0.45, emissive: 0x060c03 });
  m.customProgramCacheKey = () => 'js-cgreen' + (bend ? 'b' : '');
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    if (bend) sh.uniforms.uWalk = FX.walk;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;' + (bend ? BEND_GLSL : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  vec3 ip = instanceMatrix[3].xyz;
  float ph = ip.x * 0.7 + ip.z * 0.9;
  float k = position.y * position.y * 0.07;
  transformed.x += sin(uTime * 1.7 + ph) * k;
  transformed.z += cos(uTime * 1.3 + ph * 1.3) * k;
${bend ? `  vec2 jb = jsBend(ip, position.y * position.y * 0.9);
  transformed += inverse(mat3(instanceMatrix)) * vec3(jb.x, 0.0, jb.y);` : ''}
}`);
  };
  return m;
}
