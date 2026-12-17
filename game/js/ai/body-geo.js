// Procedural soldier geometry: one merged, vertex-coloured mesh per rigid body part, shared by all bots of a team.
// Primitives: body-prim.js, body parts: body-parts.js, weapons: body-weapons.js, per-bot variation shader: body-vary.js.
import * as THREE from 'three';
import { patchFabric } from './body-fabric.js';
import { VARY_DECL, varyColorGlsl, VARY_FRAG_DECL, VARY_EMISSIVE } from './body-vary.js';
import { buildTorso, buildArm, buildLeg, buildPelvis, buildFar, PAL } from './body-parts.js';
import { buildRifle, buildSniper, buildPistol, buildRpg } from './body-weapons.js';

export { DIM } from './body-prim.js';
export { RPG_MUZZLE_Z, WEAPON_MUZZLE_Z, WEAPON_GRIP } from './body-weapons.js';

export function makeCamoTexture() {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const c = cv.getContext('2d');
  c.fillStyle = '#e6e2d0';
  c.fillRect(0, 0, S, S);
  const tones = ['#b9b496', '#8d9070', '#6e7a58', '#a69a76', '#d4d0b8', '#5d6648'];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 70; i++) {
    c.fillStyle = tones[(rnd() * tones.length) | 0];
    c.beginPath();
    const x = rnd() * S, y = rnd() * S, r = 5 + rnd() * 14;
    c.ellipse(x, y, r, r * (0.4 + rnd() * 0.5), rnd() * Math.PI, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 14, 14);   // plain area used by non-camo parts
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

// Head turn without a separate mesh: head vertices (aHead = 1) are rotated about the neck by the per-instance aLook (yaw, pitch, roll).
// The negative joint weights share aLook with the head's Euler angles.
const HEAD_GLSL = `const vec3 NECK = vec3(0.0, 0.5, 0.0);
vec3 rotateJoint(vec3 v, vec3 q) {
  float w = sqrt(max(0.0, 1.0-dot(q,q)));
  return v + 2.0 * cross(q, cross(q,v) + w*v);
}
mat3 headRot(vec3 l) {
  float cy = cos(l.x), sy = sin(l.x), cp = cos(l.y), sp = sin(l.y), cr = cos(l.z), sr = sin(l.z);
  return mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(1.0, 0.0, 0.0, 0.0, cp, sp, 0.0, -sp, cp) * mat3(cr, sr, 0.0, -sr, cr, 0.0, 0.0, 0.0, 1.0);
}`;

export function makeBotMaterial(rich = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: makeCamoTexture(), roughness: 0.85, metalness: 0.04, emissive: new THREE.Color(0x232a1e) });
  // team colour: vertices with aMask = 1 take the per-instance aAccent colour; body-vary.js adds per-bot variants + hit flash
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aMask;\nattribute float aHead;\nattribute vec3 aAccent;\nattribute vec3 aLook;\n' + VARY_DECL + HEAD_GLSL)
      .replace('#include <beginnormal_vertex>', 'mat3 hR = aHead > 0.5 ? headRot(aLook) : mat3(1.0);\n#include <beginnormal_vertex>\nobjectNormal = hR * objectNormal;\nif (aHead < 0.0) objectNormal = normalize(mix(objectNormal, rotateJoint(objectNormal,aLook), -aHead));')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = NECK + hR * (transformed - NECK);\nif (aHead < 0.0) transformed = mix(transformed,rotateJoint(transformed,aLook),-aHead);\nif (partHide > 0.5) transformed = vec3(0.0);')
      .replace('#include <color_vertex>', '#include <color_vertex>\n' + varyColorGlsl(rich));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + VARY_FRAG_DECL)
      .replace('#include <emissivemap_fragment>', VARY_EMISSIVE);
    if (rich) {
      patchFabric(sh);
      // Soft sky bounce on fabric edges. Fade with distance before the far LOD.
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
        float nearBody = 1.0 - smoothstep(5.0, 18.0, length(vViewPosition));
        float clothEdge = 1.0 - clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
        outgoingLight += nearBody * diffuseColor.rgb * vec3(0.65,0.82,1.0) * (0.12 + 0.42*clothEdge*clothEdge);
        #include <opaque_fragment>`);
    }   // Mittel+: fabric grain, folds (body-fabric.js)
  };
  m.customProgramCacheKey = () => (rich ? 'bot-fabric-v4-joints' : 'bot-plain-v3-joints');
  return m;
}

let cache = null;
/** Geometry set shared by all bots (team colour comes from the per-instance accent attribute). */
export function getTemplates() {
  if (cache) return cache;
  const p = PAL;
  const arm = buildArm(p);
  const leg = buildLeg(p);
  cache = {
    pelvis: buildPelvis(p), torso: buildTorso(p), upper: arm.upper, fore: arm.fore, thigh: leg.thigh, shin: leg.shin, boot:leg.boot,
    rifle: buildRifle(), sniper: buildSniper(), pistol: buildPistol(), rpg: buildRpg(), far: buildFar(p),
  };
  return cache;
}
