// Colour grading per map + time of day. Costs no extra pass:
//  - high/ultra: folded into the existing OutputPass (after tone mapping, before the sRGB transfer)
//  - medium: folded into the material tone-mapping chunk (a handful of ALU ops, constants baked in)
//  - low:    untouched (exact same shaders as before)
// Values are deliberately mild (lush jungle, cool grey-blue Berlin) so nothing looks oversaturated. Each grade has:
//  sat/con/gain/lift (as before), vib (vibrance: lifts dull colours more than vivid ones), curve (filmic S-curve 0..1),
//  sh/hi (split toning: tint added in the shadows / highlights), vig (vignette).
import * as THREE from 'three';

const L = (sat, con, gain, lift, vig, vib, curve, sh, hi) => ({ sat, con, gain, lift, vig, vib, curve, sh, hi });

const G = {
  jungle: {
    day:   L(1.05, 1.06, [1.03, 1.01, 0.95], [0.000, 0.010, 0.004], 0.10, 0.22, 0.30, [-0.004, 0.006, 0.010], [0.016, 0.008, -0.012]),
    dusk:  L(1.06, 1.08, [1.05, 0.99, 0.92], [0.010, 0.004, 0.012], 0.14, 0.18, 0.34, [0.004, -0.004, 0.016], [0.026, 0.010, -0.020]),
    night: L(0.92, 1.03, [0.95, 1.00, 1.07], [0.000, 0.006, 0.022], 0.16, 0.10, 0.22, [-0.004, 0.004, 0.020], [-0.006, 0.004, 0.018]),
  },
  berlin: {
    day:   L(0.94, 1.10, [0.99, 1.00, 1.03], [0.006, 0.008, 0.016], 0.10, 0.16, 0.34, [-0.006, 0.002, 0.014], [0.012, 0.006, -0.006]),
    dusk:  L(0.98, 1.09, [1.04, 0.98, 0.93], [0.012, 0.008, 0.024], 0.14, 0.16, 0.36, [0.000, -0.004, 0.018], [0.030, 0.012, -0.024]),
    night: L(0.84, 1.03, [0.94, 0.99, 1.05], [0.004, 0.008, 0.022], 0.16, 0.08, 0.24, [-0.004, 0.002, 0.020], [0.000, 0.004, 0.014]),
  },
};

// Per-map trims (applied on top of the family grade): multipliers for sat/con/gain, additions for the tints.
const T = (sat = 1, con = 1, gain = [1, 1, 1], sh = [0, 0, 0], hi = [0, 0, 0]) => ({ sat, con, gain, sh, hi });
const TRIM = {
  'jungle-falls':   T(1.05, 1.02, [0.98, 1.02, 1.03], [-0.004, 0.004, 0.012]),             // cool mist, deeper greens
  'jungle-village': T(1.02, 1.0, [1.03, 1.0, 0.96], [0, 0, 0], [0.012, 0.004, -0.010]),    // warm, dusty clearing
  'jungle-swamp':   T(0.90, 1.04, [0.96, 1.01, 0.94], [-0.006, 0.010, 0.000]),             // murky olive
  'jungle-caves':   T(0.92, 1.10, [0.95, 0.98, 1.04], [-0.004, 0.002, 0.016]),             // cold, darker
  quick:            T(1.0, 1.04),
  insel:            T(0.98, 1.10, [1.02, 1.0, 0.99], [-0.004, 0.002, 0.010], [0.012, 0.004, -0.006]),   // klare Tropensonne
  gebirge:          T(0.98, 1.08, [1.0, 1.0, 1.03], [-0.004, 0.0, 0.012], [0.008, 0.004, -0.006]),   // crisp alpine air
  'frontline-nord': T(0.96, 1.05, [1.02, 1.0, 0.97], [0, 0.002, 0.008], [0.010, 0.006, -0.008]),   // warm farmland, slightly muted
  'havelheide-winter': T(0.86, 1.05, [0.98, 1.0, 1.04], [-0.004, 0.0, 0.012]),
  'berlin-hof':     T(0.96, 1.04, [1.0, 0.99, 0.97]),
  'berlin-park':    T(1.12, 1.0, [0.98, 1.02, 0.98], [0, 0.006, 0]),
  'berlin-site':    T(0.98, 1.06, [1.03, 1.0, 0.94], [0, 0, 0], [0.014, 0.008, -0.010]),
  'berlin-winter':  T(0.80, 1.06, [0.98, 1.0, 1.05], [-0.004, 0.0, 0.016]),
  'berlin-spree':   T(1.0, 1.04, [0.98, 1.01, 1.03], [-0.004, 0.006, 0.012]),
  'urban-altstadt': T(1.04, 1.06, [1.03, 1.0, 0.95], [0.004, 0.002, 0.0], [0.016, 0.010, -0.010]),   // midday heat: warm sand, hard contrast, golden highlights
  'urban-industrie': T(0.88, 1.06, [0.99, 1.0, 1.01], [-0.002, 0.0, 0.008], [0.010, 0.005, -0.004]),   // cold, desaturated concrete grey
  'urban-neon':     T(1.22, 1.06, [1.04, 0.96, 1.08], [0.014, -0.006, 0.026], [0.018, 0.0, 0.020]),   // cool magenta night: rich neon colours, violet shadows
};
const mul3 = (a, b) => a.map((v, i) => v * b[i]);
const add3 = (a, b) => a.map((v, i) => v + b[i]);

/** family: 'jungle' | 'berlin' (MAP_ID), variant: the chosen map id (MAP_VARIANT, optional). */
export function getGrade(family, tod, variant) {
  const m = G[family] || G.jungle;
  const base = m[tod] || m.day, t = TRIM[variant];
  const g = { ...base, vib: base.vib + .055, vig: base.vig * .8,
    sh: add3(base.sh, [.004, .008, .012]),
    hi: add3(base.hi, tod === 'night' ? [0,0,0] : [.018,.006,-.009]) };
  if (!t) return g;
  return { ...g, sat: g.sat * t.sat, con: g.con * t.con, gain: mul3(g.gain, t.gain), sh: add3(g.sh, t.sh), hi: add3(g.hi, t.hi) };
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
    float gx = max(max(gc.r, gc.g), gc.b), gn = min(min(gc.r, gc.g), gc.b);
    gc = mix(vec3(gl), gc, 1.0 + ${f(g.vib)} * (1.0 - clamp((gx - gn) / max(gx, 0.0001), 0.0, 1.0)));
    vec3 gg = clamp(pow(max(gc, vec3(0.0)), vec3(0.4545)), 0.0, 1.0);
    gg = clamp((gg - 0.5) * ${f(g.con)} + 0.5, 0.0, 1.0);
    gg = mix(gg, gg * gg * (3.0 - 2.0 * gg), ${f(g.curve)});
    float gl2 = dot(gg, vec3(0.2126, 0.7152, 0.0722));
    gg += ${v3(g.sh)} * (1.0 - smoothstep(0.0, 0.5, gl2)) + ${v3(g.hi)} * smoothstep(0.5, 1.0, gl2);
    gg = gg * ${v3(g.gain)} + ${v3(g.lift)} * (1.0 - gg);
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

/** High / Ultra: patch an OutputPass so it grades after tone mapping (no extra pass). */
export function patchOutputPass(pass, g) {
  const m = pass.material;
  // safety net: a stray NaN / Inf / absurd value from any material must not turn into neon pixels (min/max return the number on Direct3D)
  m.fragmentShader = m.fragmentShader.replace('gl_FragColor = texture2D( tDiffuse, vUv );', 'gl_FragColor = texture2D( tDiffuse, vUv );\n\t\t\tgl_FragColor.rgb = min( max( gl_FragColor.rgb, vec3( 0.0 ) ), vec3( 64.0 ) );');
  m.fragmentShader = m.fragmentShader.replace('// color space', gradeGLSL(g, 'smoothstep(1.05, 0.35, length((vUv - 0.5) * vec2(1.15, 1.0)))') + '\n// color space');
  m.needsUpdate = true;
}
