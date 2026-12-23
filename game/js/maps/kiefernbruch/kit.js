import * as T from 'three';
import { mulberry32 } from '../../core/noise.js';
import { UNDER, underGeometry, underTexture } from './undergrowth.js';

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
  // Sparse whorls leave sky between the crowns. Each twig forks and
  // carries small, differently lit sprays instead of a solid flat fan.
  g.lineCap='round';
  function stroke(x,y,u,v,c,r){
   g.strokeStyle=c;g.lineWidth=r;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  stroke(256,482,253,38,'#705437',6);
  const count=pine?10:17;
  for(let i=0;i<count;i++){
   const k=i/(count-1),y=462-418*k;
   const radius=pine?Math.pow(.08+.92*Math.sin(.28+k*2.83),.54):1.02-.98*k;
   for(const dir of [-1,1]){
    const len=(162+rand()*74)*radius,start=y+rand()*21-10;
    const rise=(pine?-48-rand()*54:18+rand()*34)*radius;
    const ox=256+dir*len;
    stroke(256,start,ox,start+rise,'#594e3a',3.3);
    for(let n=0;n<19;n++){
     const t=.09+.91*n/19,x=256+dir*len*t,v=start+t*rise;
     const span=(.4+.6*radius)*(1-.55*t)*(38+rand()*44);
     const xx=x+dir*span*(.42+rand()*.45),yy=v+span*(pine?-.65+rand():.11+rand()*.72);
     stroke(x,v,xx,yy,'#485a34',3.8);
     for(let q=0;q<9;q++){
      const m=q/9,cx=x+(xx-x)*m,cy=v+(yy-v)*m;
      const c=['#77845f','#405c4c','#64795a','#33543d','#849353'][Math.floor(rand()*5)];
      const size=(5+rand()*18)*(.6+radius*.4);
      stroke(cx,cy,cx+dir*size,cy+size*((q%2?1:-1)*.84+(pine?-.31:.25)),c,2+rand()*3);
     }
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
 // Keep shared draw calls. Each breakable remembers only its own instance slots.
 let owner=null;
 function begin(type,x,y,z,hp){
  owner={type,x,y,z,hp,slots:[],solids:[],objects:[],panels:[]};
  (ctx.structures??=[]).push(owner);
  return owner;
 }
 function own(c){
  if(owner){
   owner.solids.push(c);
   c.data.structure=owner;
   c.data.destructible=true;
  }
  return c;
 }
 function end(){owner=null}
 function put(kind,color,x,y,z,w,h,d,yaw=0,tilt=0,roll=0){
  if(!lists.has(kind))lists.set(kind,[]);
  tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(tilt,yaw,roll,'YXZ');tmp.updateMatrix();
  lists.get(kind).push([tmp.matrix.clone(),new T.Color(color),owner]);
 }
 function finish(){
  let tris=0;
  for(const [kind,list] of lists){
   const under=UNDER.includes(kind),foliage=under||['fir','pine','vine','rush'].includes(kind);
   const geo=under?underGeometry(kind):kind==='wheel'?new T.CylinderGeometry(.5,.5,1,12):foliage?new T.PlaneGeometry():kind==='bark'?new T.CylinderGeometry(.28,.55,1,7):kind==='ivy'?new T.IcosahedronGeometry(.55,0):kind==='spire'?new T.ConeGeometry(.7,1,4,1,false,Math.PI/4):new T.BoxGeometry();
   const map=['vine','rush','pine','fir','bark','tile','brick','stone'].includes(kind)?paint(kind):under?new T.CanvasTexture(underTexture(kind)):null;
   if(under)map.colorSpace=T.SRGBColorSpace;
   const mat=new T.MeshLambertMaterial({map,emissive:kind==='fir'||kind==='pine'?0x121b14:under?0x0a0f07:0x000000,vertexColors:under,side:foliage?T.DoubleSide:T.FrontSide,alphaTest:foliage ? .36:0});
   if(foliage&&kind!=='vine'&&ctx.quality.key!=='low'){
    const clock=ctx.canopyClock;
    const gust={get value(){return .8+.65*(ctx.operation?.rainTarget??ctx.weather?.intensity??0)}};
    mat.onBeforeCompile=shader=>{
     // Translucent needles catch some skylight even on the back of a card.
     shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
       ${under?'if(!gl_FrontFacing)normal=-normal;':''}
       normal=normalize(normal+mat3(viewMatrix)*vec3(0.,.49,0.));
     `);
     shader.uniforms.uForestTime=clock;
     shader.uniforms.uGust=gust;
     shader.vertexShader='uniform float uGust; uniform float uForestTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       vec3 root=instanceMatrix[3].xyz;
       float pulse=sin(dot(root.xz,vec2(.073,.112))-uForestTime*.82);
       float bend=(position.y+${under?'0.':'.5'})*(.014*pulse+.008*sin(uForestTime*2.1+root.z));
       transformed.x+=bend*uGust;
     `);
    };
   }
   else if(under)mat.onBeforeCompile=shader=>{     // Low: both sides of a card are lit like the crown
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n if(!gl_FrontFacing)normal=-normal;');
   };
   const mesh=new T.InstancedMesh(geo,mat,list.length);
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   list.forEach(([m,c,body],i)=>{
    mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);
    if(body)body.slots.push({mesh,i});
   });
   mesh.castShadow=!!ctx.quality.shadows&&kind!=='ivy'&&kind!=='busch';mesh.receiveShadow=!!ctx.quality.shadows;
   mesh.name='Kiefernbruch '+kind;group.add(mesh);
   tris+=list.length*(geo.index?.count||geo.attributes.position.count)/3;
  }
  return tris;
 }
 return {put,finish,begin,end,own,select:b=>{owner=b},attach:o=>owner?.objects.push(o)};
}
