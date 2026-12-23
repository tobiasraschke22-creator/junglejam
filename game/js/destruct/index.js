// Destructible environment for Jungle Strike. All props are built from instanced "parts" in a few
// shared pools (low draw-call count); parts break into debris, walls/huts/towers collapse
// progressively, trees fall, barrels explode.
//   build(props) | damage(collider, amount, point, dir, attacker) | explode(pos, radius, damage, attacker)
//   update(dt)   | materialOf(collider)
import { buildLandscape } from './landscape.js';
import { buildPanels } from './panels.js';
import { mulberry32 } from '../core/noise.js';
import { createMaterials } from './materials.js';
import { Pool } from './pool.js';
import * as G from './geoms.js';
import { createFx } from './fx.js';
import { createRigid } from './rigid.js';
import { createCore, REGION_N } from './core.js';
import { createBreakables } from './breakables.js';
import { createFire } from './fire.js';
import { buildCrate, buildCrateStack, buildBarrel } from './b-small.js';
import { buildWall, buildFence } from './b-wall.js';
import { buildHut } from './b-hut.js';
import { buildHouse2 } from './b-house2.js';
import { buildBunker } from './b-bunker.js';
import { buildAdobe } from './b-adobe.js';
import { buildOutpost } from './b-outpost.js';
import { buildTownhouse } from './b-town.js';
import { buildBarn } from './b-barn.js';
import { buildGasTank } from './b-gas.js';
import { buildWaterTower } from './b-wtower.js';
import { buildSilo } from './b-silo.js';
import { buildTree } from './b-tree.js';
import { buildTower } from './b-tower.js';
import { MAP_ID, FEATURES } from '../world/layout.js';
import { addSteel } from './steel.js';
import { buildFreighter } from './b-freighter.js';
import { buildCargo, buildCoastGun } from './b-coast.js';
import { buildDam } from './b-dam.js';
import { damConfig } from '../levolution/dam/config.js';
import { createCity } from './city-mat.js';
import { chamferBox } from './mat-bevel.js';
import { buildApartment } from './b-city-building.js';
import { buildCityProp } from './b-city-street.js';
import { buildOriental } from './b-or-index.js';
import { addCityClutter } from './b-city-clutter.js';
import { addCityDetail } from './b-city-detail.js';

export function createDestruct(ctx) {
  const VIS_DIST = Math.min(ctx.quality?.viewDist || 160, 165);
  const m = createMaterials(ctx);
  const low = ctx.quality?.key === 'low';
  const pools = {
    concrete: new Pool('concrete', G.unitBox(), m.concrete, 120),
    drum: new Pool('drum', G.unitCylinder(low ? 8 : 12), m.drum, 60),
  };
  // heavy / numerous types are split into 3 x 3 map regions: real frustum culling + near-only shadows
  for (let r = 0; r < REGION_N * REGION_N; r++) {
    pools[`wood@${r}`] = new Pool(`wood@${r}`, G.unitBox(), m.wood, 70);
    pools[`stone@${r}`] = new Pool(`stone@${r}`, G.unitBox(), m.stone, 60);
    pools[`adobe@${r}`] = new Pool(`adobe@${r}`, G.unitBox(), m.adobe, 60);
    pools[`sandbag@${r}`] = new Pool(`sandbag@${r}`, G.sandbagGeometry(low), m.sandbag, 30);
    pools[`bamboo@${r}`] = new Pool(`bamboo@${r}`, G.unitCylinder(low ? 6 : 8, low), m.bamboo, 30);
    pools[`crate@${r}`] = new Pool(`crate@${r}`, low ? G.unitBox() : chamferBox(), m.crate, 12);
    pools[`thatch@${r}`] = new Pool(`thatch@${r}`, G.unitBox(), m.thatch, 24);
    pools[`barrel@${r}`] = new Pool(`barrel@${r}`, G.barrelGeometry(low ? 8 : 14), m.barrel, 6);
    pools[`trunk@${r}`] = new Pool(`trunk@${r}`, G.unitTrunk(low ? 8 : 12), m.trunk, 8);
    pools[`foliage@${r}`] = new Pool(`foliage@${r}`, G.palmCrown(5), m.foliage, 4);
    pools[`tank@${r}`] = new Pool(`tank@${r}`, G.tankGeometry(low ? 10 : 14), m.tank, 14);
  }
  if (MAP_ID === 'berlin') Object.assign(pools, createCity(ctx, m).pools);   // city pools (Berlin map only)
  if (FEATURES.steel) addSteel(ctx, m, pools);   // Frachter, Container, Küstengeschütz (Koralleninsel)
  const fx = createFx(ctx);
  const debris = createRigid(ctx, pools, fx);
  const S = createCore(ctx, pools, fx, debris);
  S.breakables = createBreakables(S);
  S.fire = createFire(S);
  let built = false, shT = 0;

  return {
    pools,
    /** Build all props from world/layout.js PROPS. */
    build(props) {
      if (built) return;
      built = true;
      props.forEach((p, i) => {
        const rnd = mulberry32(i * 7919 + 13);
        try {
          switch (p.type) {
            case 'crate': buildCrate(S, p, rnd); break;
            case 'crateStack': buildCrateStack(S, p, rnd, i); break;
            case 'barrel': buildBarrel(S, p, rnd); break;
            case 'wall': buildWall(S, p, rnd); break;
            case 'fence': buildFence(S, p, rnd); break;
            case 'hut': buildHut(S, p, rnd); break;
            case 'tree': buildTree(S, p, rnd); break;
            case 'tower': buildTower(S, p, rnd); break;
            case 'house2': buildHouse2(S, p, rnd); break;
            case 'bunker': buildBunker(S, p, rnd); break;
            case 'adobe': buildAdobe(S, p, rnd); break;
            case 'outpost': buildOutpost(S, p, rnd); break;
            case 'townhouse': buildTownhouse(S, p, rnd); break;
            case 'barn': buildBarn(S, p, rnd); break;
            case 'gastank': buildGasTank(S, p, rnd); break;
            case 'watertower': buildWaterTower(S, p, rnd); break;
            case 'silo': buildSilo(S, p, rnd); break;
            case 'frachter': buildFreighter(S, p, rnd); break;
            case 'cargo': buildCargo(S, p, rnd); break;
            case 'coastgun': buildCoastGun(S, p, rnd); break;
            case 'apt': buildApartment(S, p, rnd); break;
            default: if (!buildOriental(S, p, rnd) && !buildCityProp(S, p, rnd)) console.warn('[destruct] unknown prop type', p.type);
          }
        } catch (e) { console.error('[destruct] failed to build', p.type, e); }
      });
      if (damConfig()) { try { buildDam(S, damConfig(), mulberry32(4711)); } catch (e) { console.error('[destruct] dam failed', e); } }   // Staudamm (levolution/dam/)
      if (MAP_ID === 'berlin') { try { addCityDetail(S, addCityClutter(S)); } catch (e) { console.error('[destruct] city clutter failed', e); } }   // bins, bikes, litter, cables, grass + per-map detail (CITY.detail)
      if (ctx.structures) this.landscape=S.landscape=buildLandscape(S);
      if (ctx.wallPanels?.length) this.panels = buildPanels(S);
      for (const k in pools) pools[k].finalize(ctx.scene);
      S.breakables.init();
    },
    /** A bullet/melee hit a collider. Returns true if it was a destructible. */
    damage(collider, amount, point, dir, attacker) { return S.damage(collider, amount, point, dir, attacker); },
    /** Explosion damage to structures (falls off with distance). */
    explode(position, radius, damage, attacker) { S.explode(position, radius, damage, attacker); },
    /** Sichtbarkeit und Schatten sofort an die Kamera anpassen (Fotomodus: die Zeit steht). */
    refresh() { shT = 0; this.update(0); },
    update(dt) {
      m.uTime.value += dt;
      shT -= dt;
      if (shT <= 0) {            // only props near the camera cast shadows (the shadow map only covers ~45 m anyway)
        shT = 0.5;
        const cam = ctx.camera.position;
        for (const k in pools) {
          const P = pools[k];
          if (!P.mesh) continue;
          const s = P.sphere;
          const d = cam.distanceTo(s.center) - s.radius;
          P.mesh.castShadow = !P.noShadow && s.radius > 0 && d < 55;
          P.mesh.visible = d < VIS_DIST;                    // beyond the fog nobody sees props
        }
      }
      S.update(dt);
    },
    /** 'wood' | 'stone' | 'sandbag' | 'metal' | 'bamboo' | 'thatch' | 'leaf' | null */
    materialOf(collider) { return collider?.data?.material || null; },
    get debrisCount() { return debris.count; },
    _core: S,
  };
}
