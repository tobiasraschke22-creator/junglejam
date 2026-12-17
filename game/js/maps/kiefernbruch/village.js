import {houseDetails} from './houses.js';
import {walls} from '../../app/land.js';
import { landmarks } from './landmarks.js';
import * as T from 'three';
import { mulberry32 } from '../../core/noise.js';
import { batch } from './kit.js';

export function buildExtras(ctx){
 const group=new T.Group(),{put,finish,begin,end,own,attach}=batch(ctx,group),rnd=mulberry32(391),keepOut=[];
 const profiles=[];
 const ground=(x,z)=>ctx.physics.heightAt(x,z);
 const solid=(x,y,z,w,h,d)=>own(ctx.physics.addBox(x,y,z,w/2,h/2,d/2,0,{static:true,material:'stone'}));
 const box=(...args)=>put('box',...args);
 const land=ctx.settings.operation>=3?ctx.settings.land:null;
 for(const id of land?.fallen||[]){
  const [x,z]=walls[id];
  for(let n=0;n<18;n++){
   const a=x+(n-9)*.26,b=z+Math.sin(n*17)*.49;
   put('stone',0x998e7c,a,ground(a,b)+.025,b,.31,.13,.38,n*.86,.12);
  }
 }
 function cottage(x,z,id){
  const y=ground(x,z),side=-Math.sign(x),front=x+side*3.51;
  const building=begin('cottage',x,y,z,1280);
  const wall=[0xca9b78,0xc0ad8e,0x985442,0xddd0ac,0x833f36][id%5],roof=[0xa04d34,0x844636,0x674638][id%3];
  profiles.push({x,y,z,w:7,d:10,h:5.8});keepOut.push({x,z,r:7});
  // Open on both sides. Collision and visible walls share the same dimensions.
  const part=(kind,c,dx,dy,dz,w,h,d)=>{
   put(kind,c,x+dx,y+dy,z+dz,w,h,d);
   solid(x+dx,y+dy,z+dz,w,h,d);
  };
  for(const s of [-1,1]){
   part('brick',wall,0,1.59,4.87*s,6.52,4.4,.26);
   for(const a of [-1,1]){
    // Rear infill between the doorpost and the shelf, clear of the counter.
    if(s===-side){
     (ctx.wallPanels??=[]).push({building,x:x+s*3.38,y:y-.61,z:z+a*2.39,d:.24,h:3.26,w:2.54});
     part('brick',wall,s*3.38,3.225,a*2.39,.24,1.15,2.54);
     part('brick',wall,s*3.38,1.59,a*4.33,.24,4.4,1.34);
     box(0x443325,x+s*3.39,y+1.32,z+a*1.11,.31,2.7,.12);
     continue;
    }
    part(id===4?'box':'brick',wall,3.38*s,1.6,3.06*a,.24,4.4,3.88);
    put('stone',0x82786a,x+3.38*s,y+.04,z+3.06*a,.32,.82,3.88);
    box(0x443325,x+s*3.39,y+1.32,z+a*1.11,.31,2.7,.12);
   }
   part('box',0x654537,s*3.38,3.22,0,.24,1.16,2.24);
  }
  part('box',0x63503c,0,3.72,0,6.6,.15,9.8);
  // Flush boards, no raised collision at the doorway.
  for(let n=0;n<27;n++)box([0x856644,0x765437,0x805d40,0x8e704f][(id+n)%4],x,y+.01,z-4.68+n*.36,6.91,.042,.352);
  for(const s of [-1,1]){
   box(0x483a2b,x+s*3.23,y+2.86,z,.1,.13,9.52);
   box(0x43332a,x,y+3.46,z+s*2.7,6.64,.26,.24);
  }
  houseDetails({id,x,y,z,side,put,low:ctx.quality.key==='low'});
  const shop=id===2;
  for(const a of [-1,1]){
   part('box',0x604630,0,1.03,a*4.29,4.8,2.06,.59);
   for(let j=0;j<4;j++){
    box(0xb4986c,x,y+.48*j+.27,z+a*3.94,4.86,.075,.29);
    for(let n=0;n<6;n++)if((j+n+id)%3===0)box([0xb4a175,0x765741,0x677965][n%3],x-2+n*.72,y+.48*j+.47,z+a*3.92,.31,.32,.24);
   }
  }
  part('box',shop?0x4f756b:0x694e37,0,.48,2.57,shop?4:2.1,.96,.78);
  box(0xc3aa82,x,y+1,z+2.57,shop?4.1:2.2,.09,.86);
  // Everything on the existing counter stays within its collision footprint.
  if(shop){
   const till=(c,dx,h,dz,w,b,t)=>box(c,x+dx,y+1.05+h,z+2.57+dz,w,b,t);
   till(0x413e35,-1,.075,0,.79,.15,.57);
   till(0xa6a389,-1,.25,.06,.71,.26,.4);
   till(0x293d39,-1,.41,.09,.59,.13,.22);
   for(let j=0;j<4;j++)till(0xe4c889,-1.18+j*.12,.415,-.025,.071,.074,.02);
   for(let i=0;i<15;i++)till(i%5?0xd9c699:0x9d4733,-1.25+i%5*.12,.168,-.28+Math.floor(i/5)*.064,.081,.05,.05);
   till(0xa45239,.91,.095,0,.49,.19,.38);
   till(0x827668,.91,.22,0,.15,.14,.15);
   till(0xbab9a6,.91,.3,0,.68,.054,.43);
   for(let n=0;n<6;n++)till(0xe2d6af,.05+n*.027,.01+n*.009,0,.31,.009,.21);
  }else{
   box(0x554435,x,y+1.24,z+2.57,.58,.38,.28);
   box(0xc5ac78,x,y+1.24,z+2.42,.51,.31,.031);
   for(let j=0;j<6;j++)box(0x5b4c37,x-.19+j*.044,y+1.25,z+2.39,.018,.22,.022);
   box(0x302a22,x+.16,y+1.19,z+2.38,.074,.071,.04);
   box([0x456456,0x71463d,0x536270][id%3],x-.55,y+.58,z-2.61,1.31,.13,1.13);
  }
  if(shop){
   for(let j=0;j<12;j++)box(j%3?0x806344:0x907453,x-2.97+j*.54,y+.033,z,.532,.035,7.53);
   box(0x59432b,x,y+.55,z+2.165,4.05,.11,.053);
   for(let j=0;j<16;j++)box(0x736047,x-1.89+j*.25,y+.46,z+2.154,.037,.89,.033);
   for(const a of [-1,1]){
    box(0x775135,x+1.58,y+1.15,z+2.57+a*.27,.73,.19,.048);
    box(0x775135,x+1.58+a*.35,y+1.15,z+2.57,.055,.19,.53);
   }
  }
  if(id===3){
   // A desk replaces the bed without extending its collision footprint.
   part('box',0x846448,-1,.49,-2.61,2.3,.98,1.11);
   box(0xdac6a0,x-.88,y+1.013,z-2.61,.71,.033,.46,.21);
  }else if(!shop){
   part('box',0x566044,-1,.27,-2.61,2.3,.54,1.11);
   box(0xb3a282,x-1.77,y+.62,z-2.61,.64,.19,1);
   box(0x8e5842,x+.93,y+.052,z,2.7,.042,1.64);
  }
  for(let j=0;j<12;j++)box(0x655441,x,y+3.89+j*.18,z,7-j*.56,.19,9.95);
  for(const s of [-1,1]){
   if([1,6,8].includes(id)&&s===side){
    for(const a of [-1,1])put('tile',roof,x+s*1.93,y+4.81,z+a*3.43,4.72,.23,3.98,0,0,-s*.55);
    for(let n=-2;n<=2;n++)box(0x443928,x+s*1.93,y+4.79,z+n*.64,4.63,.19,.13,0,0,-s*.55);
    put('tile',0x835240,x+s*2.7,y+4.22,z+.82,2.52,.17,1.3,0,.26,-s*.73);
   }else {
    // Separate roof bays are individual collapse pieces, with the same
    // overall profile and nearly seamless edges.
    for(const n of [-1,0,1])put('tile',roof,x+s*1.93,y+4.81,z+n*3.615,4.72,.23,3.62,0,0,-s*.55);
   }
   if(ctx.quality.key!=='low'){
    for(let n=0;n<7;n++){
     const a=(n-3)*.65;
     box(0x653f33,x+s*(2.02+a*.852),y+4.93-a*.523,z,.064,.053,10.8,0,0,-s*.55);
    }
    for(let n=0;n<17;n++){
     const dz=Math.sin(n*17+id)*4.77;
     put('ivy',n%2?0x686438:0x48532d,x+s*3.59,y+3.26+.23*Math.cos(n),z+dz,.17,.31,.72,n*.12);
    }
   }
   box(0x413b32,x+s*3.84,y+3.53,z,.18,.23,10.9);
   for(const a of [-3.35,-1.62,1.62,3.35]){
    if(s===-side){ if(rnd()<.48)rnd(); continue; } // preserve scenery seed
    const f=x+s*3.52;
    box(0xc8bc9e,f,y+1.88,z+a,.09,1.66,1.21);
    box(0x253034,f+s*.055,y+1.88,z+a,.06,1.48,1.04);
    box(0xbbae94,f+s*.099,y+1.88,z+a,.05,1.48,.06);
    box(0xbbae94,f+s*.1,y+2.09,z+a,.05,.07,1.1);
    // Recessed lintel, projecting sill and mismatched timber shutters.
    box(0x736556,f+s*.1,y+1.01,z+a,.34,.105,1.43);
    box(0x574637,f+s*.07,y+2.76,z+a,.19,.12,1.42);
    if(id!==4&&(id+Math.floor(a))%2===0){
     const shade=[0x3e5548,0x684d39,0x536061][id%3];
     for(const k of [-1,1]){
      const zz=z+a+k*.77;
      box(shade,f+s*.08,y+1.86,zz,.11,1.54,.35);
      for(const h of [1.32,2.4])box(0x382f28,f+s*.15,y+h,zz,.055,.07,.37);
     }
    }
    if(rnd()<.48)box(0x705238,f+s*.14,y+1.7,z+a,.08,.23,1.43,0,rnd()-.5);
    if(id===4)for(const k of [-1,1])box(0x28583b,f+s*.09,y+1.88,z+a+k*.78,.12,1.58,.42);
   }
   for(const a of [-2,0,2]){
    box(0x49382a,x+a,y+1.94,z+s*5.02,1.17,1.52,.07);
    box(0xbbab89,x+a,y+1.94,z+s*5.08,.06,1.52,.08);
    box(0xbbab89,x+a,y+1.94,z+s*5.08,1.17,.06,.08);
   }
  }
  for(const s of [-1,1]){
   box(0x43403b,x+s*3.86,y+3.46,z,.19,.16,10.96);
   box(0x514b43,x+s*3.63,y+1.74,z+s*4.77,.14,3.54,.14);
   for(let j=-4;j<=4;j++)box(0x443329,x+s*3.67,y+3.42,z+j,.52,.16,.13,0,0,-s*.35);
   box(0x342d24,x,y+4.59,z+s*5.04,1.31,1.02,.1);
   for(let j=0;j<5;j++)box(0x806950,x,y+4.16+j*.19,z+s*5.11,1.28,.092,.13,.28);
  }
  box(0x733727,x,y+6.11,z,.34,.18,11);
  // Household objects live in the furniture batch and leave the centre aisle free.
  for(let j=0;j<5;j++)box([0x705038,0x36554b,0x904933][j%3],x-.8+j*.14,y+1.24,z+2.62,.12,.38,.26,0,0,j===4?-.16:0);
  box(0x544235,x+2.42,y+2.06,z-4.68,.9,.72,.07);
  box(0xb9a881,x+2.42,y+2.06,z-4.63,.74,.56,.035);
  put('brick',0x9a5843,x+1.4,y+5.61,z+2,.84,2.52,.86);
  box(0x493c34,x+1.4,y+6.85,z+2,1,.22,1);
  for(let j=0;j<5;j++){
   const a=(j%2?1:-1)*(2.38+rnd()*1.83),h=2+rnd()*3;
   for(let b=.22;b<Math.min(h,3.8);b+=.39){
    const w=1.86-b*.29;
    put('vine',0xc8cdab,front+side*(.21+.025*j+.007*b),y+b,z+a+Math.sin(b*2)*.24,w,1.12,1,side*1.57,0,.33*Math.cos(b));
   }
  }
  for(let j=0;j<24;j++){
   const f=rnd()*3.5;
   put('vine',0xccc588,x+side*f,y+6.19-f*.613+j*.002,z+rnd()*9-4.5,1.28,1.5,1,side*1.571,-1.02,0);
  }
  // Keep the doorway and centre aisle free for both approaches.
  if(ctx.quality.key!=='low'){
   const rear=x-side*2.85;
   if(id%3===0){
    for(let n=0;n<3;n++)box(0x865635,rear,y+1.12+n*.34,z+3.1,.4,.045,1.58);
    for(let n=0;n<7;n++)box(n%2?0x424b39:0x9a5d40,rear,y+1.26,z+2.6+n*.14,.25,.23,.105);
   }else if(id%3===1){
    box(0xe4dab9,rear,y+1.7,z-3.1,.045,.84,1.08);
    for(const k of [-1,1])box(0x573822,rear,y+1.7+k*.43,z-3.1,.06,.06,1.2);
   }else{
    for(const k of [-1,1])box(0x776747,rear,y+1.6,z+3.1+k*.59,.14,1.56,.24);
   }
  }
  end(); // the garden fence stands independently
  for(const s of [-1,1]){
   const fx=front+side*2.35;
   if(s===-1){
    for(let k=0;k<14;k++){
     const a=front+side*(.35+1.62*Math.abs(Math.sin(k*18.1+id))),b=z-1.6-k*.24;
     put('rush',k%3?0xb7b276:0x91aa58,a,ground(a,b)+.34,b,1.28,.85,1,k+id);
     if(k%2===0)put('ivy',id%2?0xa28559:0x657d33,a,y+.27,b,.51,.5,.5);
    }
    if(id%3===0){
     for(const a of [-1,1])box(0x514636,fx-side*.55,y+.28,z-3.3+a*.74,.36,.53,.15);
     box(0x92745b,fx-side*.55,y+.56,z-3.3,.51,.1,1.91);
     box(0x79614b,fx-side*.32,y+.88,z-3.3,.09,.38,1.91);
    }
   }
   if(land&&s===1&&(id===2||id===3)&&(land.phase>=2||land.wind===id-2)){
    for(let n=0;n<6;n++)box(0x69543c,fx+.17*Math.sin(n),y+.025,z+2+n*.4,.92,.055,.18,n*.29);
    continue;
   }
   for(let i=0;i<10;i++)if(rnd()>.21)box(0x69543c,fx,y+.51,z+s*(1.55+i*.37),.11,.8+.38*rnd(),.23,0,rnd()*.27-.13);
   box(0x534733,fx,y+.43,z+s*3.2,.15,.13,3.55);
   solid(fx,y+.42,z+s*3.2,.15,.85,3.55);
  }
 }
 [[-12,-26],[13,-24],[-14,-11],[13,-9],[-62,10],[13,11],[-12,25],[14,26],[28,-20],[-30,23]].forEach(([x,z],i)=>cottage(x,z,i));
 // Square stone bell tower above the west green.
 const x=-17,z=10,y=ground(x,z);
 profiles.push({x,y,z,w:12,d:7,h:8},{x:-10,y,z,w:5,d:5,h:16,tint:'#636251'});
 keepOut.push({x,z,r:10});
 begin('church',x,y,z,1800);
 put('stone',0xc4b49a,x,y+3,z,12,6.6,7);solid(x,y+3,z,12,6.6,7);
 for(const s of [-1,1]){
  put('tile',0x854633,x,y+7.4,z+1.9*s,13,.28,4.8,0,s*.57);
  for(const a of [-4,-1,2])box(0x283236,x+a,y+3.55,z+s*3.54,1.16,3.4,.15);
 }
 end();const towerBase=begin('bellTower',-10,y,z,1500);
 put('stone',0xcbbfa6,-10,y+3.1,z,5,6.8,5);solid(-10,y+3.1,z,5,6.8,5);
 box(0x37291e,-7.46,y+1.7,z,.16,3.5,2);
 end();
 towerBase.upper=begin('belfry',-10,y+6.5,z,850);
 ctx.structures.pop();towerBase.upper.base=towerBase;
 put('stone',0xcbbfa6,-10,y+9,z,5,5,5);solid(-10,y+9,z,5,5,5);
 for(const s of [-1,1]){
  box(0x25231d,-10+s*2.52,y+9.3,z,.12,2.44,1.36);
  box(0x25231d,-10,y+9.3,z+s*2.52,1.36,2.44,.12);
 }
 box(0x504638,-10,y+11.48,z,5.6,.4,5.6);put('spire',0x364946,-10,y+15.35,z,5.9,7.65,5.9);
 box(0x493e32,-10,y+19.7,z,.14,2,.14);box(0x493e32,-10,y+20,z,.14,.13,1.15);
 end();
 for(let i=0;i<680;i++){
  const a=rnd()*2-1,b=rnd()*68-34;
  if(rnd()<.2)continue;
  put('ivy',i%3?0x666230:0x736638,a*2.4,ground(a*2.4,b)+.015,b,.085,.055,.14,b);
 }
 // Weathered enamel village sign faces the north approach.
 const px=-3.6,pz=-36,gy=ground(px,pz);
 box(0x665c4e,px,gy+.84,pz,.095,1.68,.095);
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=256;
 const pen=canvas.getContext('2d');pen.fillStyle='#ccac4e';pen.fillRect(0,0,768,256);
 pen.lineWidth=12;pen.strokeStyle='#322e23';pen.strokeRect(17,17,734,222);
 pen.textAlign='center';pen.fillStyle='#25271f';pen.font='bold 92px sans-serif';pen.fillText('Kiefernbruch',384,137);
 pen.font='36px sans-serif';pen.fillText('Mark Brandenburg',384,196);
 for(let i=0;i<5200;i++){pen.fillStyle=i%2?'#ffffff33':'#47280044';pen.fillRect(rnd()*768,rnd()*256,2+rnd()*5,rnd()*4)}
 const signTex=new T.CanvasTexture(canvas);signTex.colorSpace=T.SRGBColorSpace;
 const sign=new T.Mesh(new T.BoxGeometry(2.42,.81,.065),new T.MeshLambertMaterial({map:signTex}));
 sign.position.set(px,gy+2,pz);sign.rotation.set(.03,-.25,-.075);group.add(sign);
 landmarks({begin,end,attach,ctx,group,ground,solid,box,put,keepOut});
 finish();ctx.scene.add(group);
 const haze=[];
 if(ctx.quality.key!=='low'){
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d'),m=g.createRadialGradient(64,64,0,64,64,63);
  m.addColorStop(0,'#fff');m.addColorStop(1,'#ffffff00');g.fillStyle=m;g.fillRect(0,0,128,128);
  const texture=new T.CanvasTexture(c);
  for(let i=0;i<26;i++){
   const x=rnd()*180-90,z=rnd()*170-85;
   const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,color:0xe6dcc0,depthWrite:false,transparent:true,opacity:.115}));
   sprite.scale.set(23+rnd()*22,3+rnd()*3,1);sprite.position.set(x,ground(x,z)+.72,z);
   haze.push({sprite,x});group.add(sprite);
  }
 }
 // One draw for a small camera-local layer of fluttering autumn leaves.
 const autumn=ctx.settings.map.endsWith('-herbst')&&ctx.quality.key!=='low';
 const leaves=autumn?new T.InstancedMesh(new T.PlaneGeometry(.14,.08),
   new T.MeshLambertMaterial({side:T.DoubleSide}),ctx.quality.key==='medium'?54:104):null;
 const pose=new T.Object3D();
 if(leaves){
  for(let i=0;i<leaves.count;i++)leaves.setColorAt(i,new T.Color([0xc47529,0xe6a43b,0x85451d][i%3]));
  leaves.frustumCulled=false;group.add(leaves);
 }
 function drift(t){
  if(!leaves)return;
  const cam=ctx.camera.position,wrap=v=>T.MathUtils.euclideanModulo(v+18,36)-18;
  for(let i=0;i<leaves.count;i++){
   const x=cam.x+wrap(17.37*i+t*.49-cam.x)+.62*Math.sin(i+t*1.4);
   const z=cam.z+wrap(13.13*i+t*.21-cam.z)+.41*Math.cos(i+t*.78);
   const h=10-((i*3.79+t*(.74+i%4*.13))%10);
   pose.position.set(x,ground(x,z)+h,z);pose.rotation.set(t*1.7+i,i+t,.61*Math.sin(t+i));
   const outside=Math.abs(x)>19||Math.abs(x)<6||Math.abs(z)>32;
   pose.scale.setScalar(outside?Math.min(1,h*4,(10-h)*2):0);
   pose.updateMatrix();leaves.setMatrixAt(i,pose.matrix);
  }
  leaves.instanceMatrix.needsUpdate=true;
 }
 // One draw for the whole flock. Animate only while crossing the clearing.
 const flock=ctx.quality.key==='low'?null:new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0x282620}),18);
 if(flock){flock.frustumCulled=false;group.add(flock)}
 const wing=new T.Object3D();
 function fly(t){
  if(!flock)return;
  const u=(t+3)%67;
  flock.visible=u<19;
  if(!flock.visible)return;
  for(let n=0;n<9;n++)for(const s of [-1,1]){
   const f=Math.sin(9*u+n)*.75;
   wing.position.set(-49+u*5-Math.abs(n-4)*2,12+Math.min(11,u*2)+Math.sin(n)+.2*f,-12+(n-4)*2+s*.26*Math.cos(f));
   wing.rotation.x=-s*f;wing.scale.set(.18,.044,.55);
   wing.updateMatrix();flock.setMatrixAt(2*n+(s+1)/2,wing.matrix);
  }
  flock.instanceMatrix.needsUpdate=true;
 }
 let time=0;
 return {keepOut,landmarks:profiles,update(dt){time+=dt;fly(time);drift(time);haze.forEach(({sprite,x},i)=>{sprite.position.x=x+Math.sin(time*.095+i)*5;sprite.material.opacity=.085+.043*Math.sin(i+time*.15)})}};
}
