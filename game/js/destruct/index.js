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
import { createDebris } from './debris.js';
import { createCore } from './core.js';
import { buildCrate, buildCrateStack, buildBarrel } from './b-small.js';
import { buildWall, buildFence } from './b-wall.js';
import { buildHut } from './b-hut.js';
import { buildTree } from './b-tree.js';
import { buildTower } from './b-tower.js';

export function createDestruct(ctx) {
  const m = createMaterials(ctx);
  const pools = {
    wood: new Pool('wood', G.unitBox(), m.wood, 220),
    crate: new Pool('crate', G.unitBox(), m.crate, 20),
    stone: new Pool('stone', G.unitBox(), m.stone, 200),
    sandbag: new Pool('sandbag', G.sandbagGeometry(), m.sandbag, 80),
    thatch: new Pool('thatch', G.unitBox(), m.thatch, 80),
    bamboo: new Pool('bamboo', G.unitCylinder(8), m.bamboo, 80),
    barrel: new Pool('barrel', G.barrelGeometry(), m.barrel, 20),
    trunk: new Pool('trunk', G.unitTrunk(), m.trunk, 20),
    foliage: new Pool('foliage', G.palmCrown(5), m.foliage, 10),
  };
  const fx = createFx(ctx);
  const debris = createDebris(ctx, pools);
  const S = createCore(ctx, pools, fx, debris);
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
            default: console.warn('[destruct] unknown prop type', p.type);
          }
        } catch (e) { console.error('[destruct] failed to build', p.type, e); }
      });
      for (const k in pools) pools[k].finalize(ctx.scene);
    },
    /** A bullet/melee hit a collider. Returns true if it was a destructible. */
    damage(collider, amount, point, dir, attacker) { return S.damage(collider, amount, point, dir, attacker); },
    /** Explosion damage to structures (falls off with distance). */
    explode(position, radius, damage, attacker) { S.explode(position, radius, damage, attacker); },
    update(dt) { S.update(dt); },
    /** 'wood' | 'stone' | 'sandbag' | 'metal' | 'bamboo' | 'thatch' | 'leaf' | null */
    materialOf(collider) { return collider?.data?.material || null; },
    get debrisCount() { return debris.count; },
    _core: S,
  };
}
