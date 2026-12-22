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

const WHITE_UV = 0.04;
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
  if (!camo) {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, WHITE_UV, WHITE_UV);
  }
  return g;
}

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cap = (r, len, cs = 3, rs = 8) => new THREE.CapsuleGeometry(r, len, cs, rs);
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
