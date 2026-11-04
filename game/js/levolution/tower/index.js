// Walkable Fernsehturm (Berlin): lobby, two floors with windows, lift shaft + cabin, observation level in the sphere.
// The outer shell stays as it is (door and window holes are cut into the existing mesh); everything inside is built
// procedurally into four merged meshes that are only drawn near the tower. Hollow colliders replace the three solid
// cylinders while the tower stands; when it collapses the cylinders come back and the interior disappears.
//   ctx.levolution.tower = { elevator, contains(actor), occupants(), occupantsAtCollapse, update(dt), onCollapse() }
import * as THREE from 'three';
import { TOWER as T } from '../consts.js';
import { innerR, LV, COL } from './layout.js';
import { createBuilder, createSolids } from './build.js';
import { cutShell, buildStumpSkin, buildFrames, buildPlugs, buildShellSolids } from './shell.js';
import { buildShaftSkin, buildShaftSolids } from './shaft.js';
import { buildLevels } from './levels.js';
import { buildSphereLevel } from './sphere.js';
import { createElevator } from './elevator.js';
import { killInside } from './deaths.js';

const NEAR = 45;                                   // m: interior of the foundation is drawn inside this distance
const HIGH_D = 10, HIGH_Y = 12;                    // shaft + sphere are drawn only for someone inside the tower above this height

export function createTowerInterior(L) {
  const { ctx } = L, ph = ctx.physics;
  const o = { x: T.x, y: L.g0, z: T.z };
  const wallData = L.cols.stump.data;
  const orig = [L.cols.stump, L.cols.shaft, L.cols.sphere];

  // ------------------------------------------------------------------ geometry
  const Bl = createBuilder(), Bh = createBuilder(), Bx = createBuilder(), Bp = createBuilder();
  const Sl = createSolids(ctx, Bl, o, { material: 'stone' }), Sh = createSolids(ctx, Bh, o, { material: 'stone' });
  buildStumpSkin(Bl);
  buildShellSolids(Sl, wallData, Bx);
  buildLevels(Sl, Bl, Bx);
  buildFrames(Bx);
  buildPlugs(Bp);
  buildShaftSkin(Bh, Bh);
  buildShaftSolids(Sh, wallData);
  buildSphereLevel(Sh, Bh, wallData);
  Bl.box(0, LV.lobby - 0.05, 1.4, 0.62, 0.05, 0.4, COL.steel);        // landing thresholds (the lift colliders sit at the same place)
  Bh.box(0, LV.top - 0.05, 1.4, 0.62, 0.05, 0.4, COL.steel);

  // the outer shell gets its door + window holes (same mesh, fewer triangles)
  const intact = L.mesh.intact;
  const cut = cutShell(intact.geometry);
  intact.geometry.dispose();
  intact.geometry = cut;

  // the solid cylinders make way for the hollow colliders (they are restored when the tower falls)
  for (const c of orig) if (c) ph.remove(c);

  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  mat.color.setScalar(0.42);                         // baked colours are bright; the shared grade would wash them out
  const mesh = (b, name) => {
    const g = b.build();
    const m = new THREE.Mesh(g, mat);
    m.name = name; m.position.set(o.x, o.y, o.z);
    m.castShadow = false; m.receiveShadow = false;
    m.updateMatrix(); m.matrixAutoUpdate = false;
    ctx.scene.add(m);
    return m;
  };
  const low = mesh(Bl, 'tower-low'), high = mesh(Bh, 'tower-high'), ext = mesh(Bx, 'tower-ext'), plug = mesh(Bp, 'tower-plug');
  const elevator = createElevator(ctx, o, mat);

  // ------------------------------------------------------------------ queries
  /** Is the actor inside the walkable part of the tower (lobby, floors, shaft / cabin, observation level)? */
  function contains(a) {
    if (!a || !a.position) return false;
    const ly = a.position.y - o.y, d = Math.hypot(a.position.x - o.x, a.position.z - o.z);
    if (ly < -0.5 || ly > 73) return false;
    return d < (ly < 15 ? innerR(ly) + 0.1 : ly < 62 ? 1.5 : 7.1);
  }
  const occupants = () => (ctx.match?.actors || []).filter((a) => a.alive && contains(a));

  // ------------------------------------------------------------------ per frame
  let dead = false;
  const api = {
    elevator, contains, occupants, occupantsAtCollapse: [], meshes: { low, high, ext, plug },
    get active() { return !dead; },
    update(dt) {
      if (dead) return;
      if (L.phase !== 'intact') { api.onCollapse(); return; }
      elevator.update(dt);
      const c = ctx.camera.position, dx = c.x - o.x, dz = c.z - o.z, d2 = dx * dx + dz * dz, cy = c.y - o.y;
      const near = d2 < NEAR * NEAR, inHigh = d2 < HIGH_D * HIGH_D && cy > HIGH_Y;
      low.visible = near; plug.visible = !near; high.visible = inHigh;
      elevator.root.visible = near || inHigh;
      elevator.cull(inHigh);
    },
    /** The tower falls: remember who was inside, remove the interior and bring the solid cylinders back. */
    onCollapse() {
      if (dead) return;
      dead = true;
      api.occupantsAtCollapse = occupants();
      killInside(ctx, api.occupantsAtCollapse);       // everyone inside dies (E5)
      elevator.dispose();
      Sl.dispose(); Sh.dispose();
      for (const m of [low, high, ext, plug]) { ctx.scene.remove(m); m.geometry.dispose(); }
      for (const c of orig) if (c) { c.active = true; ph.update(c); }
    },
  };
  return api;
}
