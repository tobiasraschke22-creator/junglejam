// Sky dome (gradient, sun, drifting clouds), humid jungle haze (exponential fog),
// light tuning and an underwater tint. Tropical late-morning look.
import * as THREE from 'three';
import { MAP } from '../config.js';
import { RIVER, riverDist, MAP_ID, FEATURES } from '../world/layout.js';
import { MAP_VARIANT } from '../maps/active.js';
import { getGrade, installChunkGrade } from './grade.js';
import { createBlobShadows } from './blobshadow.js';
import { VERT, FRAG } from './sky-shader.js';
import { installHeightFog, fogParams } from './fogheight.js';

/** Time-of-day presets. */
const TOD = {
  day: {
    dir: [0.8, 0.58, -0.18], sunCol: 0xffe0a8, light: [1.0, 0.87, 0.63], sun: 3.65, hemi: 1.42, hemiSky: 0xa2daf9, hemiGround: 0x56683a,
    horizon: 0xa4dbdc, zenith: 0x2269ae, greyH: 0x7b8786, greyZ: 0x4c5862, greySky: 0x9aa8b4, exposure: 0.92, fog: 1, night: 0, bright: 1, shadows: true,
  },
  dusk: {
    dir: [0.9, 0.17, -0.38], sunCol: 0xff8a40, light: [1.0, 0.56, 0.3], sun: 2.5, hemi: 1.4, hemiSky: 0xb6ade6, hemiGround: 0x3c3a2c,
    horizon: 0xffad74, zenith: 0x343376, greyH: 0x8a6e66, greyZ: 0x3e4260, greySky: 0x8c7f88, exposure: 1.0, fog: 1.21, night: 0, bright: 0.7, shadows: true,
  },
  night: {
    dir: [-0.5, 0.66, 0.35], sunCol: 0x9fb4ff, light: [0.5, 0.64, 1.0], sun: 1.0, hemi: 0.89, hemiSky: 0x658bbd, hemiGround: 0x142018,
    horizon: 0x244269, zenith: 0x080c28, greyH: 0x0b121e, greyZ: 0x04070e, greySky: 0x34445c, exposure: 1.38, fog: 1.35, night: 1, bright: 0.28, shadows: false,
  },
};

/** Berlin: grey concrete bounce light and a paler, hazier horizon instead of the green jungle tones. */
const CITY_TOD = {
  day: { hemiSky: 0xb4cce8, hemiGround: 0x908d88, horizon: 0xc3cacf, greyH: 0x858b90, fog: 1.05 },
  // golden hour: sun lower (long shadows), amber light, warm sky fill
  dusk: { dir: [0.92, 0.13, -0.36], sunCol: 0xffc468, light: [1.0, 0.7, 0.4], sun: 2.7, hemiSky: 0xbebde9, hemiGround: 0x5a5250, horizon: 0xffaf7b, fog: 1.3 },
  night: { hemiGround: 0x232a36, fog: 1.2 },
};

export function buildAtmosphere(ctx, uTime) {
  const { scene, camera, render } = ctx;
  let mat0Night = 0;
  const q = ctx.quality;

  const todKey = ['dusk', 'night'].includes(ctx.settings?.timeOfDay) ? ctx.settings.timeOfDay : 'day';
  const P = MAP_ID === 'berlin' ? { ...TOD[todKey], ...CITY_TOD[todKey], ...(FEATURES.tod?.[todKey] || {}) } : { ...TOD[todKey], ...(FEATURES.tod?.[todKey] || {}) };   // FEATURES.tod: per-map sky / light overrides (Gebirge)
  if(MAP_ID==='jungle' && todKey==='day' && !FEATURES.tod?.day){
    Object.assign(P,{dir:[.8,.43,-.29],light:[1,.79,.51],sun:4.15,hemi:1.55,
      hemiSky:0xaad6f2,hemiGround:0x606644,horizon:0xffe6bc,zenith:0x337eb6,fog:.90});
  }
  const sunDir = new THREE.Vector3(...P.dir).normalize();
  const horizon = new THREE.Color(P.horizon);
  const zenith = new THREE.Color(P.zenith);
  const sunCol = new THREE.Color(P.sunCol);

  // far plane; FEATURES.lowFar = per-map cap on Niedrig (dense night map: fog hides the cut, tablet triangle budget)
  // FEATURES.farView (3-km maps, world/far-terrain.js): far plane and fog distance of the whole map instead of the quality's view distance
  const FV = FEATURES.farView, fogDist = FV ? FV.fogDist : q.viewDist;
  const viewFar = (s) => FV ? FV.far * s : Math.min((q.key === 'low' ? q.viewDist * 0.88 : q.viewDist) * s, q.key === 'low' && FEATURES.lowFar ? FEATURES.lowFar * s : Infinity);

  // --- fog / background
  const dens = 1.55 * P.fog / fogDist;
  scene.fog = new THREE.FogExp2(horizon.clone().multiplyScalar(0.98), dens);
  scene.background = horizon; // shared: weather changes the colour in place
  camera.far = viewFar(1);
  camera.updateProjectionMatrix();

  // --- lights
  render.sun.position.copy(sunDir).multiplyScalar(110);
  render.sun.color.setRGB(...P.light);
  render.sun.intensity = P.sun;
  render.hemi.color.set(P.hemiSky);
  render.hemi.groundColor.set(P.hemiGround);
  render.hemi.intensity = P.hemi;
  ctx.renderer.toneMappingExposure = P.exposure;
  if (MAP_ID === 'berlin' && q.key !== 'low') { ctx.renderer.toneMapping = THREE.AgXToneMapping; ctx.renderer.toneMappingExposure = P.exposure * 1.12; } // softer shoulder + less saturation for the grey city (low keeps ACES)
  render.grade = getGrade(MAP_ID, todKey, MAP_VARIANT); // high / ultra: applied inside OutputPass (postfx.js); medium: baked into the tone-mapping chunk; low: none
  if (q.lvl === 1 && !q.postfx) installChunkGrade(render.grade);
  if (q.lvl >= 1) installHeightFog(fogParams(MAP_VARIANT, MAP_ID), sunDir, new THREE.Color(P.sunCol), P.night);   // valley haze + sun glow in the fog (Mittel and up)
  if (!P.shadows && q.key !== 'high') render.sun.castShadow = false; // moonlight only casts shadows on high
  mat0Night = P.night;
  const texel = (render.shadowHalf * 2) / q.shadowMapSize;   // metres per shadow texel: finer maps need less bias (less peter-panning)
  render.sun.shadow.bias = -0.0008;
  render.sun.shadow.normalBias = Math.min(0.14, Math.max(0.07, texel * 3.8));
  if (q.ultra) render.sun.shadow.radius = 2.2;   // PCF blur radius (soft penumbra), Ultra only
  render.sunOffset = null; // let followShadow re-read the offset from the new sun position

  // --- sky dome
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sunDir }, uSunCol: { value: sunCol }, uHorizon: { value: horizon }, uZenith: { value: zenith }, uTime, uOver: { value: 0 }, uFlash: { value: 0 }, uNight: { value: 0 } },
    side: THREE.BackSide,
    defines: q.lvl >= 1 ? (q.ultra ? { SKY_RICH: '', SKY_ULTRA: '' } : { SKY_RICH: '' }) : {},   // Niedrig keeps the original sky shader
  });
  mat.uniforms.uNight.value = mat0Night;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), mat);
  sky.frustumCulled = false;
  sky.renderOrder = 10; // after opaque geometry: early-z removes hidden sky pixels
  sky.name = 'sky';
  scene.add(sky);

  const blobs = createBlobShadows(ctx); // contact shadows where there are no (or only far) sun shadows

  let baseDens = dens, viewScale = 1;
  const uwColor = new THREE.Color(0x14382e);
  let under = false;
  const hBase = horizon.clone(), zBase = zenith.clone();
  const hGrey = new THREE.Color(P.greyH), zGrey = new THREE.Color(P.greyZ);
  let breeze = 0;
  let SUN0 = P.sun, HEMI0 = P.hemi;
  const hemiSky0 = render.hemi.color.clone(), hemiSkyGrey = new THREE.Color(P.greySky);
  let over = 0, flash = 0;
  const fogFromSky = () => { scene.fog.color.copy(horizon).multiplyScalar(0.98); scene.fog.density = baseDens * (1 + 0.7 * over) * (1 + flash * 0.1); };
  /** Governor: shorten the view (camera far + denser fog so the cut-off is hidden). */
  function setViewScale(s) {
    viewScale = s;
    camera.far = viewFar(s);
    camera.updateProjectionMatrix();
    baseDens = dens / s;
    if (!under) fogFromSky();
  }
  /** over: 0 clear .. 1 overcast storm; flash: lightning 0..1. */
  function setWeather(o, f = 0) {
    over = o; flash = f;
    horizon.copy(hBase).lerp(hGrey, over * 0.8);
    zenith.copy(zBase).lerp(zGrey, over * 0.8);
    if (flash > 0) { horizon.r += flash * 0.35; horizon.g += flash * 0.38; horizon.b += flash * 0.42; zenith.r += flash * 0.3; zenith.g += flash * 0.33; zenith.b += flash * 0.4; }
    mat.uniforms.uOver.value = over; mat.uniforms.uFlash.value = flash;
    if (!under) fogFromSky();
    render.sun.intensity = SUN0 * (1 - 0.68 * over) + flash * 5;
    render.hemi.intensity = HEMI0 * (1 + 0.1 * over) + flash * 2.4;
    render.hemi.color.copy(hemiSky0).lerp(hemiSkyGrey, over);
  }

  // A ten-minute loop. Cache endpoints so render ticks allocate no colours.
  const cycle=ctx.settings.timeOfDay==='cycle';
  const presets=cycle?[P,...['dusk','night','dusk'].map(key=>({...TOD[key],...(MAP_ID==='berlin'?CITY_TOD[key]:{}),...FEATURES.tod?.[key]}))].map(p=>({
    ...p,dir:new THREE.Vector3(...p.dir).normalize(),light:new THREE.Color(...p.light),
    ...Object.fromEntries(['hemiSky','hemiGround','sunCol','horizon','zenith','greyH','greyZ','greySky'].map(k=>[k,new THREE.Color(p[k])]))
  })):[];
  let elapsed=0;
  function advance(dt){
    elapsed=(elapsed+dt)%600;
    const slot=Math.floor(elapsed/150),u=elapsed/150-slot,t=u*u*(3-2*u);
    const a=presets[slot],b=presets[(slot+1)%4];
    const blend=(v,key)=>v.copy(a[key]).lerp(b[key],t);
    const val=key=>a[key]+(b[key]-a[key])*t;
    blend(sunDir,'dir').normalize();blend(sunCol,'sunCol');blend(render.sun.color,'light');
    if(!render.sunOffset)render.sunOffset=new THREE.Vector3();
    render.sunOffset.copy(sunDir).multiplyScalar(110);
    render.sun.position.copy(render.sun.target.position).add(render.sunOffset);
    blend(hBase,'horizon');blend(zBase,'zenith');blend(hemiSky0,'hemiSky');blend(render.hemi.groundColor,'hemiGround');
    blend(hGrey,'greyH');blend(zGrey,'greyZ');blend(hemiSkyGrey,'greySky');
    mat.uniforms.uNight.value=ctx.nightMix=val('night');
    ctx.renderer.toneMappingExposure=val('exposure')*(MAP_ID==='berlin'&&q.key!=='low'?1.12:1);
    SUN0=val('sun');HEMI0=val('hemi');
    baseDens=1.55*val('fog')/(fogDist*viewScale);
    setWeather(over,flash);
  }
  return {
    sunDir, horizon, zenith, sky, setWeather, setViewScale, blobs,
    tod: todKey, bright: P.bright, sunTint: new THREE.Color(P.sunCol), night: P.night,
    update(dt) {
      if(cycle)advance(dt);
      if(!under&&(MAP_ID.startsWith('kiefernbruch')||MAP_ID==='eisenwald')){
        const wave=.5+.5*Math.sin((ctx.time||0)*.048+camera.position.x*.021+camera.position.z*.017);
        scene.fog.density=baseDens*(1+.7*over)*(1+flash*.1)*(1+wave*wave*(.17+.28*over)+.13*Math.max(0,1-Math.abs(camera.position.y-2)/6)*(.5+.5*wave));
      }
      // Slow cloud cover, independent of geometry count. Preserve existing lightning.
      if (!P.night && q.lvl >= 1) {
        breeze += dt;
        const shade = (0.5 + 0.3*Math.sin(breeze*.21) + 0.2*Math.sin(breeze*.49))*(1-over);
        render.sun.intensity = SUN0 * (1 - 0.68*over) * (1 - 0.14*shade) + flash*5;
        render.hemi.intensity = HEMI0 * (1 + 0.1*over + 0.06*shade) + flash*2.4;
      }
      sky.position.copy(camera.position);
      blobs?.update(dt);
      const cp = camera.position;
      const nowUnder = cp.y < MAP.waterLevel - 0.04 && riverDist(cp.x, cp.z) < RIVER.halfWidth + RIVER.bankWidth;
      if (nowUnder !== under) {
        under = nowUnder;
        if (under) { scene.fog.color.copy(uwColor); scene.fog.density = 0.16; scene.background = uwColor; }
        else { fogFromSky(); scene.background = horizon; }
      }
    },
  };
}
