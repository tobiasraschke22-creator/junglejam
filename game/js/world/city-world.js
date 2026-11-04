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

export async function buildCityWorld(ctx) {
  const t0 = performance.now();
  const q = ctx.quality;
  const uTime = { value: 0 };
  const atmo = buildAtmosphere(ctx, uTime);
  const terrain = buildCityTerrain(ctx);
  const backdrop = buildBackdrop(ctx, atmo);
  const flagFx = buildFlags(ctx);
  const lightfx = q.key !== 'low' ? createLightFx(ctx, atmo.sunDir, uTime) : null;
  initFillRate(ctx);
  if (q.postfx) ctx.render.composer = createPostFx(ctx);
  const terrainFx = createTerrainFx(ctx, terrain);
  // no trees / river in the city: the weather module gets inert stand-ins
  const weather = createWeather(ctx, {
    atmo, terrain, waterFx: { drop() {} }, treeFx: { trees: [], hit() {} }, materials: [terrain.material],
    lightfxGroup: ctx.scene.getObjectByName('lightfx'),
  });
  const dustFx = createDustFx(ctx, ctx.render.sun.color);
  const pigeons = createPigeons(ctx);
  const life = createCityLife(ctx, atmo);
  const cones = createLightCones(ctx, atmo);          // dusk / night only: street-lamp cones + pavement pools (1 draw call)
  const governor = createGovernor(ctx, { atmo, grass: null, vegGroup: null, weather, dust: dustFx });
  console.log(`[world] Berlin built in ${Math.round(performance.now() - t0)} ms`);

  return {
    foliage: [],
    cones,
    foliageBetween: () => 0,
    breakables: [],
    hideGroup: () => null,
    stats: {},
    cullStats: { tiles: 0, hidden: 0, occluded: 0, far: 0 },
    weather: weather.kind,
    update(dt) {
      uTime.value += dt;
      atmo.update(dt);
      backdrop.update();
      lightfx?.update();
      terrainFx.update(dt);
      dustFx.update(dt);
      weather.update(dt);
      governor.update(dt);
      flagFx?.update(dt);
      pigeons?.update(dt);
      life.update(dt);
      cones?.update(dt);
    },
  };
}
