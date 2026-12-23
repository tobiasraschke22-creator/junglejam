import { TEST as visualTest } from '../settings.js';
// World builder: sky/atmosphere, terrain, river, temple + ruins, vegetation, grass, post-processing.
// Returns { update(dt), foliage, foliageBetween(a, b) } (see ARCHITECTURE.md).
import * as THREE from 'three';
import { buildAtmosphere } from '../render/atmosphere.js';
import { createPostFx } from '../render/postfx.js';
import { createLightFx } from '../render/lightfx.js';
import { createGovernor, initFillRate } from '../render/quality.js';
import { createDustFx } from '../render/dustfx.js';
import { buildTerrain } from './terrain.js';
import { buildWater } from './water.js';
import { buildLeafAtlas, buildBarkTexture } from './leafatlas.js';
import { makeVegMaterial, makeGrass, setVegSun } from './vegmat.js';
import { isHigh } from './qtier.js';
import { buildTemple, makeStoneMaterial } from './temple.js';
import { buildBoardwalks, makeWoodMaterial } from './boardwalks.js';
import { buildVegetation } from './vegetation.js';
import { createFoliageQuery } from './foliage.js';
import { createTerrainFx } from './terrainfx.js';
import { createLeafParticles, createPlantFx } from './plantfx.js';
import { createTreeFx } from './treefx.js';
import { createWaterFx } from './waterfx.js';
import { createTileCuller } from './cull.js';
import { buildFlags } from './flags.js';
import { createSnow } from './city-snow.js';
import { createWeather } from './weather.js';
import { MAP_ID, FEATURES } from './layout.js';
import { buildCityWorld } from './city-world.js';
import { createAmbientFx } from './ambient-fx.js';
import { createDustVeil } from '../render/dustveil.js';
import { updateWalkers, updateWind } from '../render/fxuniforms.js';
import { damConfig } from '../levolution/dam/config.js';
import { createVehicleLod } from '../vehicles/lod.js';

export async function buildWorld(ctx) {
  if (MAP_ID === 'berlin') return buildCityWorld(ctx);
  const t0 = performance.now();
  const q = ctx.quality;
  const uTime = { value: 0 };
  const aniso = Math.min(ctx.renderer.capabilities.getMaxAnisotropy(), isHigh(q) ? 8 : 4);

  const atmo = buildAtmosphere(ctx, uTime);
  const terrain = buildTerrain(ctx);
  terrain.uniforms.uSurfaceClock=uTime;
  terrain.uniforms.uRainRate={value:0};
  terrain.uniforms.uSkySheen={value:atmo.horizon};
  ctx.canopyClock=uTime;
  const water = FEATURES.water === false && !damConfig() ? null : buildWater(ctx, atmo, uTime);   // the dam flood shares the river material
  const atlas = buildLeafAtlas(q.key === 'low' ? 512 : isHigh(q) ? 2048 : 1024, aniso);
  setVegSun(atmo.sunDir);
  const vegMat = makeVegMaterial(atlas, q, uTime);
  const barkTex = buildBarkTexture(q.key === 'low' ? 256 : 512, aniso);
  const barkMat = new THREE.MeshLambertMaterial({ map: barkTex, vertexColors: true, emissive: 0x2a2118, ...(q.key !== 'low' ? { bumpMap: barkTex, bumpScale: 1.4 } : {}) });
  const stoneMat = makeStoneMaterial(ctx);
  const temple = FEATURES.temple === false ? { keepOut: [], breakables: [], hideGroup: () => null } : buildTemple(ctx, stoneMat, vegMat);
  const woodMat = makeWoodMaterial(ctx);
  const walks = buildBoardwalks(ctx, woodMat);
  const flagFx = buildFlags(ctx); // Conquest only (null otherwise)
  const extras = FEATURES.extras ? await (await FEATURES.extras()).buildExtras(ctx, { stoneMat, woodMat, vegMat, uTime }) : null; // map-specific structures (maps/<id>/extras.js)
  const flagKeep = (flagFx?.spots || []).map((s) => ({ x: s.x, z: s.z, r: 2.5 }));
  const keep = [...temple.keepOut, ...walks.keepOut, ...flagKeep, ...(extras?.keepOut || [])];
  const detailFn = FEATURES.detail && !/[?&]detail=0\b/.test(location.search) ? (await FEATURES.detail()).default : null;   // map hook: extra decoration (maps/<id>/detail.js), ?detail=0 switches it off (A/B test)
  const veg = FEATURES.vegetation ? (await FEATURES.vegetation()).buildVegetation(ctx, terrain, vegMat, barkMat, keep) : buildVegetation(ctx, terrain, vegMat, barkMat, keep, detailFn);   // map hook: own vegetation (Gebirge)

  if(extras?.landmarks&&veg.stands){
    const {bakeLandscape}=await import('../maps/kiefernbruch/imprint.js');
    bakeLandscape(ctx,terrain,water,extras,veg);
  }
  let grass = null;
  if (q.grassBlades > 0) {
    grass = makeGrass(q.grassBlades, q, terrain, uTime);
    ctx.scene.add(grass.mesh);
  }
  const lightfx = q.key !== 'low' ? createLightFx(ctx, atmo.sunDir, uTime) : null;
  initFillRate(ctx);
  if (q.postfx) ctx.render.composer = createPostFx(ctx);

  const terrainFx = createTerrainFx(ctx, terrain);
  const particles = createLeafParticles(ctx);
  const plantFx = createPlantFx(ctx, veg, particles);
  const treeFx = createTreeFx(ctx, veg, null, particles);
  const waterFx = createWaterFx(ctx, uTime);
  if(ctx.structures){
    ctx.forestGround=terrain.dataTex;
    ctx.forestFall=(tree,from)=>treeFx.hit(tree,tree.hp,from);
  }
  const snowFx = FEATURES.snow ? createSnow(ctx) : null;                 // Winterkarten: Schneefall statt Regen
  const weather = createWeather(ctx, { atmo, terrain, waterFx, treeFx, materials: [vegMat, barkMat, stoneMat, woodMat], lightfxGroup: ctx.scene.getObjectByName('lightfx') });
  const dustFx = createDustFx(ctx, ctx.render.sun.color);
  const veil = createDustVeil(ctx, { color: [150, 128, 100], bright: atmo.bright });   // dust after close blasts (medium / high)
  const ambient = createAmbientFx(ctx, atmo, FEATURES.snow ? 'rain' : weather.kind);
  const culler = createTileCuller(ctx, veg.group);
  const governor = createGovernor(ctx, { atmo, grass, vegGroup: veg.group, weather, dust: dustFx });
  const foliageBetween = createFoliageQuery(veg.blobs, (x, z) => ctx.physics.heightAt(x, z));
  const waterLod = water?.userData?.lod || null;   // 3-km maps (FEATURES.farView): chunked water + streamed forest + vehicle silhouettes, see ARCHITECTURE.md "Fernsicht"
  let vehLod = null;
  const ms = Math.round(performance.now() - t0);
  console.log(`[world] built in ${ms} ms | trees ${veg.stats.trees} palms ${veg.stats.palms} banana ${veg.stats.banana} ferns ${veg.stats.fern} bushes ${veg.stats.bush} tufts ${veg.stats.tuft} rocks ${veg.stats.rock} logs ${veg.stats.log} | veg tris ${veg.tris} | foliage ${veg.blobs.length} | walks ${JSON.stringify(walks.info)}`);

  return {
    foliage: veg.blobs,
    foliageBetween,
    /** Breakable stone pieces (temple columns, ruin arches/walls): [{id,type,x,z,shapes}] */
    breakables: [...temple.breakables, ...walks.breakables],
    /** Hide a breakable's mesh + remove its colliders; returns its description or null. */
    hideGroup: (id) => temple.hideGroup(id) ?? walks.hideGroup(id),
    stats: veg.stats,
    /** Test hook of the far view (null on normal maps): re-evaluates terrain chunks, forest and water for the current camera position now. */
    farView: FEATURES.farView ? {
      terrain: terrain.lod, forest: veg.stream || null, water: waterLod, get vehicles() { return vehLod; },
      refresh() { terrain.lod.refresh(); veg.stream?.refresh(); waterLod?.update(1); vehLod?.update(); },
    } : null,
    cullStats: culler.stats, culler,
    /** 'clear' | 'rain' (random per match unless ctx.settings.weather forces it) */
    weather: weather.kind,
    waterFx,
    ...(visualTest?{advanceSky:dt=>atmo.update(dt)}:{}),
    get daylight(){return 1-atmo.sky.material.uniforms.uNight.value},
    update(dt) {
      uTime.value += dt;
      updateWind(dt);
      if (q.key !== 'low') updateWalkers(ctx);
      atmo.update(dt);
      veil.update(dt);
      if (grass) grass.uniforms.uCam.value.copy(ctx.camera.position);
      lightfx?.update();
      terrainFx.update(dt);
      terrain.lod?.update(dt);
      plantFx.update(dt);
      veg.update?.(dt);
      waterLod?.update(dt);
      if (FEATURES.farView && ctx.vehicles) (vehLod ||= createVehicleLod(ctx)).update();
      treeFx.update(dt);
      waterFx.update(dt);
      dustFx.update(dt);
      weather.update(dt);
      snowFx?.update(dt);
      terrain.uniforms.uRainRate.value=weather.intensity||0;
      governor.update(dt);
      culler.update(dt);
      flagFx?.update(dt);
      ambient?.update(dt);
      extras?.update?.(dt);
    },
  };
}
