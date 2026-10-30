// Destructible environment for Jungle Strike. All props are built from instanced "parts" in a few
// shared pools (low draw-call count); parts break into debris, walls/huts/towers collapse
// progressively, trees fall, barrels explode.
//   build(props) | damage(collider, amount, point, dir, attacker) | explode(pos, radius, damage, attacker)
//   update(dt)   | materialOf(collider)
import { mulberry32 } from '../core/noise.js';
import { createMaterials } from './materials.js';
import { Pool } from './pool.js';
import * as G from './geoms.js';
import { createFx } from './fx.js';
import { createRigid } from './rigid.js';
import { createCore } from './core.js';
import { createBreakables } from './breakables.js';
import { createFire } from './fire.js';
import { buildCrate, buildCrateStack, buildBarrel } from './b-small.js';
import { buildWall, buildFence } from './b-wall.js';
import { buildHut } from './b-hut.js';
import { buildHouse2 } from './b-house2.js';
import { buildBunker } from './b-bunker.js';
import { buildGasTank } from './b-gas.js';
import { buildWaterTower } from './b-wtower.js';
import { buildTree } from './b-tree.js';
import { buildTower } from './b-tower.js';

export function createDestruct(ctx) {
  const m = createMaterials(ctx);
  const low = ctx.quality?.key === 'low';
  const pools = {
    crate: new Pool('crate', G.unitBox(), m.crate, 20),
    thatch: new Pool('thatch', G.unitBox(), m.thatch, 80),
    tank: new Pool('tank', G.tankGeometry(low ? 10 : 14), m.tank, 48),
    barrel: new Pool('barrel', G.barrelGeometry(low ? 8 : 14), m.barrel, 20),
    trunk: new Pool('trunk', G.unitTrunk(low ? 8 : 12), m.trunk, 20),
    foliage: new Pool('foliage', G.palmCrown(5), m.foliage, 10),
    concrete: new Pool('concrete', G.unitBox(), m.concrete, 120),
    drum: new Pool('drum', G.unitCylinder(low ? 8 : 12), m.drum, 60),
  };
  for (let r = 0; r < 4; r++) {
    pools[`wood@${r}`] = new Pool(`wood@${r}`, G.unitBox(), m.wood, 90);
    pools[`stone@${r}`] = new Pool(`stone@${r}`, G.unitBox(), m.stone, 90);
    pools[`sandbag@${r}`] = new Pool(`sandbag@${r}`, G.sandbagGeometry(low), m.sandbag, 40);
    pools[`bamboo@${r}`] = new Pool(`bamboo@${r}`, G.unitCylinder(low ? 6 : 8, low), m.bamboo, 40);
  }
  const fx = createFx(ctx);
  const debris = createRigid(ctx, pools);
  const S = createCore(ctx, pools, fx, debris);
  S.breakables = createBreakables(S);
  S.fire = createFire(S);
  let built = false;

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
            case 'gastank': buildGasTank(S, p, rnd); break;
            case 'watertower': buildWaterTower(S, p, rnd); break;
            default: console.warn('[destruct] unknown prop type', p.type);
          }
        } catch (e) { console.error('[destruct] failed to build', p.type, e); }
      });
      for (const k in pools) pools[k].finalize(ctx.scene);
      S.breakables.init();
    },
    /** A bullet/melee hit a collider. Returns true if it was a destructible. */
    damage(collider, amount, point, dir, attacker) { return S.damage(collider, amount, point, dir, attacker); },
    /** Explosion damage to structures (falls off with distance). */
    explode(position, radius, damage, attacker) { S.explode(position, radius, damage, attacker); },
    update(dt) { m.uTime.value += dt; S.update(dt); },
    /** 'wood' | 'stone' | 'sandbag' | 'metal' | 'bamboo' | 'thatch' | 'leaf' | null */
    materialOf(collider) { return collider?.data?.material || null; },
    get debrisCount() { return debris.count; },
    _core: S,
  };
}
