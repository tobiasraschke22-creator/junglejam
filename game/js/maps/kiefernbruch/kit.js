import * as T from 'three';
import { mulberry32 } from '../../core/noise.js';

export function paint(style){
 const canvas=document.createElement('canvas'),g=canvas.getContext('2d'),rand=mulberry32(922);
 canvas.width=canvas.height=512;
 if(style==='vine'){
  for(let i=0;i<350;i++){
   const a=rand()*6.28,r=Math.sqrt(rand())*218;
   g.save();g.translate(256+Math.cos(a)*r,256+Math.sin(a)*r);g.rotate(rand()*1.8-.9);
   g.fillStyle=['#536935','#405229','#728d39','#93a955','#354628'][i%5];
   g.beginPath();g.moveTo(0,30);g.lineTo(-25,-8);g.lineTo(-16,-23);g.lineTo(0,-15);
   g.lineTo(18,-23);g.lineTo(26,-9);g.closePath();g.fill();
   g.strokeStyle='#c2ca7b88';g.lineWidth=2;g.beginPath();g.moveTo(0,-14);g.lineTo(0,21);g.stroke();g.restore();
  }
 }else if(style==='rush'){
  for(let i=0;i<140;i++){
   const x=75+rand()*360,h=60+rand()*445;
   g.fillStyle=['#7b803e','#a6a557','#c9a65a','#637739','#987e43'][i%5];
   g.beginPath();g.moveTo(x,512);g.lineTo(x+rand()*167-83,512-h);g.lineTo(x+5+rand()*11,512);g.fill();
  }
 }else if(style==='pine'||style==='fir'){
  const pine=style==='pine';
  for(let i=0;i<96;i++){
   const k=i/96,dir=i%2?1:-1,y=469-k*391;
   const width=(pine ? .14+.86*Math.sin(k*3.1)**.65:1-.97*k)*209*(.46+rand()*.65);
   const rise=pine?-60+rand()*55:10+rand()*34;
   const n=Math.ceil(width/3);
   g.strokeStyle='#594e42';g.lineWidth=4;
   g.beginPath();g.moveTo(256,y);g.lineTo(256+dir*width,y+rise);g.stroke();
   for(let j=0;j<n;j++){
    const u=j/n,x=256+dir*u*width,v=y+rise*u-9*Math.sin(u*3.14);
    const length=8+rand()*32;
    g.strokeStyle=['#849251','#3a5738','#59743d','#345437','#6f833e'][Math.floor(rand()*5)];
    for(let b=0;b<6;b++){
     g.lineWidth=1.2+rand()*3;g.beginPath();g.moveTo(x,v);
     g.lineTo(x+dir*rand()*24,v+length*(rand()-(pine ? .72:.38)));g.stroke();
    }
   }
  }
 }else{
  g.fillStyle='#bababa';g.fillRect(0,0,512,512);
  if(style==='brick'||style==='tile'||style==='stone'){
   const h=style==='brick'?16:32,w=style==='tile'?22:style==='stone'?36:54;
   for(let i=0;i<512/h;i++)for(let j=-1;j<512/w;j++){
    g.fillStyle='hsl(35 8% '+(48+rand()*44)+'%)';
    g.fillRect(j*w+(i%2)*w*.5,i*h,w-2,h-2);
   }
  }
  if(style==='bark'){
   for(let i=0;i<1600;i++){
    g.fillStyle='hsl(32 15% '+(23+rand()*59)+'%)';
    g.fillRect(rand()*512,rand()*512,3+rand()*15,8+rand()*50);
   }
  }
  for(let i=0;i<21000;i++){
   g.fillStyle=rand()<.52?'#24180826':'#ffffff21';
   g.fillRect(rand()*512,rand()*512,1+rand()*4,style==='bark'?rand()*31:rand()*5);
  }
 }
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
 if(style==='bark'){tex.wrapT=T.RepeatWrapping;tex.repeat.y=6}
 return tex;
}
export function batch(ctx,group){
 const lists=new Map(),tmp=new T.Object3D();
 function put(kind,color,x,y,z,w,h,d,yaw=0,tilt=0,roll=0){
  if(!lists.has(kind))lists.set(kind,[]);
  tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(tilt,yaw,roll,'YXZ');tmp.updateMatrix();
  lists.get(kind).push([tmp.matrix.clone(),new T.Color(color)]);
 }
 function finish(){
  let tris=0;
  for(const [kind,list] of lists){
   const foliage=['fir','pine','vine','rush'].includes(kind);
   const geo=kind==='wheel'?new T.CylinderGeometry(.5,.5,1,12):foliage?new T.PlaneGeometry():kind==='bark'?new T.CylinderGeometry(.28,.55,1,7):kind==='ivy'?new T.IcosahedronGeometry(.55,0):kind==='spire'?new T.ConeGeometry(.7,1,4,1,false,Math.PI/4):new T.BoxGeometry();
   const map=['vine','rush','pine','fir','bark','tile','brick','stone'].includes(kind)?paint(kind):null;
   const mat=new T.MeshLambertMaterial({map,side:foliage?T.DoubleSide:T.FrontSide,alphaTest:foliage ? .32:0});
   if(foliage&&kind!=='vine'&&ctx.quality.key!=='low'){
    const clock=ctx.canopyClock;
    const gust={get value(){return .8+.65*(ctx.operation?.rainTarget??ctx.weather?.intensity??0)}};
    mat.onBeforeCompile=shader=>{
     shader.uniforms.uForestTime=clock;
     shader.uniforms.uGust=gust;
     shader.vertexShader='uniform float uGust; uniform float uForestTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       vec3 root=instanceMatrix[3].xyz;
       float pulse=sin(dot(root.xz,vec2(.073,.112))-uForestTime*.82);
       float bend=(position.y+.5)*(.014*pulse+.008*sin(uForestTime*2.1+root.z));
       transformed.x+=bend*uGust;
     `);
    };
   }
   const mesh=new T.InstancedMesh(geo,mat,list.length);
   list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
   mesh.castShadow=!!ctx.quality.shadows&&kind!=='ivy';mesh.receiveShadow=!!ctx.quality.shadows;
   mesh.name='Kiefernbruch '+kind;group.add(mesh);
   tris+=list.length*(geo.index?.count||geo.attributes.position.count)/3;
  }
  return tris;
 }
 return {put,finish};
}
