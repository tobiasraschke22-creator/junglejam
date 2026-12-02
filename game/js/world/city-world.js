// World builder for the Berlin map (same returned API as the jungle buildWorld in index.js): sky/atmosphere with city haze,
// painted city ground, skyline backdrop, post-fx, weather (rain works, no trees to strike), dust, quality governor,
// conquest flags. No vegetation, water or temple.
import * as THREE from 'three';
import { buildAtmosphere } from '../render/atmosphere.js';
import { createPostFx } from '../render/postfx.js';
import { createLightFx } from '../render/lightfx.js';
import { createGovernor, initFillRate } from '../render/quality.js';
import { createDustFx } from '../render/dustfx.js';
import { buildCityTerrain } from './city-terrain.js';
import { buildBackdrop } from './city-backdrop.js';
import { createTerrainFx } from './terrainfx.js';
import { createWeather } from './weather.js';
import { buildFlags } from './flags.js';
import { createPigeons } from './city-pigeons.js';
import { createCityLife } from './city-life.js';
import { createLightCones } from './city-lightcones.js';
import { createDustVeil } from '../render/dustveil.js';
import { FX, updateWalkers, updateWind } from '../render/fxuniforms.js';
import { PROPS, CITY, RIVER } from './layout.js';
import { buildWater } from './water.js';
import { createWaterFx } from './waterfx.js';
import { createSnow } from './city-snow.js';
import { createCanalLadders } from './city-canal.js';

export async function buildCityWorld(ctx) {
  const t0 = performance.now();
  const q = ctx.quality;
  const uTime = { value: 0 };
  const atmo = buildAtmosphere(ctx, uTime);
  const terrain = buildCityTerrain(ctx);
  const backdrop = CITY.skyline === false ? { update() {} } : buildBackdrop(ctx, atmo);
  const canal = RIVER.halfWidth > 0;                  // Spree map: the jungle water system (strip mesh + ripples) along RIVER
  if (canal) buildWater(ctx, atmo, uTime);
  const snow = CITY.snow > 0;                         // winter map: overcast sky + snowfall instead of rain
  const flagFx = buildFlags(ctx);
  const lightfx = q.key !== 'low' ? createLightFx(ctx, atmo.sunDir, uTime) : null;
  initFillRate(ctx);
  if (q.postfx) ctx.render.composer = createPostFx(ctx);
  const terrainFx = createTerrainFx(ctx, terrain);
  // no trees / river in the city: the weather module gets inert stand-ins
  const waterFx = canal ? createWaterFx(ctx, uTime) : { drop() {}, update() {} };
  const weather = snow ? { kind: 'clear', update() {} } : createWeather(ctx, {
    atmo, terrain, waterFx, treeFx: { trees: [], hit() {} }, materials: [terrain.material],
    lightfxGroup: ctx.scene.getObjectByName('lightfx'),
  });
  if (snow) atmo.setWeather(0.5);
  const snowFx = snow ? createSnow(ctx) : null;
  const ladders = canal ? createCanalLadders(ctx) : null;
  const dustFx = createDustFx(ctx, ctx.render.sun.color);
  const pigeons = createPigeons(ctx);
  const life = createCityLife(ctx, atmo);
  const cones = createLightCones(ctx, atmo);          // dusk / night only: street-lamp cones + pavement pools (1 draw call)
  const extras = CITY.extras ? (await CITY.extras()).default(ctx, atmo) : null;   // map-specific world effects (CITY.extras: Neonviertel = neon glow, steam, coloured lights)
  // soft contact shadows under parked cars and benches (low / medium: same single instanced draw call as the actors' blobs)
  atmo.blobs?.setStatic(PROPS.filter((p) => p.type === 'car' || p.type === 'bench').map((p) => (p.type === 'car'
    ? { x: p.x, z: p.z, sx: 6.0, sz: 3.1, yaw: p.rot } : { x: p.x, z: p.z, sx: 2.8, sz: 1.5, yaw: p.rot })));
  const veil = createDustVeil(ctx, { color: [165, 160, 150], bright: atmo.bright });   // dust after close blasts (medium / high)
  const governor = createGovernor(ctx, { atmo, grass: null, vegGroup: null, weather: snowFx ? { ...weather, setDensity: (f) => snowFx.setDensity(f) } : weather, dust: dustFx });
  console.log(`[world] Berlin built in ${Math.round(performance.now() - t0)} ms`);

  return {
    foliage: [],
    cones,
    foliageBetween: () => 0,
    breakables: [],
    hideGroup: () => null,
    stats: {},
    cullStats: { tiles: 0, hidden: 0, occluded: 0, far: 0 },
    weather: snow ? 'snow' : weather.kind,
    update(dt) {
      uTime.value += dt;
      updateWind(dt);
      if (q.key !== 'low') updateWalkers(ctx);
      terrain.setWetEnv(FX.uWet.value);
      atmo.update(dt);
      veil.update(dt);
      backdrop.update();
      lightfx?.update();
      terrainFx.update(dt);
      dustFx.update(dt);
      weather.update(dt);
      snowFx?.update(dt);
      waterFx.update(dt);
      ladders?.update(dt);
      governor.update(dt);
      flagFx?.update(dt);
      pigeons?.update(dt);
      life.update(dt);
      cones?.update(dt);
      extras?.update(dt);
    },
  };
}
