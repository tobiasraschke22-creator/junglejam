// Coarse CPU visibility for baked vegetation tiles (every ~0.2 s, round-robin):
//  * distance tier: undergrowth tiles are dropped beyond ~100 m, everything beyond the (governed) view distance
//  * terrain occlusion: a tile whose bounding-box top points all lie behind the terrain horizon is hidden
// Frustum culling itself is done by three.js (every tile mesh has a bounding sphere).
import * as THREE from 'three';

const UNDER_DIST = 100;
const _p = new THREE.Vector3();

export function createTileCuller(ctx, vegGroup) {
  const phys = ctx.physics;
  // Instanced forests (e.g. Kiefernbruch) manage their own visibility (maps/*/visibility.js): their geometry
  // bounding box is one local tree at the origin, not a world tile, so they must not be culled here.
  const tiles = vegGroup.children.filter((m) => m.geometry?.boundingBox && !m.isInstancedMesh);
  const state = tiles.map(() => ({ occ: false, far: false }));
  let t = 0, cursor = 0;
  const stats = { tiles: tiles.length, hidden: 0, occluded: 0, far: 0 };

  /** true when the segment cam -> target dips below the terrain somewhere in between. */
  function blocked(cx, cy, cz, tx, ty, tz) {
    const dx = tx - cx, dy = ty - cy, dz = tz - cz;
    const L = Math.hypot(dx, dz);
    const n = Math.min(24, Math.max(4, Math.ceil(L / 6)));
    for (let i = 1; i < n; i++) {
      const f = i / n;
      if (phys.heightAt(cx + dx * f, cz + dz * f) > cy + dy * f + 1.0) return true;
    }
    return false;
  }

  function occluded(m) {
    const bb = m.geometry.boundingBox, cam = ctx.camera.position;
    if (cam.x > bb.min.x - 4 && cam.x < bb.max.x + 4 && cam.z > bb.min.z - 4 && cam.z < bb.max.z + 4) return false; // inside / next to the tile
    const top = bb.max.y;
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    if (!blocked(cam.x, cam.y, cam.z, cx, top, cz)) return false;
    for (const x of [bb.min.x, bb.max.x]) for (const z of [bb.min.z, bb.max.z]) {
      if (!blocked(cam.x, cam.y, cam.z, x, top, z)) return false;
    }
    return true;
  }

  function evaluate(i) {
    const m = tiles[i], s = state[i], cam = ctx.camera.position;
    const bs = m.geometry.boundingSphere;
    const d = Math.hypot(bs.center.x - cam.x, bs.center.z - cam.z) - bs.radius;
    const viewFar = ctx.camera.far * (ctx.perf?.level >= 5 ? 0.9 : 1.05);
    s.far = d > viewFar || (m.userData.kind === 'under' && d > UNDER_DIST);
    s.occ = s.far ? false : occluded(m);
    const vis = !(s.far || s.occ);
    if (m.visible !== vis) m.visible = vis;
  }

  return {
    stats,
    /** Alle Kacheln sofort prüfen (Fotomodus: die Zeit steht). */
    refresh() { for (let i = 0; i < tiles.length; i++) evaluate(i); },
    update(dt) {
      t += dt;
      if (t < 0.05) return;
      // spread the work: ~1/4 of the tiles per 50 ms => a full pass every ~0.2 s
      t = 0;
      const per = Math.ceil(tiles.length / 4);
      for (let k = 0; k < per; k++) { evaluate(cursor); cursor = (cursor + 1) % tiles.length; }
      let h = 0, o = 0, f = 0;
      for (const s of state) { if (s.occ) { h++; o++; } else if (s.far) { h++; f++; } }
      stats.hidden = h; stats.occluded = o; stats.far = f;
    },
  };
}
