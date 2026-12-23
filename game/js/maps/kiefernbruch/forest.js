import {forestVisibility} from './visibility.js';
import * as T from 'three';
import { mulberry32 } from '../../core/noise.js';
import { batch } from './kit.js';
import { trail,pond } from './index.js';

export function buildVegetation(ctx,terrain,mat,bark,keep){
 const group=new T.Group(),{put,finish,begin,end,own,select}=batch(ctx,group),rnd=mulberry32(42269),low=ctx.quality.key==='low';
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
  const stem=begin('conifer',x,y,z,320);
  stem.height=h;
  put('bark',pine?0xb58a67:0x856f60,x,y+h*.45-.3,z,r*2,h*.9+.6,r*2,yaw);
  own(ctx.physics.addCylinder(x,z,y-.5,y+h*.89,r,{static:true,material:'wood'}));
  const light=rnd()<.45;
  const color=pine?(light?0xb7bd9a:0xcacdaa):(light?0x9a9f74:0xbab88c);
  // A narrow inner crown and offset, upward growing leaders on pines.
  // Firs get a conical spine and a lower skirt of drooping branches.
  for(let n=0;n<2;n++)put(pine?'pine':'fir',color,x,y+h-l*.5,z,w*(pine ? .59:.77),l,1,yaw+n*Math.PI/2,.055);
  const levels=low?3:pine?6:8;
  // Break the uniform conical outline with a forked crown, without changing
  // the RNG stream used for colliders or the network IDs.
  if(!low&&pine&&i%3===0){
    for(const s of [-1,1])put('pine',color,x+s*w*.11,y+h-l*.23,z+s*.24,w*.38,l*.48,1,yaw+s*.9,.12,s*.22);
  }
  for(let k=0;k<levels;k++){
   const t=(k+.5)/levels,a=yaw+2.4*k;
   const radius=w*(pine ? .22+.06*Math.sin(t*4):.08+.21*t)*(.81+.31*details());
   const xx=Math.sin(a),zz=Math.cos(a);
   const length=l*(pine ? .34:.27)*(.76+.4*details());
   const base=y+h-l*(pine ? .18+.64*t:.1+.76*t);
   const rise=length*(pine ? .56:-.14);
   const span=Math.hypot(radius,rise);
   if(!low&&k%2===0)put('bark',0x684a34,x+xx*radius*.5,base+rise*.5,z+zz*radius*.5,.115,span,.115,a,Math.atan2(radius,rise));
   const width=w*(pine ? .53:.21+.35*t);
   put(pine?'pine':'fir',color,x+xx*radius,base+rise,z+zz*radius,width,length,1,a,.27+.42*details(),(details()-.5)*.51);
  }
  if(!low){
   put('bark',pine?0x9c775a:0x75624f,x,y+.3,z,r*2.7,1.2,r*2.7,yaw);
   const bare=Math.floor(details()*3)+1;
   for(let j=0;j<bare;j++){
    const a=yaw+j*2.4,reach=.35+.42*details();
    put('bark',0x624b3a,x+Math.sin(a)*reach*.5,y+h*.45+j*.39,z+Math.cos(a)*reach*.5,.088,reach*1.1,.088,a,1.15);
   }
   if(details()<.26)for(let k=0;k<4;k++){
    const a=yaw+k*1.57,xx=x+Math.sin(a)*.74,zz=z+Math.cos(a)*.74;
    put('vine',fall?0xe5a344:0x9eae61,xx,ground(xx,zz)+.22,zz,.92,.79,1,a,-.74);
   }
  }
  end();
  stands.push({x,y,z,h,w,pine,tree:true});stats.trees++;
 }
 // Indexed by world position so different quality levels share cleared ground.
 const patches=ctx.brush=new Map();
 function patch(x,z){
  const key=Math.floor(x/2)+128+(Math.floor(z/2)+128)*256;
  if(!patches.has(key))patches.set(key,{slots:[]});
  select(patches.get(key));
 }
 for(let i=0;i<(low?1000:2400);i++){
  const x=rnd()*190-95,z=rnd()*190-95;
  if(!clear(x,z))continue;
  patch(x,z);
  const pocket=.5+.25*Math.sin(x*.32+z*.13)+.25*Math.cos(z*.44);
  const y=ground(x,z),h=.36+rnd()*(.88+1.55*pocket);
  if(!low&&pocket>.74){
   for(let j=0;j<3;j++){
    const a=i+j*2.094;
    put('rush',0x9ba762,x+.29*Math.cos(a),y+.21,z+.29*Math.sin(a),.8,.72,1,a,.48);
   }
  }
  // Tall ones are young spruces, the rest shrubs (autumn tints only there).
  if(h>1.25)put('jung',i%4?0xf4e6c4:0xffe9ad,x,y-.05,z,h*.86,h*1.12,h*.86,i,.05*Math.sin(i),.05*Math.cos(i*1.7));
  else put('busch',fall&&i%3===0?0xffa65c:i%5?0xf6e2b4:0xffd980,x,y,z,h*1.35,h*.85,h*1.35,i,.06*Math.sin(i));
  stats.bush++;
 }
 for(let i=0;i<220;i++){
  const a=rnd()*6.28,r=.68+rnd()*.16,x=34+11*r*Math.cos(a),z=18+13*r*Math.sin(a),y=ground(x,z);
  patch(x,z);
  for(let j=0;j<2;j++)put('rush',0xfff8d3,x,y+.74,z,1.35,1.85,1,a+j*1.57);
  put('box',i%2?0xb89c53:0x767936,x,y+.55,z,.036,1.3,.04,a,.2);
 }
 for(let i=0;i<(low?460:1100);i++){
  const s=i%2?1:-1,z=rnd()*77-38,x=s*(2.5+rnd()*5.6),h=.22+rnd()*.69;
  if(Math.abs(z)<2||Math.abs(x)<3&&Math.abs(z)<12)continue;
  patch(x,z);
  put('rush',i%3?0xffefbf:0xd9e1a3,x,ground(x,z)+h*.42,z,1.12,h,1,i*2.39);
 }
 end();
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
 const tris=finish();
 ctx.render.prepareForest=forestVisibility(ctx,group);
 return {group,stands,stats,tris,trees:[],palms:[],plants:[],blobs:[],meshOf:new Map()};
}
