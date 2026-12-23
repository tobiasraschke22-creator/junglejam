// Primitives for the procedural soldier: DIM (pose constants), part() = place + bake colour/attributes, merge().
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Pose constants shared with body.js (metres).
export const DIM = {
  hipsY: 0.94, thigh: 0.46, shin: 0.40, foot: 0.08,
  hipX: 0.108, spineY: 0.10,
  shoulderX: 0.255, shoulderY: 0.45, upperArm: 0.28, foreArm: 0.30,
};

// aPart (per vertex): which per-bot variation the shader applies (body-vary.js). 0 = plain.
export const PART = { NONE: 0, SKIN: 1, CLOTH: 2, HELMET: 3, BOONIE: 4, WRAP: 5, GLASSES: 6, VEST: 7, PACK: 8, RADIO: 9, HAIR: 10 };

const WHITE_UV = 0.01;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();

/** Clone a primitive, place it, bake a colour (and camo / plain uv) into it. kind = PART id; head = turns with the head. */
export function part(geo, color, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], camo = false, accent = false, head = false, kind = 0 } = {}) {
  const g = geo.clone();
  _e.set(rot[0], rot[1], rot[2]);
  _q.setFromEuler(_e);
  _m.compose(_p.set(pos[0], pos[1], pos[2]), _q, _s.set(scale[0], scale[1], scale[2]));
  g.applyMatrix4(_m);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aMask', new THREE.BufferAttribute(new Float32Array(n).fill(accent ? 1 : 0), 1));   // 1 = team accent colour (instance attribute)
  g.setAttribute('aHead', new THREE.BufferAttribute(new Float32Array(n).fill(head ? 1 : 0), 1));     // 1 = rotates with the head (shader, per-instance aLook)
  g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(kind), 1));             // variation id (body-vary.js)
  const uv = g.attributes.uv;
  if (!camo) for (let i = 0; i < uv.count; i++) uv.setXY(i, WHITE_UV, WHITE_UV);
  else {                                                                       // same pattern size on every part: one tile = about 0.55 m of cloth
    g.computeBoundingBox(); g.boundingBox.getSize(_p);
    const ku = Math.max(1, Math.round((_p.x + _p.z) * 1.57 / 0.55)), kv = _p.y / 0.55, o = (Math.abs(pos[0]) * 7.3 + pos[1] * 3.1) % 1;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ku + o, uv.getY(i) * kv + o);
  }
  return g;
}

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cap = (r, len, cs = 3, rs = 8) => new THREE.CapsuleGeometry(r, len, cs, rs);
/** Box with rounded edges (bevel r, 44 triangles, smooth normals). */
export function rbox(w, h, d, r = 0.01) {
  if (Math.min(w, h, d) < 0.0245) return new THREE.BoxGeometry(w, h, d);         // too thin for a visible bevel
  const X = w / 2, Y = h / 2, Z = d / 2, pos = [], nor = [], uv = [], idx = [], id = {};
  r = Math.min(r, X * 0.8, Y * 0.8, Z * 0.8);
  const S = [-1, 1], N = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const x of S) for (const y of S) for (const z of S) for (let a = 0; a < 3; a++) {
    const s = [x, y, z]; id[`${x}${y}${z}${a}`] = pos.length / 3;
    pos.push(x * (X - (a === 0 ? 0 : r)), y * (Y - (a === 1 ? 0 : r)), z * (Z - (a === 2 ? 0 : r)));
    nor.push(...N[a].map((v, i) => v * s[i])); uv.push(x * 0.5 + 0.5 + z * 0.2, y * 0.5 + 0.5);
  }
  const V = (s, a) => id[`${s[0]}${s[1]}${s[2]}${a}`], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const tri = (a, b, c) => {                                                    // wind every triangle outwards (the box is convex around the origin)
    A.fromArray(pos, a * 3); B.fromArray(pos, b * 3).sub(A); C.fromArray(pos, c * 3).sub(A);
    if (B.cross(C).dot(A) < 0) idx.push(a, c, b); else idx.push(a, b, c);
  };
  const quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); };
  for (let a = 0; a < 3; a++) {
    const b = (a + 1) % 3, c = (a + 2) % 3, mk = (sa, sb, sc) => { const s = [0, 0, 0]; s[a] = sa; s[b] = sb; s[c] = sc; return s; };
    for (const s of S) quad(V(mk(s, -1, -1), a), V(mk(s, 1, -1), a), V(mk(s, 1, 1), a), V(mk(s, -1, 1), a));
    for (const s of S) for (const t of S) quad(V(mk(s, t, -1), a), V(mk(s, t, 1), a), V(mk(s, t, 1), b), V(mk(s, t, -1), b));
  }
  for (const x of S) for (const y of S) for (const z of S) tri(V([x, y, z], 0), V([x, y, z], 1), V([x, y, z], 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
/** Flat strap from a to b (width w sideways, thickness t). */
export function strap(a, b, w, t) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.BoxGeometry(t, d.length(), w), m = new THREE.Matrix4();
  const y = d.clone().normalize(), out = new THREE.Vector3(a[0] + b[0], 0, a[2] + b[2]);           // thin side faces away from the body axis
  out.addScaledVector(y, -out.dot(y)); if (out.lengthSq() < 1e-8) out.set(1, 0, 0).addScaledVector(y, -y.x); out.normalize();
  m.makeBasis(out, y, out.clone().cross(y)).setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g.applyMatrix4(m);
}
export const cyl = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);
export const taper = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const sph = (r, ws = 12, hs = 8) => new THREE.SphereGeometry(r, ws, hs);
/** Ellipsoid with the given full width / height / depth. */
export const ell = (w, h, d, ws = 10, hs = 6) => { const g = new THREE.SphereGeometry(0.5, ws, hs); g.scale(w, h, d); return g; };
/** Elliptic tapered cylinder: full widths wt (top) / wb (bottom) in x, full depth d in z, height h. */
export const tube = (wt, wb, h, d, seg = 10) => { const g = new THREE.CylinderGeometry(wt / 2, wb / 2, h, seg); g.scale(1, 1, d / ((wt + wb) / 2)); return g; };

export const merge = (list) => {
  const g = mergeGeometries(list, false);
  list.forEach((x) => x.dispose());
  g.computeBoundingSphere();
  return g;
};

// Loft elliptical rings in joint space. Rows go from bottom to top:
// height, horizontal radius, depth radius, centre along Z, optional lateral offset.
// Duplicate the UV seam and weld its normals so the fabric remains continuous.
export function loft(rows, sides=12){
  const first=rows[0],last=rows[rows.length-1];
  // Close the cuffs. A separate seam at each end avoids exposing a hollow tube.
  rows=[[first[0]-.001,0,0,first[3],first[4]],...rows,[last[0]+.001,0,0,last[3],last[4]]];
  const pos=[],uv=[],indices=[];
  const stride=sides+1;
  for(let i=0;i<rows.length;i++){
    const [y,w,d,z=0,x=0]=rows[i];
    for(let j=0;j<=sides;j++){
      const a=2*Math.PI*j/sides;
      pos.push(x+Math.sin(a)*w,y,z+Math.cos(a)*d);
      uv.push(j/sides,i/(rows.length-1));
      if(i&&j){
        const q=i*stride+j;
        indices.push(q-stride-1,q-stride,q-1,q-1,q-stride,q);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const normals=geo.attributes.normal,n=new THREE.Vector3(),v=new THREE.Vector3();
  for(let q=0;q<normals.count;q+=stride){
    n.fromBufferAttribute(normals,q).add(v.fromBufferAttribute(normals,q+sides)).normalize();
    normals.setXYZ(q,n.x,n.y,n.z);normals.setXYZ(q+sides,n.x,n.y,n.z);
  }
  return geo;
}

/** A joint cuff in the child bone's coordinates. Negative aHead values are
 * weights for the parent bone; 0 belongs to the child, -1 to the parent.
 * This reuses the already allocated attribute and needs no extra draw call.
 */
export function jointCuff(rows,color,camo=true){
  const g=part(loft(rows,16),color,{camo,kind:PART.CLOTH});
  const p=g.attributes.position,w=g.attributes.aHead;
  const lo=rows[0][0],hi=rows[rows.length-1][0];
  for(let i=0;i<p.count;i++){
    const t=Math.max(0,Math.min(1,(p.getY(i)-lo)/(hi-lo)));
    w.setX(i,-t*t*(3-2*t));
  }
  return g;
}
