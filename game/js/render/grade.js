// Colour grading per map + time of day. Costs no extra pass:
//  - high:   folded into the existing OutputPass (after tone mapping, before the sRGB transfer)
//  - medium: folded into the material tone-mapping chunk (a handful of ALU ops, constants baked in)
//  - low:    untouched (exact same shaders as before)
// Values are deliberately mild (lush jungle, cool grey-blue Berlin) so nothing looks oversaturated.
import * as THREE from 'three';

const G = {
  jungle: {
    day:   { sat: 1.07, con: 1.07, gain: [1.03, 1.01, 0.95], lift: [0.000, 0.010, 0.004], vig: 0.10 },
    dusk:  { sat: 1.08, con: 1.08, gain: [1.05, 0.99, 0.92], lift: [0.010, 0.004, 0.012], vig: 0.14 },
    night: { sat: 0.92, con: 1.03, gain: [0.95, 1.0, 1.07], lift: [0.000, 0.006, 0.022], vig: 0.16 },
  },
  berlin: {
    day:   { sat: 0.92, con: 1.1, gain: [0.99, 1.0, 1.03], lift: [0.006, 0.008, 0.016], vig: 0.10 },
    dusk:  { sat: 0.95, con: 1.09, gain: [1.04, 0.98, 0.93], lift: [0.012, 0.008, 0.024], vig: 0.14 },
    night: { sat: 0.82, con: 1.03, gain: [0.94, 0.99, 1.05], lift: [0.004, 0.008, 0.022], vig: 0.16 },
  },
};

export function getGrade(mapId, tod) {
  const m = G[mapId] || G.jungle;
  return m[tod] || m.day;
}

const f = (v) => v.toFixed(4);
const v3 = (a) => `vec3(${f(a[0])}, ${f(a[1])}, ${f(a[2])})`;

/** GLSL snippet: modifies `gl_FragColor.rgb` (linear, display-referred). `vig` expression optional (screen-space factor 0..1). */
export function gradeGLSL(g, vigExpr = '1.0') {
  return `
  {
    vec3 gc = max(gl_FragColor.rgb, vec3(0.0));
    float gl = dot(gc, vec3(0.2126, 0.7152, 0.0722));
    gc = mix(vec3(gl), gc, ${f(g.sat)});
    vec3 gg = pow(gc, vec3(0.4545));
    gg = clamp((gg - 0.5) * ${f(g.con)} + 0.5, 0.0, 1.0) * ${v3(g.gain)} + ${v3(g.lift)} * (1.0 - gg);
    gc = pow(max(gg, vec3(0.0)), vec3(2.2));
    gl_FragColor.rgb = gc * mix(1.0, ${vigExpr}, ${f(g.vig)});
  }`;
}

/** Medium: replace the tone-mapping shader chunk so every material applies the grade (once, before any program compiles). */
export function installChunkGrade(g) {
  if (THREE.ShaderChunk.__jsGraded) return;
  THREE.ShaderChunk.tonemapping_fragment = `
#if defined( TONE_MAPPING )
  gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
  ${gradeGLSL(g)}
#endif
`;
  THREE.ShaderChunk.__jsGraded = true;
}

/** High: patch an OutputPass so it grades after tone mapping (no extra pass). */
export function patchOutputPass(pass, g) {
  const m = pass.material;
  m.fragmentShader = m.fragmentShader.replace('// color space', gradeGLSL(g, 'smoothstep(1.05, 0.35, length((vUv - 0.5) * vec2(1.15, 1.0)))') + '\n// color space');
  m.needsUpdate = true;
}
