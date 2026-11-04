// Stepped Mayan-style temple at the map centre + broken ruins in the west (ruins.js) + stone columns.
// Everything static: visual stone mesh (one draw call) + colliders registered with ctx.physics.
import * as THREE from 'three';
import { mulberry32 } from '../core/noise.js';
import { TEMPLE, PROPS, FEATURES, pathDist } from './layout.js';
import { MeshBuilder, addBox, addCylinder } from './meshbuild.js';
import * as P from './plants.js';
import { cellUV } from './leafatlas.js';
import { solid, cylCollider, beginGroup, endGroup } from './temple-kit.js';
import { buildRuins } from './ruins.js';

export { makeStoneMaterial } from './temple-kit.js';

export function buildTemple(ctx, stoneMat, vegMat) {
  const phys = ctx.physics;
  const rng = mulberry32(777);
  const sb = new MeshBuilder();   // stone
  const db = new MeshBuilder();   // decor (vines, ferns) using the vegetation material
  const keepOut = [];
  const groups = new Map();
  let gid = 0;
  /** Run fn as one breakable group; remembers its mesh vertex range, colliders and shapes. */
  const brk = (type, x, z, fn) => {
    const cur = beginGroup({ id: type + '-' + (gid++), type, x, z, colliders: [], shapes: [], v0: sb.count, v1: 0, hidden: false });
    fn();
    cur.v1 = sb.count;
    if (cur.colliders.length) groups.set(cur.id, cur);
    endGroup();
  };
  const T = TEMPLE;
  const y0 = phys.heightAt(T.x, T.z);

  // --- pyramid tiers ------------------------------------------------------------------------
  const tiers = [{ hh: 10.5, h: 2.4 }, { hh: 7.5, h: 2.4 }, { hh: 4.5, h: 2.4 }];
  let y = y0;
  const tops = [];
  for (const [k, t] of tiers.entries()) {
    const sh = 1 - k * 0.04;
    solid(ctx, sb, T.x, y + t.h / 2 - 0.4, T.z, t.hh, t.h / 2 + 0.4, t.hh, 0, { tint: [sh, sh, sh * 0.97] });
    addBox(sb, T.x, y + t.h - 0.1, T.z, t.hh + 0.22, 0.12, t.hh + 0.22, 0, { uvScale: 2.4, tint: [0.9, 0.9, 0.86], topTint: [0.95, 1, 0.9] }); // cornice
    addBox(sb, T.x, y + 0.45, T.z, t.hh + 0.12, 0.12, t.hh + 0.12, 0, { uvScale: 2.4, tint: [0.8, 0.8, 0.76] }); // plinth band
    tops.push({ y: y + t.h, hh: t.hh });
    // stairs south (-z) and north (+z): 6 steps of 0.4 m, run 0.5 m, 4 m wide
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const run = (6 - i) * 0.5, top = (i + 1) * 0.4;
        solid(ctx, sb, T.x, y + top / 2 - 0.3, T.z + dir * (t.hh + run / 2 - 0.02), 2.0, top / 2 + 0.3, run / 2, 0,
          { tint: [1.04, 1.02, 0.98], topTint: [1.0, 1.0, 0.96] });
      }
    }
    y += t.h;
  }
  keepOut.push({ x: T.x, z: T.z, r: 15 });

  // --- shrine on top ------------------------------------------------------------------------
  const yt = y, sy = 2.8;
  const wall = [0.8, 0.8, 0.76];
  // every part of the shrine is its own breakable group (tiers + stairs stay static)
  brk('shrine', T.x - 1.75, T.z, () => solid(ctx, sb, T.x - 1.75, yt + sy / 2, T.z, 0.25, sy / 2, 2.0, 0, { tint: wall }));
  brk('shrine', T.x + 1.75, T.z, () => solid(ctx, sb, T.x + 1.75, yt + sy / 2, T.z, 0.25, sy / 2, 2.0, 0, { tint: wall }));
  brk('shrine', T.x, T.z + 1.75, () => solid(ctx, sb, T.x, yt + sy / 2, T.z + 1.75, 2.0, sy / 2, 0.25, 0, { tint: wall }));
  brk('shrine', T.x - 1.35, T.z - 1.75, () => solid(ctx, sb, T.x - 1.35, yt + sy / 2, T.z - 1.75, 0.65, sy / 2, 0.25, 0, { tint: wall }));
  brk('shrine', T.x + 1.35, T.z - 1.75, () => solid(ctx, sb, T.x + 1.35, yt + sy / 2, T.z - 1.75, 0.65, sy / 2, 0.25, 0, { tint: wall }));
  brk('roof', T.x, T.z, () => solid(ctx, sb, T.x, yt + sy + 0.3, T.z, 2.7, 0.3, 2.7, 0, { tint: [0.85, 0.85, 0.8] }));
  brk('roofcomb', T.x, T.z, () => {
    solid(ctx, sb, T.x, yt + sy + 0.9, T.z, 1.6, 0.35, 1.6, 0, { tint: [0.9, 0.9, 0.85] });
    solid(ctx, sb, T.x, yt + sy + 1.5, T.z, 0.8, 0.3, 0.8, 0, { tint: [0.9, 0.9, 0.85] });
  });
  brk('lintel', T.x, T.z - 1.75, () => solid(ctx, sb, T.x, yt + sy - 0.15, T.z - 1.75, 0.75, 0.15, 0.3, 0, { tint: [0.7, 0.7, 0.66] }));
  brk('altar', T.x, T.z + 0.6, () => solid(ctx, sb, T.x, yt + 0.35, T.z + 0.6, 0.55, 0.35, 0.4, 0, { tint: [0.95, 0.95, 0.9] }));
  // low parapet around the top platform (gap at the stairs): breakable blocks, 2 per group
  {
    const e = tops[2].hh - 0.45, py = yt + 0.3;
    const blocks = [];
    for (let i = -3; i <= 3; i++) {
      const u = i * 1.2;
      blocks.push([T.x + u, T.z + e, 0.55, 0.3, 0.35, 0]);          // north edge
      if (Math.abs(u) > 2.4) blocks.push([T.x + u, T.z - e, 0.55, 0.3, 0.35, 0]); // south edge (stairs gap)
      blocks.push([T.x + e, T.z + u, 0.35, 0.3, 0.55, 0]);          // east
      blocks.push([T.x - e, T.z + u, 0.35, 0.3, 0.55, 0]);          // west
    }
    for (let i = 0; i < blocks.length; i += 2) {
      const pair = blocks.slice(i, i + 2);
      brk('parapet', pair[0][0], pair[0][1], () => {
        for (const [bx, bz, hx, hy, hz] of pair) solid(ctx, sb, bx, py, bz, hx, hy, hz, 0, { tint: [0.88, 0.88, 0.84] });
      });
    }
  }
  // corner pylons on the lower tiers
  for (const k of [0, 1]) {
    const t = tops[k], ph = 2.0 - k * 0.4;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const px = T.x + sx * (t.hh - 0.9), pz = T.z + sz * (t.hh - 0.9);
      brk('pylon', px, pz, () => {
        solid(ctx, sb, px, t.y + ph / 2, pz, 0.5, ph / 2, 0.5, 0, { tint: [0.92, 0.92, 0.88] });
        addBox(sb, px, t.y + ph + 0.1, pz, 0.62, 0.1, 0.62, 0, { uvScale: 2.4, tint: [0.85, 0.85, 0.8] });
      });
    }
  }

  // --- vegetation growing on the temple: vines on faces, ferns/bushes on ledges ------------------
  const [lu0, lv0, lu1, lv1] = cellUV('liana');
  const vine = (x, yb, z, nx, nz, h, w) => {
    const ax = [nz, 0, -nx];
    const g = 0.85 + rng() * 0.25;
    const n = Math.max(1, Math.round(h / 2));
    for (let i = 0; i < n; i++) {
      P.card(db, 'liana', x + nx * 0.07, yb + (i + 0.5) * (h / n), z + nz * 0.07, ax, [0, 1, 0], w * 0.5, h / n * 0.5, [nx, 0.2, nz], [g, g, g * 0.9], 0.04, 0.85);
    }
  };
  void lu0; void lv0; void lu1; void lv1;
  let yb = y0;
  for (const [k, t] of tiers.entries()) {
    for (let i = 0; i < 9; i++) { // vines on the four faces, away from the stairs
      const face = Math.floor(rng() * 4), off = (rng() < 0.5 ? -1 : 1) * (2.8 + rng() * (t.hh - 3.2)), h = 1.2 + rng() * (t.h - 0.4);
      const out = [[0, -1], [0, 1], [-1, 0], [1, 0]][face];
      const px = T.x + (out[0] ? out[0] * t.hh : off), pz = T.z + (out[1] ? out[1] * t.hh : off);
      vine(px, yb + t.h - h, pz, out[0], out[1], h, 1.5);
    }
    const ledge = t.hh - 0.9 - (k === 0 ? 0 : 0);
    for (let i = 0; i < 7; i++) { // ferns & small bushes on the next ledge, not on the stair line
      const a = rng() * 4;
      const e = Math.floor(a), side = e < 2 ? (e ? 1 : -1) : 0;
      const along = (rng() - 0.5) * 2 * (t.hh - 1.2);
      const lx = e < 2 ? along : (e === 2 ? -1 : 1) * ledge, lz = e < 2 ? side * ledge : along;
      if (Math.abs(e < 2 ? lx : lz) < 2.6 && e < 2) continue;
      const gx = T.x + lx, gz = T.z + lz, gy = yb + t.h;
      if (rng() < 0.6) P.fern(db, gx, gy, gz, rng, 0.9 + rng() * 0.5); else P.bush(db, gx, gy, gz, rng, 0.7 + rng() * 0.4);
    }
    yb += t.h;
  }

  // --- columns around the temple -----------------------------------------------------------------
  const propsNear = (x, z, d) => PROPS.some((p) => Math.hypot(p.x - x, p.z - z) < d);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + 0.2, r = 18.5 + (i % 3) * 2.2;
    const x = T.x + Math.cos(a) * r, z = T.z + Math.sin(a) * r;
    if (pathDist(x, z) < 3.4 || propsNear(x, z, 4)) continue;
    if (i % 3 === 1 && Math.abs(x) < 8) continue;
    const gy = phys.heightAt(x, z), h = 1.4 + rng() * 3.4, rad = 0.5 + rng() * 0.12;
    brk('column', x, z, () => {
      addBox(sb, x, gy + 0.18, z, 0.95, 0.5, 0.95, a, { uvScale: 2.4, tint: [0.85, 0.85, 0.8] });
      addCylinder(sb, x, gy + 0.4, z, gy + h, rad, rad * 0.88, 9, { tint: [0.95, 0.95, 0.9], urep: 3, vrep: h / 1.4 });
      cylCollider(ctx, x, z, gy - 1, gy + h, rad + 0.1);
    });
    keepOut.push({ x, z, r: 1.6 });
    if (rng() < 0.5) { // fallen drum next to it
      const da = rng() * 6.28, dx = x + Math.cos(da) * 1.6, dz = z + Math.sin(da) * 1.6;
      if (pathDist(dx, dz) > 3 && !propsNear(dx, dz, 3)) {
        const dy = phys.heightAt(dx, dz);
        brk('drum', dx, dz, () => solid(ctx, sb, dx, dy + 0.35, dz, 0.55, 0.38, 0.55, da, { tint: [0.9, 0.9, 0.85] }));
        keepOut.push({ x: dx, z: dz, r: 1.0 });
      }
    }
  }

  if (FEATURES.ruins !== false) buildRuins({ ctx, phys, rng, sb, keepOut, brk, propsNear, T });   // west ruins, statues, rubble (ruins.js); maps can switch them off


  const group = new THREE.Group();
  group.name = 'temple';
  const geo = sb.toGeometry(false);
  const mesh = new THREE.Mesh(geo, stoneMat);
  mesh.castShadow = ctx.quality.shadows; mesh.receiveShadow = ctx.quality.shadows;
  group.add(mesh);
  const dg = db.toGeometry();
  if (dg) {
    const dm = new THREE.Mesh(dg, vegMat);
    dm.receiveShadow = ctx.quality.shadows;
    group.add(dm);
  }
  ctx.scene.add(group);
  /** Hide a breakable group's visuals and remove its colliders; returns its description (or null). */
  const hideGroup = (id) => {
    const g = groups.get(id);
    if (!g || g.hidden) return null;
    g.hidden = true;
    const pa = geo.attributes.position.array;
    const y = Math.min(...g.shapes.map((s) => (s.kind === 'box' ? s.cy - s.hy : s.y0)));
    for (let i = g.v0; i < g.v1; i++) { pa[i * 3] = g.x; pa[i * 3 + 1] = y - 0.5; pa[i * 3 + 2] = g.z; }
    geo.attributes.position.needsUpdate = true;
    for (const c of g.colliders) ctx.physics.remove(c);
    return { id: g.id, type: g.type, x: g.x, z: g.z, shapes: g.shapes };
  };
  const breakables = [...groups.values()].map((g) => ({ id: g.id, type: g.type, x: g.x, z: g.z, shapes: g.shapes }));
  return { group, keepOut, tris: sb.triCount + db.triCount, breakables, hideGroup };
}
