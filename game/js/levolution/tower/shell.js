// The tower shell seen from inside: cuts the door + window holes into the existing outer mesh (the outer look stays),
// builds the inner concrete skin with reveals, window frames, far-away "glass" plugs, the entrance porch and the
// hollow wall colliders that replace the solid foundation cylinder.
import * as THREE from 'three';
import { radiusAt } from '../tower-geo.js';
import { WALL, innerR, SEC, ROWS, DOOR_SEC, secPolar, HOLES, COL } from './layout.js';
import { openSpans, buildWindowSteps } from './windows.js';

const TAU = Math.PI * 2;
const lathe = (j, y, r) => [r * Math.cos((j / SEC) * TAU), y, r * Math.sin((j / SEC) * TAU)];
const outP = (j, y) => lathe(j, y, radiusAt(y));
const inP = (j, y) => lathe(j, y, innerR(y));
const isHole = (j, row) => HOLES.has(((j + SEC) % SEC) + ',' + row);

/** Remove the triangles of the outer shell inside the door / window holes (and the plinth notch in front of the door). */
export function cutShell(geo) {
  const pos = geo.attributes.position, nT = pos.count / 3, secW = TAU / SEC;
  const keep = [];
  for (let t = 0; t < nT; t++) {
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cx += pos.getX(t * 3 + k); cy += pos.getY(t * 3 + k); cz += pos.getZ(t * 3 + k); }
    cx /= 3; cy /= 3; cz /= 3;
    let drop = false;
    if (cy > 0 && cy < 15) {
      const r = Math.hypot(cx, cz);
      let a = Math.atan2(cz, cx); if (a < 0) a += TAU;
      if (r > 3 && cy < 4 && Math.abs(a - Math.PI / 2) < 0.18) drop = true;          // door sector + plinth notch
      else if (r > 3 && r < 5.2) {
        let row = -1;
        for (let i = 0; i < ROWS.length - 1; i++) if (cy > ROWS[i] && cy < ROWS[i + 1]) row = i;
        if (row >= 0 && isHole(Math.floor(a / secW), row)) drop = true;
      }
    }
    if (!drop) keep.push(t);
  }
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(geo.attributes)) {
    const src = geo.attributes[name], s = src.itemSize, arr = new Float32Array(keep.length * 3 * s);
    keep.forEach((t, i) => { for (let k = 0; k < 3 * s; k++) arr[i * 3 * s + k] = src.array[t * 3 * s + k]; });
    out.setAttribute(name, new THREE.BufferAttribute(arr, s));
  }
  out.computeBoundingSphere();
  return out;
}

/** Inner skin of the foundation (y 0..15), reveals around the holes. B = lit interior builder. */
export function buildStumpSkin(B) {
  for (let j = 0; j < SEC; j++) {
    for (let i = 0; i < ROWS.length - 1; i++) {
      const y0 = ROWS[i], y1 = ROWS[i + 1];
      if (isHole(j, i)) { reveals(B, j, i, y0, y1); continue; }
      const col = (j + i) % 2 ? COL.plaster : [COL.plaster[0] * 0.95, COL.plaster[1] * 0.95, COL.plaster[2] * 0.95];
      B.quadFacing(inP(j, y0), inP(j + 1, y0), inP(j + 1, y1), inP(j, y1), [0, (y0 + y1) / 2, 0], i < 2 ? col : COL.concrete, 0, 15);
    }
  }
}

function reveals(B, j, i, y0, y1) {
  const a = (j + 0.5) / SEC * TAU, ym = (y0 + y1) / 2, rm = radiusAt(ym) - WALL / 2;
  const centre = [rm * Math.cos(a), ym, rm * Math.sin(a)];
  const edge = (jA, yA, jB, yB) => B.quadFacing(outP(jA, yA), outP(jB, yB), inP(jB, yB), inP(jA, yA), centre, COL.concreteDk, 0, 15);
  if (!isHole(j - 1, i)) edge(j, y0, j, y1);
  if (!isHole(j + 1, i)) edge(j + 1, y0, j + 1, y1);
  if (i > 0 && !isHole(j, i - 1)) edge(j, y0, j + 1, y0);
  if (i < ROWS.length - 2 && !isHole(j, i + 1)) edge(j, y1, j + 1, y1);
}

/** Window frames + the entrance portal (always visible, cheap). X = exterior builder. */
export function buildFrames(X) {
  const spans = { 3: [6, 8], 5: [10, 14] };
  for (let j = 0; j < SEC; j++) {
    for (const row of [3, 5]) {
      if (!HOLES.has(j + ',' + row)) continue;
      const [y0, y1] = spans[row], ym = (y0 + y1) / 2, rm = radiusAt(ym) - WALL * 0.55, ap = secPolar(j);
      const w = Math.sin(Math.PI / SEC) * rm + 0.02, sx = Math.sin(ap) * rm, sz = Math.cos(ap) * rm;
      const bar = (y, hy = 0.05) => X.box(sx, y, sz, w, hy, 0.07, COL.glassFrame, ap);
      bar(y0); bar(y1); if (row === 5) bar(12);
      X.box(sx, ym, sz, 0.045, (y1 - y0) / 2, 0.08, COL.glassFrame, ap);
    }
  }
  // portal at a = 0 (+z): posts and lintel around the 4 m tall door sector
  const rd = radiusAt(2) - 0.3;
  for (const s of [-1, 1]) X.box(s * 1.28, 2.2, rd, 0.2, 2.2, 0.62, COL.stone);
  X.box(0, 4.3, rd, 1.6, 0.3, 0.66, COL.stone);
  X.box(0, 4.75, rd + 0.05, 1.7, 0.12, 0.7, COL.concreteDk);
}

/** Dark "glass" quads that fill the holes when the interior group is hidden (player far away). */
export function buildPlugs(P) {
  for (const key of HOLES) {
    const [j, row] = key.split(',').map(Number);
    const y0 = ROWS[row], y1 = ROWS[row + 1], door = j === DOOR_SEC && row < 2;
    const ro = (y) => radiusAt(y) - 0.12;
    const pt = (jj, y) => lathe(jj, y, ro(y));
    const a = (j + 0.5) / SEC * TAU;
    P.quadFacing(pt(j, y0), pt(j + 1, y0), pt(j + 1, y1), pt(j, y1), [ro(y1) * 2 * Math.cos(a), y1, ro(y1) * 2 * Math.sin(a)],
      door ? [0.05, 0.05, 0.06] : [0.1, 0.13, 0.19], 0, 15);
  }
}

/** Hollow wall colliders (replace the solid cylinder) + entrance steps + lobby floor. S = solids helper, wallData = tower data. */
export function buildShellSolids(S, wallData, X) {
  const SUB = [0, 2, 4, 6.5, 9, 11.5, 15], tn = Math.tan(Math.PI / SEC);
  for (let k = 0; k < SUB.length - 1; k++) {
    const rOut = radiusAt(SUB[k]) + 0.05;
    for (let j = 0; j < SEC; j++) {
      // open windows (windows.js): cut the gap out of the collider bands of this sector
      const gaps = openSpans(j), pts = [...new Set([...SUB.slice(k, k + 2), ...gaps.flat().filter((y) => y > SUB[k] && y < SUB[k + 1])])].sort((p, q) => p - q);
      for (let m = 0; m < pts.length - 1; m++) {
        const y0 = pts[m], y1 = pts[m + 1], rIn = innerR((y0 + y1) / 2);
        if (j === DOOR_SEC && y1 <= 4) continue;
        if (gaps.some(([g0, g1]) => y0 >= g0 - 1e-6 && y1 <= g1 + 1e-6)) continue;
        S.polar(secPolar(j), (rIn + rOut) / 2, (y0 + y1) / 2, rOut * tn + 0.03, (y1 - y0) / 2, (rOut - rIn) / 2, null, { vis: false, data: wallData });
      }
    }
  }
  // entrance steps (outside the plinth) + threshold, drawn with the exterior group
  const st = (z0, z1, top) => S.box(0, top / 2, (z0 + z1) / 2, 1.45, top / 2, (z1 - z0) / 2, null, { vis: false, data: { material: 'stone' } });
  st(4.3, 5.6, 0.63); st(5.6, 6.5, 0.3);
  X.box(0, 0.315, 4.95, 1.45, 0.315, 0.65, COL.stone); X.box(0, 0.15, 6.05, 1.45, 0.15, 0.45, COL.stone);
  S.cyl(0, 0, -0.6, 0.63, 4.3, { material: 'stone' });                          // lobby floor (ground)
  buildWindowSteps(S);                                                           // ledges up to the open window sills
}
