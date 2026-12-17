import * as T from 'three';
import { mulberry32 } from '../../core/noise.js';
import { batch } from './kit.js';
import { trail,pond } from './index.js';

export function buildVegetation(ctx,terrain,mat,bark,keep){
 const group=new T.Group(),{put,finish}=batch(ctx,group),rnd=mulberry32(42269),low=ctx.quality.key==='low';
 const fall=ctx.settings.map==='eisenwald'||ctx.settings.map.endsWith('-herbst');
 const details=mulberry32(1177);
 const stands=[];
 const stats={trees:0,palms:0,banana:0,fern:0,bush:0,tuft:0,rock:0,log:0};
 const ground=(x,z)=>ctx.physics.heightAt(x,z);
 const clear=(x,z)=>trail(x,z)>3.7&&pond(x,z)>1.43&&!(Math.abs(x)<8&&Math.abs(z)<35)&&Math.hypot(x,Math.abs(z)-94)>14&&!keep.some(a=>Math.hypot(x-a.x,z-a.z)<a.r+1);
 for(let i=-116;i<117;i+=5)for(let j=-116;j<117;j+=5){
  const x=i+rnd()*3.9,z=j+rnd()*3.9;
  if(!clear(x,z)||rnd()<(Math.abs(x)<26&&Math.abs(z)<40 ? .83:.19))continue;
  const y=ground(x,z),pine=rnd()<.64,h=pine?13+rnd()*10:6+rnd()*11;
  const w=(pine?6:4.3)+rnd()*3.6,r=.17+h*.007,l=h*(pine ? .49:.86),yaw=rnd()*3.14;
  put('bark',pine?0xb58a67:0x856f60,x,y+h*.45-.3,z,r*2,h*.9+.6,r*2,yaw);
  ctx.physics.addCylinder(x,z,y-.5,y+h*.89,r,{static:true,material:'wood'});
  const color=rnd()<.45?(pine?0xc2ce9f:0x9db99b):(pine?0xffefbf:0xc2d7b6);
  for(let n=0;n<(low?2:3);n++)put(pine?'pine':'fir',color,x,y+h-l*.5,z,w,l,1,yaw+n*Math.PI/(low?2:3),.12);
  // Three radial boughs give the upper canopy depth when viewed from above.
  if(!low)for(let k=0;k<3;k++){
   const a=yaw+k*2.094,offset=w*(pine ? .19:.14)*(1+.29*Math.sin(x+k*z));
   put(pine?'pine':'fir',color,x+Math.sin(a)*offset,y+h-l*(.26+k*.19),z+Math.cos(a)*offset,
       w*(pine ? .69:.53),w*.5,1,a,.52+k*.11);
  }
  if(!low){
   // Whorls, asymmetric side branches and a darkened root flare.
   put('bark',0x674832,x,y+.52,z,r*2.85,1.38,r*2.85,yaw);
   const branches=2+Math.floor(details()*3);
   for(let k=0;k<branches;k++){
    const a=yaw+k*2.4,reach=.45+details()*.92,base=y+h-l*(.66+details()*.38);
    put('bark',0x725440,x+Math.sin(a)*reach*.5,base,z+Math.cos(a)*reach*.5,.109,reach*1.18,.109,a,1.11);
    if(k%2===0)put('fir',color,x+Math.sin(a)*reach,base+.43,z+Math.cos(a)*reach,1.8+details(),1.7,1,a,.65);
   }
   if(details()<.26)for(let k=0;k<4;k++){
    const a=yaw+k*1.57,xx=x+Math.sin(a)*.74,zz=z+Math.cos(a)*.74;
    put('vine',fall?0xe5a344:0x9eae61,xx,ground(xx,zz)+.22,zz,.92,.79,1,a,-.74);
   }
  }
  if(!low&&Math.abs(x)<67&&Math.abs(z)<71&&i%3!==0){
   const tilt=.17*Math.sin(z*1.3);
   for(let k=0;k<2;k++){
    const a=yaw+k*2.7,rr=w*(.21+.047*Math.sin(z));
    put(pine?'pine':'fir',color,x+Math.sin(a)*rr,y+h-l*(.37+k*.32),z+Math.cos(a)*rr,w*.57,l*.55,1,a+.9,.28,tilt);
   }
  }
  stands.push({x,y,z,h,w,pine,tree:true});stats.trees++;
 }
 for(let i=0;i<(low?1000:2400);i++){
  const x=rnd()*190-95,z=rnd()*190-95;
  if(!clear(x,z))continue;
  const y=ground(x,z),h=.5+rnd()*2.2;
  for(let n=0;n<2;n++)put('fir',fall&&i%3===0?0xff8437:i%5?0xcad179:0xffbc60,x,y+h*.47,z,h*1.1,h,1,n*1.57+i);
  stats.bush++;
 }
 for(let i=0;i<220;i++){
  const a=rnd()*6.28,r=.68+rnd()*.16,x=34+11*r*Math.cos(a),z=18+13*r*Math.sin(a),y=ground(x,z);
  for(let j=0;j<2;j++)put('rush',0xfff8d3,x,y+.74,z,1.35,1.85,1,a+j*1.57);
  put('box',i%2?0xb89c53:0x767936,x,y+.55,z,.036,1.3,.04,a,.2);
 }
 for(let i=0;i<(low?460:1100);i++){
  const s=i%2?1:-1,z=rnd()*77-38,x=s*(2.5+rnd()*5.6),h=.22+rnd()*.69;
  if(Math.abs(z)<2||Math.abs(x)<3&&Math.abs(z)<12)continue;
  put('rush',i%3?0xffefbf:0xd9e1a3,x,ground(x,z)+h*.42,z,1.12,h,1,i*2.39);
 }
 if(fall){
  for(let i=0;i<(low?1000:3300);i++){
   const x=rnd()*114-57,z=rnd()*106-53;
   if(trail(x,z)<6)put('ivy',[0xad5a1d,0xc58428,0x914029][i%3],x,ground(x,z)+.043,z,.29,.03,.18,i);
  }
 }
 const litter=mulberry32(191);
 for(let i=0;i<(low?140:560);i++){
  const x=litter()*144-72,z=litter()*144-72;
  if(!clear(x,z))continue;
  const y=ground(x,z);
  if(i%6===0){
   const a=i*2.39;
   put('bark',0x60442e,x,y+.13,z,.31,2.4,.31,a,1.56);
   for(let k=0;k<4;k++){
    const u=x+.3*Math.cos(k),v=z+.35*Math.sin(k),g=ground(u,v);
    put('bark',0xe8cda2,u,g+.09,v,.056,.18,.056);
    put('ivy',0xb56a37,u,g+.18,v,.19,.12,.19);
   }
  }else for(let k=0;k<5;k++){
   const u=x+litter()*1.8,v=z+litter()*1.8;
   put('ivy',k%2?0x967649:0x695233,u,ground(u,v)+.021,v,.32,.034,.081,k+i);
  }
 }
 group.name='vegetation';ctx.scene.add(group);
 return {group,stands,stats,tris:finish(),trees:[],palms:[],plants:[],blobs:[],meshOf:new Map()};
}
