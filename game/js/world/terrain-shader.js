import { MAP_VARIANT } from '../maps/active.js';
// Terrain surface shader patch: five-layer splat (grass / soil / mud / rock / dirt) with detail layers, bump from the blend height,
// and (medium+) the graphics upgrade: patchy ground colour, rock moss + strata, damp shoreline, baked crevice darkening.
import { isHigh } from './qtier.js';


export function patchMaterial(mat, T, quality, uniforms) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    const field=!!uniforms.uForestBase, gt=!!uniforms.uGroundTint;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aSplat; attribute float aDirt; attribute float aScorch;${quality.key !== 'low' ? ' attribute float aAO; varying float vAO;' : ''}
varying float vScorch;
varying vec4 vSplat; varying float vDirt; varying vec3 vWPos; varying vec3 vWN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vSplat = aSplat; vDirt = aDirt; vScorch = aScorch; vWPos = position; vWN = normal;${quality.key !== 'low' ? ' vAO = aAO;' : ''}`);
    const hi = quality.key !== 'low';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
${field?'uniform sampler2D uForestBase; uniform float uFieldSize;':''}
${gt?'uniform sampler2D uGroundTint; uniform float uGroundSize;':''}
uniform sampler2D tGrass, tSoil, tMud, tRock, tDirt, tMacro;
uniform float uSurfaceClock,uRainRate; uniform vec3 uSkySheen; uniform float uWet, uWaterY; uniform vec3 uGrassTint, uRockTint;${hi ? ' varying float vAO;' : ''}
varying float vScorch;
varying vec4 vSplat; varying float vDirt; varying vec3 vWPos; varying vec3 vWN;
float gH = 0.0;
float shore = 0.0;
vec4 dual(sampler2D t, vec2 p) {
  vec4 a = texture2D(t, p * 0.27);
  ${hi ? 'vec4 b = texture2D(t, vec2(0.8 * p.x + 0.6 * p.y, 0.8 * p.y - 0.6 * p.x) * 0.043 + vec2(0.37, 0.61)); a.rgb *= (0.55 + 0.9 * b.a); a.a = a.a * 0.65 + b.a * 0.35;' : ''}
  ${isHigh(quality) ? 'vec4 d = texture2D(t, vec2(0.6 * p.x - 0.8 * p.y, 0.6 * p.y + 0.8 * p.x) * 1.37 + vec2(0.11, 0.73)); a.rgb *= (0.72 + 0.56 * d.a); a.a = a.a * 0.7 + d.a * 0.3;' : ''}
  return a;
}
vec3 bumpN(vec3 sp, vec3 sn, vec2 dh) {
  vec3 sx = dFdx(sp), sy = dFdy(sp);
  sx *= inversesqrt(max(dot(sx, sx), 1e-12)); sy *= inversesqrt(max(dot(sy, sy), 1e-12));
  vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
  float det = dot(sx, r1);
  vec3 gr = sign(det) * (dh.x * r1 + dh.y * r2);
  vec3 nn = abs(det) * sn - gr;
  float nl = length(nn);
  return nl > 1e-5 ? nn / nl : sn;
}`)
      .replace('#include <map_fragment>', `
vec2 wp = vWPos.xz;
vec4 cg = dual(tGrass, wp), cs = dual(tSoil, wp + 17.0), cm = dual(tMud, wp * 0.8), cd = dual(tDirt, wp * 1.1);
cg.rgb *= uGrassTint;
vec3 wn = normalize(vWN);
vec4 cr;
{
  vec4 rx = texture2D(tRock, vWPos.zy * 0.27), rz = texture2D(tRock, vWPos.xy * 0.27);
  vec4 ry = ${hi ? 'texture2D(tRock, vWPos.xz * 0.27)' : 'rx'};
  vec3 bw = abs(wn); bw *= bw; bw *= bw; bw /= max(bw.x + bw.y + bw.z, 1e-6);
  cr = rx * bw.x + ry * bw.y + rz * bw.z;
  cr.rgb *= uRockTint;
}
float macro = texture2D(tMacro, vWPos.xz * 0.0063).r;
float steep = 1.0 - smoothstep(0.66, 0.86, wn.y);
vec4 W = vec4(vSplat.xyz * (1.0 - steep), vSplat.w + (1.0 - vSplat.w) * steep);
float wd = vDirt * (1.0 - steep);
vec4 hh = vec4(cg.a, cs.a, cm.a, cr.a);
vec4 bw4 = W * (0.15 + hh * hh * 1.6);
float bd = wd * (0.15 + cd.a * cd.a * 1.6) * 1.6;
float tot = bw4.x + bw4.y + bw4.z + bw4.w + bd + 1e-4;
vec3 albedo = (cg.rgb * bw4.x + cs.rgb * bw4.y + cm.rgb * bw4.z + cr.rgb * bw4.w + cd.rgb * bd) / tot;
gH = (cg.a * bw4.x + cs.a * bw4.y + cm.a * bw4.z + cr.a * bw4.w + cd.a * bd) / tot;
${hi ? `{ // graphics upgrade (medium+): patchy lush / dry ground colour, moss + strata on rock, damp shoreline, baked crevice darkening
  float pn = texture2D(tMacro, vWPos.xz * 0.019 + 0.31).r, pn2 = texture2D(tMacro, vWPos.xz * 0.071 + 0.7).r;
  vec3 gpatch = mix(vec3(0.90, 1.06, 0.88), vec3(1.12, 1.03, 0.80), smoothstep(0.4, 0.65, pn));
  float soft = (bw4.x + bw4.y * 0.6) / tot, rk = bw4.w / tot;
  albedo *= mix(vec3(1.0), gpatch, soft);
  albedo *= 1.0 + rk * 0.08 * sin(vWPos.y * 5.0 + macro * 6.0);
  albedo = mix(albedo, vec3(0.10, 0.17, 0.05) * uGrassTint * (0.8 + 0.5 * pn2), rk * smoothstep(0.55, 0.85, wn.y) * smoothstep(0.35, 0.7, pn2) * 0.4);
  albedo *= 1.0 - 0.26 * max(vAO, 0.0) + 0.07 * max(-vAO, 0.0);
  shore = 1.0 - smoothstep(0.0, 0.9, vWPos.y - uWaterY);
  albedo *= 1.0 - 0.34 * shore;
}` : ''}
albedo *= 0.72 + 0.56 * macro;
${gt?`
{ // map ground colour (world/ground-tint.js): forest floor, heath, fields; only over the grass / soil share, detail from the grass layer
 vec4 gt=texture2D(uGroundTint,vWPos.xz/uGroundSize+.5);
 float gw=(bw4.x+bw4.y)/tot;
 // relief of grass / leaf litter (brightness only) keeps the map colour; patches of brown litter and bare crumbly soil break up large flat areas
 const vec3 LUM=vec3(.25,.65,.1);
 float litter=smoothstep(.36,.62,${hi?'texture2D(tMacro,vWPos.xz*.047+.17).r':'macro'}+.35*(cs.a-.5));
 float rel=mix(clamp(dot(cg.rgb/uGrassTint,LUM)/.115,.35,1.9),clamp(dot(cs.rgb,LUM)/.05,.4,2.),.25+.6*litter);
 vec3 lt=gt.rgb*mix(vec3(1.),vec3(1.12,.86,.72),litter*.55)*(.45+.55*rel);
 albedo=mix(albedo,lt*(.62+.5*macro),clamp(gt.a*gw*1.15,0.,1.));
 gH*=${hi?'.6':'.25'};   // the painted roots of the soil layer must not become a carved squiggle pattern
}
`:''}
${MAP_VARIANT.startsWith('kiefernbruch') ? `
{
 vec2 v=vWPos.xz;
 float road=(1.-smoothstep(2.15,2.95,abs(v.x)+.31*cs.a))*(1.-smoothstep(32.,38.,abs(v.y)));
 vec2 cell=v*vec2(3.9,5.6);
 cell.x+=.5*mod(floor(cell.y),2.);
 float tile=fract(sin(dot(mod(floor(cell),64.),vec2(17.2,5.76)))*421.65);
 vec2 joint=abs(fract(cell)-.5);
 float grout=smoothstep(.39,.5,max(joint.x,joint.y));
 vec3 stone=vec3(.31,.27,.21)*(.68+.46*tile)*(1.-.53*grout);
 float moss=smoothstep(.1,.45,macro)*.45*(1.-smoothstep(.1,.7,abs(v.x)));
 albedo=mix(albedo,stone,road*(.86-moss));
}
` : ''}
${field?`
{
 vec3 fieldData=texture2D(uForestBase,vWPos.xz/uFieldSize+.5).rgb;
 float litter=smoothstep(.04,.66,fieldData.g+.23*(cs.a-.5));
 albedo=mix(albedo,vec3(.29,.159,.069)*(.35+cs.rgb)*(.69+cg.a*.51),litter*.78);
 float humus=smoothstep(.22,.85,cs.a*.52+macro*.48);
 albedo*=mix(vec3(.94,.89,.84),vec3(1.04,1.06,.98),humus);
 albedo*=mix(vec3(.47,.51,.55),vec3(1.),fieldData.r);
 albedo+=vec3(.014,.019,.008)*(1.-fieldData.r)*litter;
 albedo+=vec3(.007,.012,.005)*fieldData.b;
}
`:''}
${MAP_VARIANT==='eisenwald'?`
{
 vec2 yard=vWPos.xz;
 float slab=(1.-smoothstep(27.,35.,abs(yard.x)))*(1.-smoothstep(31.,39.,abs(yard.y)));
 vec2 tileCoord=yard/3.6;
 vec2 gap=abs(fract(tileCoord)-.5);
 float seam=1.-smoothstep(.006,.031+min(.08,fwidth(tileCoord.x)),.5-max(gap.x,gap.y));
 float mottled=fract(dot(floor(tileCoord),vec2(.371,.671)));
 vec3 cement=vec3(.23,.214,.193)*(.57+.36*macro+.39*cs.a+.16*mottled);
 float weeds=smoothstep(.36,.79,macro+.16*seam+.2*(cg.a-.5));
 albedo=mix(albedo,cement*(1.-.53*seam),slab*(1.-weeds*.85)*.83);
 gH-=slab*seam*.08;
}
`:''}
albedo *= 1.0 - 0.32 * uWet; // rain-wet ground is darker
float pud = smoothstep(0.5, 0.62, macro + 0.12 * (cs.a - 0.5)) * smoothstep(0.9, 0.97, wn.y) * uWet;
albedo *= 1.0 - 0.4 * pud;
${hi ? `
if(pud>.01){
 vec2 dropCoord=wp*2.7;
 float seed=fract(sin(dot(mod(floor(dropCoord),128.),vec2(16.7,31.9)))*713.59);
 float age=fract(uSurfaceClock*(.82+seed)+seed);
 float rim=1.-smoothstep(.012,.049,abs(length(fract(dropCoord)-.5)-age*.45));
 float closeUp=1.-smoothstep(8.,29.,length(vViewPosition));
 float skyAngle=pow(1.-clamp(abs(dot(normalize(cameraPosition-vWPos),wn)),0.,1.),3.);
 albedo=mix(albedo,uSkySheen*.58,pud*(skyAngle*.53+.08));
 albedo+=uSkySheen*rim*(1.-age)*pud*closeUp*.38*uRainRate;
}
` : ''}
if (vScorch > 0.003) { // blast craters: scorched, dark soil
  float sc = clamp(vScorch * (0.75 + 0.5 * macro) * 1.15, 0.0, 1.0);
  albedo = mix(albedo, vec3(0.045, 0.036, 0.03) + albedo * 0.1, sc * 0.92);
}
diffuseColor.rgb *= albedo * 1.35;
float wet = clamp(W.z + shore * 0.8, 0.0, 1.0);
`)
      .replace('#include <roughnessmap_fragment>', `
float roughnessFactor = mix(0.97, 0.42, clamp(wet * 0.85 + uWet * 0.55, 0.0, 1.0));
roughnessFactor = mix(roughnessFactor, 0.06, pud);
`)
      .replace('#include <normal_fragment_maps>', `#define SNOW_KEEP ((1.0 - 0.42 * clamp(bd / tot * 1.4, 0.0, 1.0)) * (1.0 - 0.9 * clamp(vScorch * 1.2, 0.0, 1.0)))
#include <normal_fragment_maps>
{
  float fade = 1.0 - smoothstep(18.0, 70.0, length(vViewPosition));
  normal = bumpN(-vViewPosition, normal, clamp(vec2(dFdx(gH), dFdy(gH)), vec2(-0.08), vec2(0.08)) * (7.0 * fade * (1.-.85*pud)));
}
`);
  };
}

