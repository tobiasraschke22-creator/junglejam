// Conquest flags: metal pole + halyard, cloth that slides up/down with |progress| and waves in the wind,
// marker stones and a faint glowing ring showing the capture radius. 3 draw calls for all flags.
import * as THREE from 'three';
import { TEAMS } from '../config.js';
import { MeshBuilder, addBox, addCylinder } from './meshbuild.js';

const RADIUS = 12;           // matches CONQUEST.radius
const POLE_H = 7.2;
const CLOTH_W = 2.1, CLOTH_H = 1.35;
const LOW = 1.0, HIGH = POLE_H - CLOTH_H - 0.25; // cloth bottom edge: bottom of the travel .. top
const SHRINE = /^(roof|roofcomb|shrine|altar|lintel|parapet)/;

const RING_V = /* glsl */`
attribute float aFlag; attribute float aAng; attribute float aEdge; attribute float aVis;
uniform vec3 uCol[5]; uniform float uA[5]; uniform float uTime; uniform vec3 uCam;
varying vec3 vCol; varying float vA; varying vec2 vP;
void main() {
  int k = int(aFlag + 0.5);
  vCol = uCol[k];
  float dash = 0.55 + 0.45 * sin(aAng * 90.0);
  float edge = 1.0 - abs(aEdge * 2.0 - 1.0);
  float d = distance(position.xz, uCam.xz);
  vA = uA[k] * aVis * dash * pow(edge, 1.3) * (1.0 - smoothstep(70.0, 130.0, d));
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;
const RING_F = /* glsl */`
varying vec3 vCol; varying float vA;
void main() {
  if (vA < 0.01) discard;
  gl_FragColor = vec4(vCol, vA);
  #include <colorspace_fragment>
}`;

export function buildFlags(ctx) {
  const flags = (ctx.match?.conquest || ctx.match?.frontline)?.flags;   // Eroberung: Flaggen, Frontlinie: Stützpunkte
  if (!flags?.length) return null;
  const phys = ctx.physics;
  const down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();

  /** Highest walkable surface at (x,z), avoiding the shrine; falls back to a ring of offsets around the flag. */
  function surface(f) {
    const tries = [[0, 0], [3.4, 3.4], [-3.4, 3.4], [3.4, -3.4], [-3.4, -3.4], [5, 0], [-5, 0], [0, 5], [0, -5]];
    for (const [dx, dz] of tries) {
      const x = f.x + dx, z = f.z + dz;
      o.set(x, 80, z);
      const hit = phys.raycast(o, down, 120, { terrain: true, colliders: true, actors: false });
      if (!hit) continue;
      const grp = hit.collider?.data?.group;
      if (grp && SHRINE.test(grp)) continue;                 // would stand on the shrine roof
      if (hit.type === 'collider' && hit.point.y > f.y + 14) continue;
      if (hit.normal && hit.normal.y < 0.9) continue;
      return { x, y: hit.point.y, z };
    }
    return { x: f.x, y: f.y, z: f.z };
  }

  const sb = new MeshBuilder();       // poles, halyards, marker stones (static, vertex-coloured)
  const cb = new MeshBuilder();       // cloth: aFlag / aW attributes added below
  const flagIdx = [], clothW = [];
  const ringPos = [], ringFlag = [], ringAng = [], ringEdge = [], ringVis = [];
  const spots = [];

  flags.forEach((f, k) => {
    const s = surface(f);
    spots.push(s);
    const metal = [0.55, 0.57, 0.6], dark = [0.28, 0.3, 0.32];
    addCylinder(sb, s.x, s.y - 0.1, s.z, s.y + 0.35, 0.28, 0.2, 10, { tint: [0.6, 0.6, 0.56] });          // plinth
    addCylinder(sb, s.x, s.y + 0.3, s.z, s.y + POLE_H, 0.075, 0.05, 8, { tint: metal });                  // pole
    addCylinder(sb, s.x, s.y + POLE_H - 0.02, s.z, s.y + POLE_H + 0.18, 0.1, 0.02, 8, { tint: [0.85, 0.7, 0.3] }); // finial
    addCylinder(sb, s.x + 0.14, s.y + 0.9, s.z, s.y + POLE_H - 0.1, 0.012, 0.012, 4, { tint: dark });     // halyard rope
    addBox(sb, s.x + 0.14, s.y + 1.0, s.z, 0.05, 0.1, 0.05, 0, { uvScale: 1, tint: dark });               // cleat
    // cloth: CLOTH_W x CLOTH_H plane hanging off the pole toward +x, 10 x 3 quads
    const nx = 10, ny = 3, ids = [];
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        const w = (i / nx) * CLOTH_W;
        ids.push(cb.v(s.x + 0.1 + w, s.y + LOW + (j / ny) * CLOTH_H, s.z, 0, 0, 1, i / nx, j / ny, 1, 1, 1, 0));
        flagIdx.push(k); clothW.push(w);
      }
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = ids[j * (nx + 1) + i], b = ids[j * (nx + 1) + i + 1], c = ids[(j + 1) * (nx + 1) + i + 1], d = ids[(j + 1) * (nx + 1) + i];
      cb.quad(a, b, c, d);
    }
    // marker stones + ring decal on the ground at the capture radius
    const SEG = 120, W = 0.7;
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      for (const [e, r] of [[0, RADIUS - W / 2], [1, RADIUS + W / 2]]) {
        const x = f.x + c * r, z = f.z + sn * r, h = phys.heightAt(x, z);
        ringPos.push(x, h + 0.09, z); ringFlag.push(k); ringAng.push(a); ringEdge.push(e);
        ringVis.push(h < -0.9 ? 0 : 1);
      }
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2, x = f.x + Math.cos(a) * RADIUS, z = f.z + Math.sin(a) * RADIUS, h = phys.heightAt(x, z);
      if (h < -0.6 || phys.overlapSphere(x, h + 0.5, z, 0.45).length) continue;
      addBox(sb, x, h + 0.32, z, 0.17, 0.4, 0.17, a, { uvScale: 1, tint: [0.62, 0.6, 0.55], topTint: [0.5, 0.58, 0.4] });
    }
  });

  // ---- static mesh
  const sg = sb.toGeometry(false);
  const stat = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xffffff }));
  stat.castShadow = ctx.quality.shadows && ctx.quality.key !== 'low'; stat.name = 'flags-static';

  // ---- cloth mesh (colour + lift per flag via uniform arrays)
  const cg = cb.toGeometry(false);
  cg.setAttribute('aFlag', new THREE.Float32BufferAttribute(flagIdx, 1));
  cg.setAttribute('aW', new THREE.Float32BufferAttribute(clothW, 1));
  const pad = (f) => Array.from({ length: Math.max(5, flags.length) }, f);   // shader arrays hold 5 entries (maps with fewer flags)
  const uCol = pad(() => new THREE.Color(0xc8c8c0)), uLift = pad(() => 0);
  const uTime = { value: 0 };
  const clothMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: 0xffffff, emissive: 0x151515 });
  clothMat.onBeforeCompile = (sh) => {
    sh.uniforms.uCol = { value: uCol }; sh.uniforms.uLift = { value: uLift }; sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFlag; attribute float aW; uniform vec3 uCol[5]; uniform float uLift[5]; uniform float uTime; varying vec3 vFC;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
int fk = int(aFlag + 0.5);
vFC = uCol[fk];
float ph = uTime * 4.2 - aW * 3.4 + aFlag * 1.7 + transformed.y * 0.9;
transformed.y += uLift[fk] - aW * aW * 0.025 + sin(ph * 1.7) * 0.03 * aW;
transformed.z += sin(ph) * 0.14 * aW + sin(ph * 2.3 + 1.0) * 0.04 * aW;
transformed.x -= (1.0 - cos(sin(ph) * 0.2)) * aW * 0.5;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFC;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vFC;');
  };
  const cloth = new THREE.Mesh(cg, clothMat);
  cloth.frustumCulled = false; cloth.name = 'flags-cloth';

  // ---- ring decal
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(ringPos, 3));
  rg.setAttribute('aFlag', new THREE.Float32BufferAttribute(ringFlag, 1));
  rg.setAttribute('aAng', new THREE.Float32BufferAttribute(ringAng, 1));
  rg.setAttribute('aEdge', new THREE.Float32BufferAttribute(ringEdge, 1));
  rg.setAttribute('aVis', new THREE.Float32BufferAttribute(ringVis, 1));
  // two triangles per ring segment: vertices come in (inner, outer) pairs
  const idx = [];
  const per = 121 * 2;
  flags.forEach((_, k) => {
    for (let i = 0; i < 120; i++) { const a = k * per + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  rg.setIndex(idx);
  rg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const rCol = pad(() => new THREE.Color(0xc8c8c0)), rA = pad(() => 0.25);
  const ringMat = new THREE.ShaderMaterial({
    vertexShader: RING_V, fragmentShader: RING_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uCol: { value: rCol }, uA: { value: rA }, uTime, uCam: { value: new THREE.Vector3() } },
  });
  const ring = new THREE.Mesh(rg, ringMat);
  ring.frustumCulled = false; ring.renderOrder = 4; ring.name = 'flags-ring';

  const group = new THREE.Group();
  group.name = 'flags';
  group.add(stat, cloth, ring);
  ctx.scene.add(group);

  const neutral = new THREE.Color(0xc8c8c0), cA = new THREE.Color(TEAMS.A.color), cB = new THREE.Color(TEAMS.B.color);
  const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let t = 0;

  return {
    spots,
    update(dt) {
      t += dt;
      uTime.value = t;
      ringMat.uniforms.uCam.value.copy(ctx.camera.position);
      flags.forEach((f, k) => {
        const p = f.progress, ap = Math.abs(p);
        const team = p > 0 ? cA : cB;
        uCol[k].copy(neutral).lerp(team, sm(0.02, 0.2, ap));
        uLift[k] += (((HIGH - LOW) * sm(0, 1, ap) * 0.999) - uLift[k]) * Math.min(1, dt * 3); // slide along the pole
        const own = f.owner === 'A' ? cA : f.owner === 'B' ? cB : null;
        rCol[k].copy(own || neutral).lerp(f.contested ? new THREE.Color(1, 0.75, 0.2) : (own || neutral), f.contested ? 0.6 : 0);
        rA[k] = (own ? 0.38 : 0.2) + (f.contested ? 0.22 + 0.2 * Math.sin(t * 6) : 0);
      });
    },
  };
}
