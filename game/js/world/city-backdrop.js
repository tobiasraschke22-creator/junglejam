// Far-away city silhouette (skyline ring; the TV tower is a real structure now, see js/levolution/) drawn at "infinite"
// distance behind everything (depth at the far plane, follows the camera like the sky). The colour follows the sky horizon, so dusk / night / rain tint it too.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const VERT = /* glsl */`
varying vec3 vN;
void main() {
  vN = normal;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww * vec4(1.0, 1.0, 0.99999, 1.0);
}`;
const FRAG = /* glsl */`
uniform vec3 uCol, uSun;
varying vec3 vN;
void main() {
  float s = 0.78 + 0.22 * max(dot(normalize(vN), uSun), 0.0);
  gl_FragColor = vec4(uCol * s, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function buildBackdrop(ctx, atmo) {
  const R = 44, parts = [];
  // skyline ring: low blocks of varying height all around
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const N = 64;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rnd() * 0.05, w = 2.4 + rnd() * 3.4, h = 0.9 + rnd() * 1.9 + (rnd() < 0.12 ? 1.8 : 0), dd = 1.5 + rnd() * 2;
    const b = new THREE.BoxGeometry(w, h + 3, dd);
    b.rotateY(-a + Math.PI / 2);
    b.translate(Math.cos(a) * R, (h - 3) / 2, Math.sin(a) * R);
    parts.push(b);
  }
  // (the Fernsehturm is a real structure now: js/levolution/)
  const geo = mergeGeometries(parts.map((g) => { const x = g.index ? g.toNonIndexed() : g; x.deleteAttribute('uv'); return x; }));
  const col = new THREE.Color();
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, fog: false, depthWrite: false,
    uniforms: { uCol: { value: col }, uSun: { value: atmo.sunDir.clone() } },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 11;
  mesh.name = 'skyline';
  ctx.scene.add(mesh);
  const night = atmo.night || 0;
  return {
    update() {
      mesh.position.copy(ctx.camera.position);
      col.copy(atmo.horizon).multiplyScalar(night > 0.5 ? 0.45 : 0.6);
    },
  };
}
