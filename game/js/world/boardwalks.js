// Wooden plank bridges where lanes cross the river, fishing piers and a raised bank walkway.
// All walkable decks are static box colliders; consecutive deck tops differ by <= 0.3 m and the
// ends sit 0.2 m above the ground, so the player (stepHeight 0.45) and bots can step on.
import * as THREE from 'three';
import { MAP } from '../config.js';
import { mulberry32, clamp } from '../core/noise.js';
import { ALL_PATHS, PROPS, RIVER, FEATURES, WALKWAYS, riverX, pathDist } from './layout.js';
import { MeshBuilder, addBox } from './meshbuild.js';
import { buildWoodTexture } from './texgen.js';

const WOOD = { static: true, material: 'wood' };
const STEP = 0.5;      // path sampling (m)
const SEG = 2.25;      // deck segment length (m) = one breakable group

export function makeWoodMaterial(ctx) {
  const aniso = Math.min(ctx.renderer.capabilities.getMaxAnisotropy(), 4);
  const map = buildWoodTexture(ctx.quality.key === 'low' ? 128 : 256, aniso);
  return new THREE.MeshLambertMaterial({ map, vertexColors: true, emissive: 0x1a140d });
}

/** Limit the height difference between neighbours (forward + backward pass). */
function limitSteps(t, ms) {
  const y = t.slice();
  for (let i = 1; i < y.length; i++) y[i] = clamp(y[i], y[i - 1] - ms, y[i - 1] + ms);
  for (let i = y.length - 2; i >= 0; i--) y[i] = clamp(y[i], y[i + 1] - ms, y[i + 1] + ms);
  return y;
}

export function buildBoardwalks(ctx, material) {
  const phys = ctx.physics, rng = mulberry32(5150);
  const b = new MeshBuilder();
  const keepOut = [];
  const info = { bridges: 0, piers: 0, swamp: 0, colliders: 0 };
  const hAt = (x, z) => phys.heightAt(x, z);
  const groups = new Map();
  let gid = 0, cur = null;
  const wdata = () => (cur ? { static: true, material: 'wood', breakable: true, group: cur.id } : WOOD);
  /** Collider that belongs to the segment currently being built. */
  const addCol = (cx, cy, cz, hx, hy, hz, yaw) => {
    const c = phys.addBox(cx, cy, cz, hx, hy, hz, yaw, wdata()); info.colliders++;
    if (cur) { cur.colliders.push(c); cur.shapes.push({ kind: 'box', cx, cy, cz, hx, hy, hz, yaw }); }
  };
  const propNear = (x, z, d) => PROPS.some((p) => Math.hypot(p.x - x, p.z - z) < d);

  function box(cx, cy, cz, hx, hy, hz, yaw, tint, collide = false) {
    addBox(b, cx, cy, cz, hx, hy, hz, yaw, { uvScale: 1.3, tint, topTint: tint });
    if (collide) { phys.addBox(cx, cy, cz, hx, hy, hz, yaw, WOOD); info.colliders++; }
  }

  /** pts: [[x,z]...] spaced ~SEG, ys: deck top height per point, width: deck width. */
  function walk(pts, ys, width, o = {}) {
    const hw = width / 2;
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
      const ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, y = ys[k];
      const yawA = Math.atan2(-uz, ux), yawP = Math.atan2(-ux, -uz);
      const dark = [0.6, 0.55, 0.5];

      // continuous deck collider (planks below are visual with gaps)
      cur = { id: 'wood-' + (gid++), type: 'wood', x: mx, z: mz, y: y - 0.3, colliders: [], shapes: [], v0: b.count, v1: 0, hidden: false };
      addCol(mx, y - 0.1, mz, L / 2 + 0.03, 0.1, hw, yawA);
      // planks across the path
      const n = Math.max(2, Math.round(L / 0.3)), pl = L / n;
      for (let i = 0; i < n; i++) {
        const t = -L / 2 + (i + 0.5) * pl;
        const v = 0.78 + rng() * 0.3;
        box(mx + ux * t, y - 0.04 + (rng() - 0.5) * 0.012, mz + uz * t, hw, 0.04, pl / 2 - 0.02, yawP, [v, v * (0.95 + rng() * 0.06), v * 0.9]);
      }
      // stringers + cross beams
      for (const s of [-1, 1]) box(mx + nx * s * (hw - 0.3), y - 0.2, mz + nz * s * (hw - 0.3), L / 2 + 0.03, 0.09, 0.07, yawA, dark);
      if (k % 2 === 0) box(ax, y - 0.2, az, hw + 0.1, 0.07, 0.09, yawP, dark);

      // rails: top rail, rope, collider
      if (!o.noRails) {
        for (const s of [-1, 1]) {
          if (o.railSides && !o.railSides.includes(s)) continue;
          const rx = mx + nx * s * (hw - 0.07), rz = mz + nz * s * (hw - 0.07);
          box(rx, y + 1.0, rz, L / 2 + 0.03, 0.035, 0.04, yawA, [0.8, 0.72, 0.62]);
          box(rx, y + 0.55, rz, L / 2 + 0.03, 0.02, 0.02, yawA, [0.85, 0.72, 0.5]);
          addCol(rx, y + 0.5, rz, L / 2, 0.5, 0.05, yawA);
        }
      }
      // posts (rail posts every segment pair + stilts down to the ground)
      if (k % 2 === 0) {
        for (const s of [-1, 1]) {
          const px = ax + nx * s * (hw - 0.1), pz = az + nz * s * (hw - 0.1);
          if (!o.noRails && (!o.railSides || o.railSides.includes(s))) box(px, y + 0.5, pz, 0.05, 0.52, 0.05, yawA, dark);
          const g = hAt(px, pz);
          if (g < y - 0.4) { // stilt down into the ground / river bed
            const yb = g - 0.3, yt = y - 0.08;
            box(px, (yb + yt) / 2, pz, 0.11, (yt - yb) / 2, 0.11, yawA, [0.55, 0.5, 0.45]);
          }
        }
        keepOut.push({ x: ax, z: az, r: hw + 1.6 });
      }
      cur.v1 = b.count; groups.set(cur.id, cur); cur = null;
    }
  }

  /** Resample a list of 0.5 m points into SEG spacing (keeps first and last). */
  function resample(pts) {
    const out = [pts[0]], per = Math.round(SEG / STEP);
    for (let i = per; i < pts.length - 1; i += per) out.push(pts[i]);
    out.push(pts[pts.length - 1]);
    return out;
  }

  // ---- 1. bridges where lanes run through the river ---------------------------------------------
  for (const p of FEATURES.bridges === false ? [] : ALL_PATHS) {
    const pts = [];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t < L; t += STEP) pts.push([ax + (bx - ax) * t / L, az + (bz - az) * t / L]);
    }
    pts.push(p[p.length - 1]);
    const wet = pts.map(([x, z]) => hAt(x, z) < MAP.waterLevel + 0.3);
    for (let s = 0; s < pts.length; s++) {
      if (!wet[s]) continue;
      let e = s; while (e < pts.length - 1 && wet[e + 1]) e++;
      if ((e - s) * STEP < 3) { s = e; continue; }
      // extend outward to where the banks reach the plateau height
      const refA = hAt(...pts[Math.max(0, s - 14)]), refB = hAt(...pts[Math.min(pts.length - 1, e + 14)]);
      let i0 = s, i1 = e;
      while (i0 > 0 && s - i0 < 26 && hAt(...pts[i0]) < refA - 0.3) i0--;
      while (i1 < pts.length - 1 && i1 - e < 26 && hAt(...pts[i1]) < refB - 0.3) i1++;
      const seg = resample(pts.slice(i0, i1 + 1));
      const yA = hAt(...seg[0]) + 0.2, yB = hAt(...seg[seg.length - 1]) + 0.2;
      const ys = limitSteps(seg.map((_, k) => yA + (yB - yA) * (k / (seg.length - 1))), 0.28);
      walk(seg, ys, 2.4);
      info.bridges++;
      (info.list ||= []).push(`${seg[0].map((v) => v.toFixed(0))}>${seg[seg.length - 1].map((v) => v.toFixed(0))} y${ys[0].toFixed(1)}-${ys[ys.length - 1].toFixed(1)}`);
      s = i1;
    }
  }

  // ---- 2. fishing piers on the river banks ------------------------------------------------------
  const free = (x, z, d = 4) => pathDist(x, z) > d && !propNear(x, z, 3.5);
  const sites = [[-14, -1], [-72, 1], [66, -1], [22, 1]];
  for (const [zt, side] of FEATURES.piers === false ? [] : sites) {
    for (const dz of [0, 4, -4, 8, -8, 12, -12]) {
      const z = zt + dz, cx = riverX(z);
      const sx = cx + side * 8.8;               // start on the bank top
      const pts = []; let ok = true;
      for (let k = 0; k <= 5; k++) { // walkway 7.5 m toward the river centre
        const x = sx - side * k * SEG;
        pts.push([x, z]);
        if (!free(x, z)) ok = false;
      }
      const ex = pts[pts.length - 1][0];
      for (const q of [[ex - side * 1.5, z], [ex - side * 3, z]]) { pts.push(q); if (!free(q[0], q[1], 3)) ok = false; }
      if (!ok || hAt(sx, z) < MAP.waterLevel + 0.6) continue;
      const y0 = hAt(sx, z) + 0.2;
      const ys = pts.map(() => y0);
      walk(pts.slice(0, 6), ys.slice(0, 6), 1.3);
      walk(pts.slice(5), ys.slice(5), 3.0); // the platform itself
      info.piers++;
      (info.list ||= []).push(`pier ${pts[0].map((v) => v.toFixed(1))}>${pts[pts.length - 1].map((v) => v.toFixed(1))} y${y0.toFixed(1)}`);
      break;
    }
  }

  // ---- 3. raised walkway along the swampy bank ---------------------------------------------------
  for (const [zt, side] of FEATURES.swamp === false ? [] : [[-30, -1], [34, 1], [-58, 1], [54, -1]]) {
    let done = false;
    for (const dz of [0, 5, -5, 10, -10, 15, -15]) {
      const z0 = zt + dz;
      const pts = []; let ok = true;
      for (let k = 0; k <= 10; k++) {
        const z = z0 + k * SEG, x = riverX(z) + side * 8.0;
        pts.push([x, z]);
        if (!free(x, z, 3.5)) ok = false;
      }
      if (!ok) continue;
      const ys = limitSteps(pts.map(([x, z]) => hAt(x, z) + 0.32), 0.28);
      walk(pts, ys, 1.4, { railSides: [side] });
      info.swamp++; done = true;
      (info.list ||= []).push(`swamp ${pts[0].map((v) => v.toFixed(1))}>${pts[pts.length - 1].map((v) => v.toFixed(1))}`);
      break;
    }
    if (done) break;
  }

  // ---- 4. map-defined walkways (maps/<id>/layout.js WALKWAYS: swamp boardwalks) -------------------
  for (const w of WALKWAYS) {
    const pts = [];
    for (let i = 0; i < w.pts.length - 1; i++) {
      const [ax, az] = w.pts[i], [bx, bz] = w.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t < L; t += STEP) pts.push([ax + (bx - ax) * t / L, az + (bz - az) * t / L]);
    }
    pts.push(w.pts[w.pts.length - 1]);
    const seg = resample(pts);
    const ys = limitSteps(seg.map(([x, z]) => Math.max(hAt(x, z) + (w.lift ?? 0.32), MAP.waterLevel + 0.45)), 0.28);
    walk(seg, ys, w.width ?? 1.6, w.rails === false ? { noRails: true } : w.rails ? { railSides: w.rails } : {});
    info.swamp++;
  }

  const geo = b.toGeometry(false);
  const group = new THREE.Group();
  group.name = 'boardwalks';
  if (geo) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = ctx.quality.key !== 'low' && ctx.quality.shadows;
    mesh.receiveShadow = ctx.quality.shadows;
    group.add(mesh);
  }
  ctx.scene.add(group);
  const hideGroup = (id) => {
    const gr = groups.get(id);
    if (!gr || gr.hidden) return null;
    gr.hidden = true;
    const pa = geo.attributes.position.array;
    for (let i = gr.v0; i < gr.v1; i++) { pa[i * 3] = gr.x; pa[i * 3 + 1] = gr.y - 3; pa[i * 3 + 2] = gr.z; }
    geo.attributes.position.needsUpdate = true;
    for (const c of gr.colliders) phys.remove(c); // no events here: destruct emits navChanged
    return { id: gr.id, type: 'wood', x: gr.x, z: gr.z, shapes: gr.shapes };
  };
  const breakables = [...groups.values()].map((gr) => ({ id: gr.id, type: 'wood', x: gr.x, z: gr.z, shapes: gr.shapes }));
  return { group, keepOut, info, tris: b.triCount, breakables, hideGroup };
}
