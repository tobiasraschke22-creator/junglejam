import * as T from 'three';
import {batch} from '../kiefernbruch/kit.js';
export function buildExtras(ctx){
 const group=new T.Group(),{put,finish,begin,end,own,attach}=batch(ctx,group),keepOut=[];
 group.name='Eisenwald';
 const landmarks=[];
 const low=ctx.quality.key==='low';
 const steel=0x494c49,rust=0x94472a,glass=0x36454a;
 const box=(c,x,y,z,w,h,d,roll=0)=>put('box',c,x,2+y,z,w,h,d,0,0,roll);
 function block(kind,c,x,y,z,w,h,d){
  put(kind,c,x,2+y,z,w,h,d);
  own(ctx.physics.addBox(x,2+y,z,w/2,h/2,d/2,0,{static:true,material:kind==='brick'?'stone':'metal'}));
 }
 function sign(label,x,y,z,w){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=96;
  const g=canvas.getContext('2d');g.fillStyle='#653a2b';g.fillRect(0,0,768,96);
  g.fillStyle='#f0daae';g.font='bold 59px sans-serif';g.textAlign='center';g.fillText(label,384,69,736);
  for(let n=0;n<460;n++){
   g.fillStyle=n%3?'#462d2144':'#e0cba644';
   g.fillRect((n*137)%768,(n*61)%95,1+n%6,1+n%3);
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,w/8),new T.MeshLambertMaterial({map:tex}));
  mesh.position.set(x,2+y,z);mesh.rotation.y=Math.PI;group.add(mesh);attach(mesh);
 }
 for(let x=-54;x<=54;x+=9)keepOut.push({x,z:0,r:6});
 for(let x=-34;x<=42;x+=12)for(let z=-36;z<=36;z+=12)keepOut.push({x,z,r:10});
 // Overhead heat pipes and drooping telephone cables clear the walking routes.
 function pipe(x,y,z,X,Y,Z,r,c){
  const v=new T.Vector3(X-x,Y-y,Z-z);
  const a=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize()),'YXZ');
  put('wheel',c,(x+X)/2,2+(y+Y)/2,(z+Z)/2,r,v.length(),r,a.y,a.x,a.z);
 }
 for(let n=0;n<2;n++){
  const z=-28.3+n*.51,y=4.2+n*.26;
  pipe(-19,y,z,11,y,z,.39,rust);
  pipe(-19,y,z,-19,.12,z,.39,rust);
  for(let j=0;j<10;j++)pipe(-19+3*j,y,z,-18.89+3*j,y,z,.49,steel);
 }
 for(const x of [-19,-8,8]){
  block('box',steel,x,2,-28,.24,4,.24);
  box(steel,x,3.98,-28,.42,.18,2);
 }
 if(!low)for(let k=0;k<2;k++){
  const y=n=>9-2.7*Math.sin(n*Math.PI/12)+k*.38;
  for(let n=0;n<12;n++)pipe(-25+n*3,y(n),-18-n,-22+n*3,y(n+1),-19-n,.046,0x211c18);
 }
 // Open workshops with missing roof bays and clerestory panes.
 function hall(x,z,ruin){
  const building=begin('hall',x,2,z,1900);
  landmarks.push({x,y:2,z,w:15,d:20,h:7});
  for(const s of [-1,1]){
   for(const k of [-1,1]){
    block('brick',0xb36249,x+s*4.8,3,z+k*10,5.6,6,.45);
    // Replace the lower bay between two steel columns.
    (ctx.wallPanels??=[]).push({building,x:x+s*7.4,y:2,z:z+k*7.1,d:.45,h:2.7,w:3.8});
    block('brick',0x9a5341,x+s*7.4,2.1,z+k*3.6,.45,4.2,3.2);
    block('brick',0x9a5341,x+s*7.4,2.1,z+k*9.5,.45,4.2,1);
    block('brick',0x9a5341,x+s*7.4,3.45,z+k*7.1,.45,1.5,3.8);
    for(let n=0;n<3;n++){
     const a=x+s*(3+n*1.6),b=z+k*10.25;
     box(0x161b18,a,3.7,b,1.36,2.1,.07);
     box(0xb69b77,a,2.64,b,1.56,.14,.41);
     box(steel,a,3.7,b+k*.055,.057,2.1,.05);
     for(const j of [-1,0,1])for(const m of [-1,1]){
      const broken=(n*5+j+m+k+s+10)%5===0;
      if(!broken)box(j>0?0x687777:glass,a+m*.335,3.7+j*.68,b+k*.06,.59,.63,.033);
      else if(!low)box(0x899793,a+m*.335,3.57+j*.68,b+k*.07,.43,.13,.024,.36*m);
     }
    }
    if(!low)for(let n=0;n<5;n++)put('vine',0x96a549,x+s*(7-.26*n),4.49-.74*n,z+k*10.51,1.61,2.3,1,0,0,n*.17);
   }
   for(let j=-2;j<=2;j++){
    box(steel,x+s*7,3,z+j*4.75,.28,6,.3);
    box(steel,x+s*3.6,6.74,z+j*4.75,7.63,.24,.28,-s*.24);
    if(!ruin||j===-2||j===1)put('tile',0x736254,x+s*3.65,6.91,z+j*4.75,7.72,.16,4.72,0,0,-s*.24);
   }
   box(steel,x,5.71,z+s*10,4.4,.6,.54);
   block('box',0x5d7468,x+s*4.4,1,z+3*s,2.2,2,3);
  }
  for(const s of [-1,1]){
   const u=x+s*4.4,v=z+3*s;
   box(steel,u,2.06,v,2.32,.19,3.06);
   box(0x813926,u,2.45,v+.73,1.51,.79,.69);
   put('wheel',steel,u,2.57,v+.29,.61,.32,.61,0,1.571);
   for(let j=0;j<5;j++)box(0x292a21,u, .3+j*.32,v-s*1.52,1.94,.04,.05);
   box(steel,x+s*6.86,1.12,z-3.5,1.08,.14,2.7);
   for(const a of [-1,1])block('box',steel,x+s*6.86,.55,z-3.5+a*1.1,.81,1.1,.1);
   if(!low)for(let j=0;j<7;j++)box(j%2?rust:0x867355,x+s*6.76,1.33,z-4.55+j*.35,.39,.29,.26,.05*j);
  }
  sign(ruin?'HALLE  II':'VEB  EISENWALD',x,5.3,z-10.54,8);end();
 }
 hall(-16,-16,false);hall(11,17,true);
 // Abandoned service vans. Solid chassis, faded glazing and inset wheels.
 for(const [x,z,c] of [[-11,-32,0x7d967d],[17,33,0xa07a46]]){
  landmarks.push({x,y:2,z,w:2,d:4.5,h:2.4});
  block('box',c,x,.88,z,2.07,1.12,4.45);
  box(c,x,1.78,z+.47,1.99,1.12,3.37);
  box(0xc3bb93,x,2.38,z+.46,2.07,.15,3.48);
  box(glass,x,1.78,z-1.23,1.8,.8,.06);
  box(steel,x,.54,z-2.27,2.18,.21,.23);
  for(const a of [-1,1]){
   box(0xd8bc80,x+a*.71,.94,z-2.24,.39,.26,.08);
   box(glass,x+a*1.01,1.78,z-.52,.05,.79,1.14);
   for(const k of [-1,1])put('wheel',0x262625,x+a*1.03,2.42,z+k*1.45,.84,.21,.84,0,0,1.57);
   put('vine',0x778749,x+a*1.17,2.84,z+1,2.32,1.88,1,1.57);
  }
 }
 for(let j=0;j<(low?170:510);j++){
  const x=52*Math.sin(j*137.1),z=(j%2?1:-1)*(1.26+Math.abs(Math.sin(j*72.4))*3.8);
  if(x>23&&x<45||Math.abs(x)<4)continue;
  const h=.29+.58*Math.abs(Math.sin(x*.32));
  put('rush',j%3?0xb7af76:0x8a9753,x,2+h*.39,z,h*1.68,h,1,j*.82);
 }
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
 landmarks.push({x:-32,z:23,h:24,y:2,w:14,d:14,tint:'#817764'});
 begin('coolingTower',-32,2,23,2400);attach(tower);
 tower.position.set(-32,2,23);group.add(tower);own(ctx.physics.addCylinder(-32,23,2,26,7.7,{static:true,material:'stone'}));end();
 for(const x of [-36,-29,12]){
  const z=x>0?-32:-28;
  const base=begin('block',x,2,z,1500);
  for(let j=0;j<2;j++){
   if(j){
    base.upper=begin('upper',x,5.6,z,800);
    // Append upper levels after the forest later, preserving tree IDs.
    ctx.structures.pop();
    base.upper.base=base;
    box(steel,x,7.28,z,6.6,.24,8.6);
   }
   const y=j*3.6;
   // Separate load paths and floor slab instead of a single solid cuboid.
   for(const side of [-1,1]){
    block('brick',0xb58a6c,x,y+1.71,z+side*3.8,6,3.42,.4);
    block('brick',0xb58a6c,x+side*2.8,y+1.71,z,.4,3.42,7.2);
    for(let n=-1;n<=1;n++)
     box(glass,x+n*1.7,y+1.82,z+side*4.04,1.1,1.68,.09);
   }
   block('brick',0x877666,x,y+3.51,z,6,.18,8);
   end();
  }
 }
 for(let i=0;i<2;i++){
  const x=-25-i*4;
  begin('stack',x,2,-18,1100);
  landmarks.push({x,y:2,z:-18,w:2.8,d:2.8,h:26});
  put('bark',rust,x,15,-18,3.1,26,3.1);
  own(ctx.physics.addCylinder(x,-18,2,28,1.51,{static:true,material:'stone'}));
  for(let j=0;j<3;j++)put('wheel',0xe8dbc4,x,22+j*2,-18,2.27-j*.11,.93,2.27);end();
 }
 finish();ctx.scene.add(group);return {keepOut,landmarks,update(){}};
}
