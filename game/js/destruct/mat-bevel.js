// Soft edges for the instanced BOX pools (medium/high/ultra only; low never calls this).
//  1) Normal bevel in the fragment shader (no triangles, no draw call): within BEV_W of a face edge the normal is bent toward the
//     neighbouring face along a quarter circle, so every wall block, board, slab and car panel catches light like a rounded edge.
//     The in-plane direction toward the edge comes from screen derivatives of the local position (no extra varyings).
//     It fades out where the bevel is thinner than ~2 pixels, so distant edges do not shimmer.
//  2) Optional chamfered unit box (44 triangles instead of 12) for small, few pools (crates, car metal): the vertex shader pulls the
//     chamfer to a fixed radius in metres, so the silhouette is rounded too. Raw geometry is nearly a box (bevel 4 % of the size),
//     so the shadow pass and the UV / wear maths that read `position` stay correct.
import * as THREE from 'three';

const IN = 0.48, OUT = 0.5;   // raw inner / outer coordinate of the chamfer box (vertex shader tells them apart at 0.49)

/** Unit chamfer box: 8 corners x 3 vertices (one outer axis each, normal = that axis), 6 faces + 12 edges + 8 corners = 44 triangles. */
export function chamferBox() {
  const pos = [], nor = [], uv = [], idx = [];
  const sg = [-1, 1];
  const vid = (sx, sy, sz, k) => ((sx > 0 ? 1 : 0) + (sy > 0 ? 2 : 0) + (sz > 0 ? 4 : 0)) * 3 + k;
  for (let c = 0; c < 8; c++) {
    const s = [sg[c & 1], sg[(c >> 1) & 1], sg[(c >> 2) & 1]];
    for (let k = 0; k < 3; k++) {
      pos.push(s[0] * (k === 0 ? OUT : IN), s[1] * (k === 1 ? OUT : IN), s[2] * (k === 2 ? OUT : IN));
      nor.push(k === 0 ? s[0] : 0, k === 1 ? s[1] : 0, k === 2 ? s[2] : 0);
      const x = pos[pos.length - 3], y = pos[pos.length - 2], z = pos[pos.length - 1];   // per-face 0..1 UV for the plain (unpatched) crate texture
      uv.push((k === 0 ? -s[0] * z : k === 1 ? x : s[2] * x) + 0.5, (k === 1 ? z : y) + 0.5);
    }
  }
  const tri = (a, b, c) => {   // outward winding: the box is convex around the origin
    const A = [pos[a * 3], pos[a * 3 + 1], pos[a * 3 + 2]], B = [pos[b * 3], pos[b * 3 + 1], pos[b * 3 + 2]], C = [pos[c * 3], pos[c * 3 + 1], pos[c * 3 + 2]];
    const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const m = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3];
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  for (let k = 0; k < 3; k++) {          // faces: outer axis k, sign s, the 4 corners in cyclic order of the other two axes
    const a = (k + 1) % 3, b = (k + 2) % 3;
    for (const s of sg) {
      const at = (sa, sb) => { const q = [0, 0, 0]; q[k] = s; q[a] = sa; q[b] = sb; return vid(q[0], q[1], q[2], k); };
      quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1));
    }
  }
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {   // edges between faces i and j, run along the third axis
    const k = 3 - i - j;
    for (const si of sg) for (const sj of sg) {
      const at = (sk, o) => { const q = [0, 0, 0]; q[i] = si; q[j] = sj; q[k] = sk; return vid(q[0], q[1], q[2], o); };
      quad(at(-1, i), at(-1, j), at(1, j), at(1, i));
    }
  }
  for (let c = 0; c < 8; c++) tri(c * 3, c * 3 + 1, c * 3 + 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Vertex part: stretch the chamfer to `r` metres (jwS = instance scale). Runs right after begin_vertex. */
export const CHAMFER_VERT = `
  {
    vec3 jcR = vec3(min(JW_CHAMFER, 0.3 * min(jwS.x, min(jwS.y, jwS.z)))) / jwS;
    vec3 jcI = 1.0 - step(0.49, abs(position));
    transformed = mix(transformed, sign(position) * (0.5 - jcR), jcI);
  }`;

/** Fragment part: bend `normal` near the edges. Needs jwP / jwH / jwN from mat-wear.js. Inserted after normal_fragment_begin. */
export const BEVEL_FRAG = `
  {
    vec3 jbN = normalize(normal);
    vec3 jbD = jwH - abs(jwP) + 100.0 * jwN;                 // distance to each face boundary; the face's own axis is excluded
    float jbW = min(BEV_W, 0.45 * min(jwH.x, min(jwH.y, jwH.z)));
    float jbPx = max(fwidth(min(jbD.x, min(jbD.y, jbD.z))), 1e-5);
    vec3 jbS = clamp(1.0 - jbD / jbW, 0.0, 1.0) * clamp(jbW / (jbPx * 2.5), 0.0, 1.0) * BEV_K;
    vec3 jbP1 = dFdx(-vViewPosition), jbP2 = dFdy(-vViewPosition);
    vec3 jbR1 = cross(jbP2, jbN), jbR2 = cross(jbN, jbP1);
    vec3 jbSg = vec3(jwP.x >= 0.0 ? 1.0 : -1.0, jwP.y >= 0.0 ? 1.0 : -1.0, jwP.z >= 0.0 ? 1.0 : -1.0);
    vec3 jbTx = jbR1 * dFdx(jwP.x) + jbR2 * dFdy(jwP.x);
    vec3 jbTy = jbR1 * dFdx(jwP.y) + jbR2 * dFdy(jwP.y);
    vec3 jbTz = jbR1 * dFdx(jwP.z) + jbR2 * dFdy(jwP.z);
    float jbLx = length(jbTx), jbLy = length(jbTy), jbLz = length(jbTz);
    vec3 jbB = (jbLx > 1e-12 ? jbTx / jbLx : vec3(0.0)) * jbSg.x * jbS.x
             + (jbLy > 1e-12 ? jbTy / jbLy : vec3(0.0)) * jbSg.y * jbS.y
             + (jbLz > 1e-12 ? jbTz / jbLz : vec3(0.0)) * jbSg.z * jbS.z;
    float jbQ = clamp(1.0 - dot(jbS, jbS), 0.04, 1.0);
    normal = normalize(jbN * sqrt(jbQ) + jbB);
  }`;
