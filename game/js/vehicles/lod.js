// Vehicle level of detail for the 3-km maps (FEATURES.farView, Bauplan 19 E4). A full vehicle model is 12-15 draw calls; with the far plane at
// the map edge 20+ of them would be in view. Beyond `detail` metres the model is hidden and the vehicle is drawn as a team-coloured block
// silhouette instead: one InstancedMesh per kind (jeep / tank / heli / jet), 4 calls in total whatever the number of vehicles.
// Render only: the vehicle keeps its body, collider and AI, the switch cannot move anything (nothing to "snap" when it comes close again).
import * as THREE from 'three';
import { TEAMS } from '../config.js';
import { isHigh, isUltra } from '../world/qtier.js';
import { noSnow } from '../world/snow-cover.js';

const DETAIL = [110, 160, 230, 300], HYST = 30, CAP = 24;
const _team = new THREE.Color(), WRECK = new THREE.Color(0x2a2623);

/** Boxes [w, h, d, x, y, z] of the silhouettes (base at y = 0, nose to -z like the models). */
const SHAPES = {
  jeep: [[1.9, 0.9, 4.0, 0, 0.85, 0], [1.7, 0.8, 1.8, 0, 1.6, 0.4]],
  tank: [[3.4, 1.1, 6.6, 0, 1.0, 0], [2.2, 0.9, 3.0, 0, 2.0, 0.3], [0.3, 0.3, 3.4, 0, 2.1, -3.0]],
  heli: [[2.2, 2.0, 5.2, 0, 1.8, 0], [0.5, 0.6, 5.0, 0, 2.2, 5.0], [11, 0.1, 0.5, 0, 3.4, 0], [0.5, 0.1, 11, 0, 3.4, 0]],
  jet: [[1.8, 1.6, 13, 0, 1.2, 0], [9.5, 0.3, 3.6, 0, 1.0, 2.5], [4.2, 0.3, 2.2, 0, 1.2, 5.6], [0.3, 2.2, 2.2, 0, 2.4, 5.6]],
};

function shapeGeometry(boxes) {
  const pos = [], nor = [];
  for (const [w, h, d, x, y, z] of boxes) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y, z);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return geo;
}

export function createVehicleLod(ctx) {
  const q = ctx.quality, lvl = isUltra(q) ? 3 : isHigh(q) ? 2 : q.key === 'medium' ? 1 : 0, R = DETAIL[lvl];
  const mat = noSnow(new THREE.MeshLambertMaterial({ color: 0xffffff }));
  const meshes = {};
  const group = new THREE.Group();
  group.name = 'vehicle-far';
  for (const [kind, boxes] of Object.entries(SHAPES)) {
    const m = new THREE.InstancedMesh(shapeGeometry(boxes), mat, CAP);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.count = 0; m.visible = false;
    meshes[kind] = m; group.add(m);
  }
  ctx.scene.add(group);
  const cam = ctx.camera.position, far = new WeakSet(), tmp = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  const stats = { far: 0, near: 0 };

  function update() {
    const list = ctx.vehicles && ctx.vehicles.list;
    if (!list) return;
    const counts = { jeep: 0, tank: 0, heli: 0, jet: 0 };
    let nFar = 0;
    for (const v of list) {
      const root = v.model && v.model.root;
      if (!root) continue;
      const p = root.position, d = Math.hypot(p.x - cam.x, p.z - cam.z);
      const player = v.driver && v.driver.isPlayer;
      const wasFar = far.has(v);
      const isFar = !player && d > R + (wasFar ? -HYST : HYST);
      if (isFar !== wasFar) { if (isFar) far.add(v); else far.delete(v); root.visible = !isFar; }
      if (!isFar) continue;
      const m = meshes[v.kind] || meshes.jeep, i = counts[v.kind in counts ? v.kind : 'jeep']++;
      if (i >= CAP) continue;
      m.setMatrixAt(i, tmp.compose(p, root.quaternion, one));
      const c = v.wreck ? WRECK : _team.set((TEAMS[v.team] || TEAMS.A).color);
      m.instanceColor.setXYZ(i, c.r, c.g, c.b);
      nFar++;
    }
    for (const k in meshes) {
      const m = meshes[k], n = Math.min(CAP, counts[k]);
      m.count = n; m.visible = n > 0;
      if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
    }
    stats.far = nFar; stats.near = list.length - nFar;
  }
  return { stats, update, detail: R };
}
