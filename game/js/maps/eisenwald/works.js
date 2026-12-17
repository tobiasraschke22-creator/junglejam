import * as T from 'three';
import {batch} from '../kiefernbruch/kit.js';
export function buildExtras(ctx){
 const group=new T.Group(),{put,finish}=batch(ctx,group),keepOut=[];
 group.name='Eisenwald';
 const steel=0x494c49,rust=0x94472a,glass=0x36454a;
 const box=(c,x,y,z,w,h,d,roll=0)=>put('box',c,x,2+y,z,w,h,d,0,0,roll);
 function block(kind,c,x,y,z,w,h,d){
  put(kind,c,x,2+y,z,w,h,d);
  ctx.physics.addBox(x,2+y,z,w/2,h/2,d/2,0,{static:true,material:kind==='brick'?'stone':'metal'});
 }
 function sign(label,x,y,z,w){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=96;
  const g=canvas.getContext('2d');g.fillStyle='#653a2b';g.fillRect(0,0,768,96);
  g.fillStyle='#f0daae';g.font='bold 59px sans-serif';g.textAlign='center';g.fillText(label,384,69,736);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,w/8),new T.MeshLambertMaterial({map:tex}));
  mesh.position.set(x,2+y,z);mesh.rotation.y=Math.PI;group.add(mesh);
 }
 for(let x=-54;x<=54;x+=9)keepOut.push({x,z:0,r:6});
 for(let x=-34;x<=42;x+=12)for(let z=-36;z<=36;z+=12)keepOut.push({x,z,r:10});
 // Open workshops with missing roof bays and clerestory panes.
 function hall(x,z,ruin){
  for(const s of [-1,1]){
   for(const k of [-1,1]){
    block('brick',0xb36249,x+s*4.8,3,z+k*10,5.6,6,.45);
    block('brick',0x9a5341,x+s*7.4,2.1,z+k*6, .45,4.2,8);
    for(let n=0;n<3;n++)box(glass,x+s*(3+n*1.6),3.7,z+k*10.25,1.31,2,.07);
   }
   for(let j=-2;j<=2;j++){
    box(steel,x+s*7,3,z+j*4.75,.28,6,.3);
    box(steel,x+s*3.6,6.74,z+j*4.75,7.63,.24,.28,-s*.24);
    if(!ruin||j===-2||j===1)put('tile',0x736254,x+s*3.65,6.91,z+j*4.75,7.72,.16,4.72,0,0,-s*.24);
   }
   box(steel,x,5.71,z+s*10,4.4,.6,.54);
   block('box',0x5d7468,x+s*4.4,1,z+3*s,2.2,2,3);
  }
  sign(ruin?'HALLE  II':'VEB  EISENWALD',x,5.3,z-10.54,8);
 }
 hall(-16,-16,false);hall(11,17,true);
 for(let n=-59;n<=59;n++)box(0x5b483a,n,.025,0,.26,.07,2.5);
 for(const s of [-1,1]){
  box(steel,0,.1,s*.79,119,.105,.119);
  box(steel,34,.21,s*2.15,18,.36,.19);
  for(let n=0;n<6;n++){
   box(rust,26.5+n*3,1.8,s*2.15,4.26,.17,.15,n%2?-.79:.79);
  }
  box(steel,34,3.32,s*2.15,18,.21,.23);
  const wagon=s<0?0x974930:0x506961;
  block('box',wagon,-35,1.86,s*3.8,10,2.12,2.76);
  box(0x282b29,-35,.72,s*3.8,10.48,.29,2.82);
  box(0x69716c,-35,2.98,s*3.8,10.22,.19,2.96);
  for(const k of [-1,1]){
   const end=-35+5.04*k;
   for(let n=-2;n<=2;n++)box(steel,end,1.87,s*3.8+n*.61,.12,2.11,.073);
   for(let n=0;n<6;n++)box(0x342e28,end,1+n*.34,s*3.8,.07,.041,2.72);
   for(const a of [-1,1]){
    box(steel,end+k*.19,.73,s*3.8+a*.86,.47,.3,.36);
    put('wheel',0x24211c,-35+3.45*k,.47,s*3.8+a*.99,.88,.19,.88,0,1.57);
    box(steel,-35,1.93,s*3.8+a*1.41,10,.12,.09);
    for(let n=-4;n<=4;n++)box(steel,-35+n,1.86,s*3.8+a*1.42,.09,2.16,.11);
   }
   box(0xd0c196,end+.087*k,2.31,s*3.8,.04,.32,.82);
   for(let n=0;n<3;n++)box(steel,end+.12*k,2.24+n*.074,s*3.8,.05,.033,.46+n*.075);
  }
  for(const a of [-1,1])box(rust,-35,.092,s*3.8+a*.99,14,.12,.11);
  sign(s<0?'DR   21 50  156':'DR   23 50  041',-35,2.45,s*3.8-1.49,2.45);
  
  
 }
 // Cooling tower with a narrowing waist and open rim.
 const tower=new T.Mesh(new T.LatheGeometry([[8,0],[6,7],[4.3,17],[4.6,22],[5,24],[4.6,24],[4.2,22]].map(v=>new T.Vector2(...v)),24),new T.MeshLambertMaterial({color:0x988c75,side:T.DoubleSide}));
 tower.position.set(-32,2,23);group.add(tower);ctx.physics.addCylinder(-32,23,2,26,7.7,{static:true,material:'stone'});
 for(const x of [-36,-29,12]){
  const z=x>0?-32:-28;
  block('brick',0xb58a6c,x,3.6,z,6,7.2,8);
  box(steel,x,7.28,z,6.6,.24,8.6);
  for(let j=0;j<2;j++)for(let n=-1;n<=1;n++)for(const s of [-1,1])
   box(glass,x+n*1.7,1.94+j*3,z+s*4.04,1.1,1.68,.09);
 }
 for(let i=0;i<2;i++){
  const x=-25-i*4;
  put('bark',rust,x,15,-18,3.1,26,3.1);
  ctx.physics.addCylinder(x,-18,2,28,1.51,{static:true,material:'stone'});
  for(let j=0;j<3;j++)put('wheel',0xe8dbc4,x,22+j*2,-18,2.27-j*.11,.93,2.27);
 }
 finish();ctx.scene.add(group);return {keepOut,update(){}};
}
