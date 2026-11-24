// Window glass for the Berlin pool 'cglass' (medium/high only, same draw call, no extra texture):
//   - Fresnel: the pane turns more opaque / more mirror-like at grazing angles (the sky probe becomes visible)
//   - faint smudges
//   - "inside life" for real building windows (pane thickness 0.05, outside view only): curtains, half-drawn blinds, or a fake
//     room behind the pane (back wall, side walls, floor, ceiling, picture, shelf) found by a ray box test in pane space.
//     Real rooms exist behind these panes, so the fake room only fades in with distance (6 m ... 20 m); curtains/blinds sit in the glass plane.
//     Lit night windows (warm instance tint) are left to litGlass.
// `day` = brightness of the rooms (1 day, 0.55 dusk, 0.18 night).
const VARY = 'varying vec3 jgP; varying vec3 jgC; varying vec3 jgS; varying vec3 jgI;';

const VERT = `#include <begin_vertex>
#ifdef USE_INSTANCING
  {
    vec3 jgSc = max(vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)), vec3(1e-4));
    mat3 jgR = mat3(modelMatrix) * mat3(instanceMatrix[0].xyz / jgSc.x, instanceMatrix[1].xyz / jgSc.y, instanceMatrix[2].xyz / jgSc.z);
    vec3 jgO = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    jgP = position * jgSc; jgS = jgSc; jgI = jgO;
    jgC = (cameraPosition - jgO) * jgR;                 // camera in pane space (metres, +z = outside)
  }
#else
  jgP = vec3(0.0); jgS = vec3(0.0); jgC = vec3(0.0); jgI = vec3(0.0);
#endif`;

const FUNCS = (day) => `${VARY}
float jgh(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float jgn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(jgh(vec3(i, 1.0)), jgh(vec3(i + vec2(1.0, 0.0), 1.0)), f.x), mix(jgh(vec3(i + vec2(0.0, 1.0), 1.0)), jgh(vec3(i + 1.0, 1.0)), f.x), f.y); }
// fake room behind the pane: ro = point on the glass (z = 0), rd = view ray going to -z
vec3 jgRoom(vec3 ro, vec3 rd, float a, float b, float hw, float hh) {
  float D = 2.6 + 1.6 * a, ex = 0.4 + 0.8 * b;
  float x0 = -hw - ex, x1 = hw + ex * (0.5 + a), y0 = -hh - 0.9, y1 = hh + 0.35;
  float sb = D / -rd.z;
  float sx = rd.x > 0.0 ? (x1 - ro.x) / rd.x : (x0 - ro.x) / rd.x;
  float sy = rd.y > 0.0 ? (y1 - ro.y) / rd.y : (y0 - ro.y) / rd.y;
  float s = min(sb, min(sx, sy));
  vec3 h = ro + rd * s;
  vec3 wall = mix(vec3(0.86, 0.82, 0.72), vec3(0.66, 0.74, 0.8), b);
  wall = mix(wall, vec3(0.8, 0.7, 0.62), step(0.75, a));
  vec3 col;
  if (s == sb) {                                               // back wall: picture frame + low shelf
    col = wall * 0.95;
    vec2 pf = abs(h.xy - vec2((a - 0.5) * hw, hh * 0.15));
    if (pf.x < 0.38 && pf.y < 0.26) col = mix(vec3(0.25, 0.3, 0.38), vec3(0.75, 0.62, 0.35), step(0.5, jgh(vec3(a, b, 4.0)))) * (pf.x < 0.32 && pf.y < 0.2 ? 1.0 : 0.4);
    if (h.y < y0 + 0.95 && abs(h.x - (b - 0.5) * hw * 1.4) < 0.7) col = vec3(0.22, 0.15, 0.1);
  } else if (s == sx) col = wall * 0.72;
  else col = s * rd.y > 0.0 ? vec3(0.9, 0.9, 0.88) : vec3(0.26, 0.17, 0.11);
  float depth = clamp(s / (D + 1.5), 0.0, 1.0);
  return col * mix(1.0, 0.3, depth) * ${day.toFixed(2)} * 0.3;   // rooms are dim next to the sunlit facade
}`;

const FRAG = (day) => `#include <normal_fragment_maps>
  {
    float jgFr = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
    float jgLit = step(0.05, diffuseColor.r - diffuseColor.b);
    float jgSm = smoothstep(0.55, 0.9, jgn(jgP.xy * 2.6 + jgI.xz * 3.1)) * 0.5 + smoothstep(0.6, 0.9, jgn(jgP.xy * 11.0 + 5.0)) * 0.3;
    diffuseColor.rgb *= 1.0 - jgSm * 0.12;
    diffuseColor.a = clamp(diffuseColor.a + jgFr * 0.5 + jgSm * 0.05, 0.0, 0.92);
    bool jgWin = abs(jgS.z - 0.05) < 0.004 && jgS.x > 0.4 && jgS.y > 0.8 && jgC.z > 0.03 && jgLit < 0.5;
    if (jgWin) {
      vec3 ji = floor(jgI * 2.0 + 0.5);
      float a = jgh(ji), b = jgh(ji + 3.7), cs = jgh(ji + 8.1);
      float hw = 0.5 * jgS.x, hh = 0.5 * jgS.y, dist = length(jgC);
      vec3 ro = vec3(jgP.xy, 0.0), rd = ro - jgC;
      float rm = smoothstep(6.0, 20.0, dist);
      vec3 room = jgRoom(ro, rd, a, b, hw, hh);
      vec3 col = diffuseColor.rgb; float al = diffuseColor.a;
      col = mix(col, room, rm * 0.8); al = mix(al, 0.62, rm);
      float cov = 0.0; vec3 fab = vec3(0.0);
      if (cs < 0.3) {                                            // curtains drawn, gap in the middle
        float side = smoothstep(0.1, 0.16, abs(jgP.x) / hw - 0.18 - 0.2 * b);
        cov = side * 0.95;
        fab = mix(vec3(0.85, 0.82, 0.74), vec3(0.62, 0.7, 0.66), step(0.5, a)) * (0.72 + 0.28 * sin(jgP.x * 24.0 + a * 6.0)) * (0.35 + 0.65 * ${day.toFixed(2)}) * 0.42;
      } else if (cs < 0.5) {                                     // blinds pulled down part way
        float drop = hh * (0.2 + 0.9 * a);
        cov = step(hh - jgP.y, drop) * (0.55 + 0.4 * step(0.45, fract(jgP.y * 16.0)));
        fab = vec3(0.8, 0.79, 0.74) * (0.8 + 0.2 * fract(jgP.y * 16.0)) * (0.35 + 0.65 * ${day.toFixed(2)}) * 0.45;
      }
      col = mix(col, fab, cov); al = mix(al, 0.96, cov);
      diffuseColor.rgb = col; diffuseColor.a = al;
    }
  }`;

export function addGlassLife(mat, day = 1) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VARY}`).replace('#include <begin_vertex>', VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FUNCS(day)}`).replace('#include <normal_fragment_maps>', FRAG(day));
  };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '|gl' + day;
  return mat;
}
