// Berlin graffiti: ONE small atlas (4 tags, painted on a canvas: fat letters, dark outline, soft overspray halo, drips)
// sampled by the existing wall materials, so no draw call is added. A tag appears in roughly one of six 3.2 m wall cells
// on the street-level band (0.55 .. 2.15 m), always on vertical faces, tinted from a spray-paint palette per cell.
import * as THREE from 'three';

const WORDS = [['BLN', -0.07], ['KIEZ', 0.05], ['RAW', -0.04], ['NEON', 0.08]];

export function graffitiAtlas(aniso) {
  const W = 256, H = 128, c = document.createElement('canvas');
  c.width = W * 2; c.height = H * 2;
  const g = c.getContext('2d');
  let s = 17;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  WORDS.forEach(([word, tilt], i) => {
    const ox = (i % 2) * W, oy = Math.floor(i / 2) * H;
    g.save();
    g.beginPath(); g.rect(ox, oy, W, H); g.clip();
    g.translate(ox + W / 2, oy + H / 2 + 6); g.rotate(tilt);
    g.font = `italic 900 ${word.length > 3 ? 58 : 74}px Impact, "Arial Black", Helvetica, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.shadowColor = 'rgba(255,255,255,0.55)'; g.shadowBlur = 12;                     // overspray halo
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillText(word, 0, 0);
    g.shadowBlur = 0;
    g.strokeStyle = '#000'; g.lineWidth = 9; g.strokeText(word, 0, 0);                // outline
    g.fillStyle = '#fff'; g.fillText(word, 0, 0);                                     // fill (tinted per cell in the shader)
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2; g.strokeText(word, -1.5, -2);   // highlight line
    const w = g.measureText(word).width;
    for (let k = 0; k < 5; k++) {                                                     // paint drips under the letters
      const x = (rnd() - 0.5) * w * 0.8, y0 = 14 + rnd() * 10, l = 8 + rnd() * 26;
      g.fillStyle = '#fff'; g.fillRect(x, y0, 2.2, l);
      g.beginPath(); g.arc(x + 1.1, y0 + l, 2.4, 0, 6.3); g.fill();
    }
    g.restore();
    g.fillStyle = '#fff';                                                             // spray dots around the tag
    for (let k = 0; k < 26; k++) { g.globalAlpha = 0.15 + rnd() * 0.3; g.fillRect(ox + 14 + rnd() * (W - 28), oy + 12 + rnd() * (H - 24), 1.5, 1.5); }
    g.globalAlpha = 1;
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

const FRAG_COMMON = `
varying vec3 jsGW; varying vec3 jsGN; uniform sampler2D tGraf;
float gH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`;
const FRAG_MAP = `#include <map_fragment>
  {
    float gv = 1.0 - abs(jsGN.y) * 3.0;
    vec2 gn = normalize(jsGN.xz + 1e-4);
    float al = jsGW.x * gn.y - jsGW.z * gn.x, plane = dot(jsGW.xz, gn);   // al grows to the viewer's right: tags read correctly from outside
    vec2 cuv = vec2(al / 3.2, (jsGW.y - 0.55) / 1.6);
    vec2 cell = vec2(floor(cuv.x), floor(plane * 2.0 + 0.5));
    float gr = gH(cell + 3.7);
    if (gv > 0.0 && gr > 0.83 && cuv.y > 0.0 && cuv.y < 1.0) {
      float vi = floor(gH(cell + 11.0) * 4.0);
      vec2 a0 = vec2(mod(vi, 2.0), floor(vi / 2.0)) * 0.5;
      vec2 uv = a0 + vec2(fract(cuv.x), cuv.y) * 0.5;
      vec4 gt = textureGrad(tGraf, uv, dFdx(cuv) * 0.5, dFdy(cuv) * 0.5);
      float pick = gH(cell + 23.0) * 6.0;
      vec3 tint = pick < 1.0 ? vec3(0.9, 0.12, 0.1) : pick < 2.0 ? vec3(0.1, 0.35, 0.95) : pick < 3.0 ? vec3(0.95, 0.8, 0.1) : pick < 4.0 ? vec3(0.95) : pick < 5.0 ? vec3(0.9, 0.2, 0.7) : vec3(0.15, 0.85, 0.45);
      float fill = smoothstep(0.55, 0.9, dot(gt.rgb, vec3(0.333)));
      vec3 gc = mix(gt.rgb * 0.15, tint, fill) * 1.1;
      diffuseColor.rgb = mix(diffuseColor.rgb, gc, clamp(gt.a * 0.92, 0.0, 0.92) * gv);
    }
  }`;

/** Add graffiti to a wall material (chains with grime etc.). Not for quality low. */
export function addGraffiti(mat, tex) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.tGraf = { value: tex };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 jsGW; varying vec3 jsGN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  jsGW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  jsGN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
#else
  jsGW = (modelMatrix * vec4(transformed, 1.0)).xyz;
  jsGN = normalize(mat3(modelMatrix) * objectNormal);
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_COMMON)
      .replace('#include <map_fragment>', FRAG_MAP);
  };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '|graf';
  return mat;
}
