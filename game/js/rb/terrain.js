// Terrain for the rigid-body world: the height grid split into 40 m Heightfield tiles, built lazily
// near dynamic bodies and rebuilt when craters change the terrain.
import * as CANNON from 'cannon-es';
import { GROUP } from './groups.js';

const TILE = 40;

export function createTerrain(ctx, world, groundMat) {
  const half = ctx.grid.half;
  const nT = Math.ceil((half * 2) / TILE);
  const tiles = new Map();

  function build(ti, tj) {
    const X0 = -half + ti * TILE, Z0 = -half + tj * TILE;
    const data = [];
    for (let i = 0; i <= TILE; i++) {
      const row = new Array(TILE + 1);
      for (let j = 0; j <= TILE; j++) row[j] = ctx.physics.heightAt(X0 + i, Z0 + TILE - j);
      data.push(row);
    }
    const body = new CANNON.Body({ mass: 0, material: groundMat });
    body.addShape(new CANNON.Heightfield(data, { elementSize: 1 }));
    body.position.set(X0, 0, Z0 + TILE);
    body.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    body.collisionFilterGroup = GROUP.TERRAIN;
    body.collisionFilterMask = GROUP.BIG | GROUP.SMALL;
    world.addBody(body);
    return { body, ti, tj, used: 0 };
  }

  const idx = (v) => Math.max(0, Math.min(nT - 1, Math.floor((v + half) / TILE)));
  const key = (ti, tj) => ti * 64 + tj;

  return {
    get count() { return tiles.size; },
    /** Make sure the tile under (x,z) and its neighbours near tile edges exist. */
    ensure(x, z, now) {
      const ti = idx(x), tj = idx(z);
      const xs = [ti], zs = [tj];
      const fx = (x + half) - ti * TILE, fz = (z + half) - tj * TILE;
      if (fx < 2 && ti > 0) xs.push(ti - 1);
      if (fx > TILE - 2 && ti < nT - 1) xs.push(ti + 1);
      if (fz < 2 && tj > 0) zs.push(tj - 1);
      if (fz > TILE - 2 && tj < nT - 1) zs.push(tj + 1);
      for (const a of xs) for (const b of zs) {
        const k = key(a, b);
        let t = tiles.get(k);
        if (!t) { t = build(a, b); tiles.set(k, t); }
        t.used = now;
      }
    },
    /** Rebuild tiles touched by a crater. Returns true if anything was rebuilt. */
    changed(b) {
      let any = false;
      for (const [k, t] of tiles) {
        const X0 = -half + t.ti * TILE, Z0 = -half + t.tj * TILE;
        if (b.maxX < X0 - 1 || b.minX > X0 + TILE + 1 || b.maxZ < Z0 - 1 || b.minZ > Z0 + TILE + 1) continue;
        world.removeBody(t.body);
        const nt = build(t.ti, t.tj);
        nt.used = t.used;
        tiles.set(k, nt);
        any = true;
      }
      return any;
    },
    /** Drop tiles that have not been needed for a while. */
    prune(now) {
      for (const [k, t] of tiles) if (now - t.used > 8) { world.removeBody(t.body); tiles.delete(k); }
    },
  };
}
