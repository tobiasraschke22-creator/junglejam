import * as T from 'three';

// These batches never move. Keep one draw per species by packing whole visible
// cells into the existing instance attributes. World colliders are independent.
function partition(mesh){
 const matrix=mesh.instanceMatrix,color=mesh.instanceColor;
 const src=matrix.array.slice(),rgb=color.array.slice();
 const lookup=new Map(),tmp=new T.Matrix4(),bounds=new T.Box3();
 mesh.geometry.computeBoundingBox();
 mesh.computeBoundingSphere(); // conservative sphere for all future subsets
 mesh.frustumCulled=false;
 for(let i=0;i<mesh.count;i++){
  tmp.fromArray(src,16*i);
  const key=Math.floor(src[i*16+12]/20)+256*Math.floor(src[i*16+14]/20);
  let cell=lookup.get(key);
  if(!cell){cell={box:new T.Box3(),ids:[],on:false};lookup.set(key,cell)}
  cell.box.union(bounds.copy(mesh.geometry.boundingBox).applyMatrix4(tmp));cell.ids.push(i);
 }
 const cells=[...lookup.values()];
 let offset=0;
 const remap=new Uint32Array(mesh.count);
 const sorted=new Float32Array(src.length),colors=new Float32Array(rgb.length);
 for(const cell of cells){
  const first=offset;
  for(const id of cell.ids){
   remap[id]=offset;
   sorted.set(src.subarray(id*16,id*16+16),offset*16);
   colors.set(rgb.subarray(id*3,id*3+3),offset*3);offset++;
  }
  cell.sphere=cell.box.getBoundingSphere(new T.Sphere());
  // Guard band for sway and small camera turns between updates.
  cell.sphere.radius+=4;
  cell.mx=sorted.subarray(first*16,offset*16);cell.col=colors.subarray(first*3,offset*3);
  cell.count=offset-first;
  delete cell.box;delete cell.ids;
 }
 matrix.setUsage(T.DynamicDrawUsage);color.setUsage(T.DynamicDrawUsage);
 const under=/ (ivy|vine|rush|box|busch)$/.test(mesh.name);
 // The packed attributes are transient. Modify the sorted source as well.
 let changed=false;
 mesh.userData.readForest=(i,m,c)=>{
  m.fromArray(sorted,remap[i]*16);c.fromArray(colors,remap[i]*3);
 };
 mesh.userData.writeForest=(i,m)=>{
  m.toArray(sorted,remap[i]*16);
  changed=true;
 };
 let firstPass=true;
 return (frustum,eye,shadowReach,limit)=>{
  let dirty=firstPass||changed;firstPass=changed=false;
  for(const cell of cells){
   const b=cell.sphere,d=b.center.distanceTo(eye)-b.radius;
   const on=d<shadowReach||((!under||d<limit)&&frustum.intersectsSphere(b));
   if(on!==cell.on){cell.on=on;dirty=true}
  }
  if(!dirty)return;
  let index=0;
  for(const cell of cells)if(cell.on){
   matrix.array.set(cell.mx,index*16);color.array.set(cell.col,index*3);index+=cell.count;
  }
  mesh.count=index;mesh.visible=index>0;
  for(const attr of [matrix,color]){
   attr.clearUpdateRanges?.();
   if(index)attr.addUpdateRange?.(0,index*attr.itemSize);
   attr.needsUpdate=true;
  }
 };
}
export function forestVisibility(ctx,group){
 const batches=group.children.filter(o=>o.isInstancedMesh&&o.instanceColor).map(partition);
 const last=new T.Vector3(),rot=new T.Quaternion(),proj=new T.Matrix4();
 const clip=new T.Matrix4(),frustum=new T.Frustum();
 let ready=false;
 return ()=>{
  const cam=ctx.camera;
  if(!ctx.forestDirty&&ready&&last.distanceToSquared(cam.position)<1&&Math.abs(rot.dot(cam.quaternion))>.99994&&proj.equals(cam.projectionMatrix))return;
  ctx.forestDirty=false;ready=true;last.copy(cam.position);rot.copy(cam.quaternion);proj.copy(cam.projectionMatrix);
  cam.updateMatrixWorld(true);
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(proj,cam.matrixWorldInverse));
  const guard=ctx.render.sun.castShadow?ctx.render.shadowHalf*1.5+16:10;
  for(const pack of batches)pack(frustum,last,guard,ctx.quality.key==='low'?58:88);
 };
}
