import * as T from 'three';
import {MAP} from '../../config.js';

// One texel per 23 cm for the local ground light field. Colours store contact
// attenuation (red), conifer litter (green) and sheltered soil (blue).
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
function footprint(objects,low){
 const n=low?512:1024,c=canvas(n,n),g=c.getContext('2d');
 g.fillStyle='#ff0000';g.fillRect(0,0,n,n);
 const scale=n/MAP.size;
 g.translate(n/2,n/2);g.scale(scale,scale);
 const stamp=canvas(64,64),b=stamp.getContext('2d');
 const grad=b.createRadialGradient(32,32,1,32,32,32);
 grad.addColorStop(0,'rgba(24,216,152,.93)');
 grad.addColorStop(.24,'rgba(114,197,129,.72)');
 grad.addColorStop(1,'rgba(255,48,0,0)');
 b.fillStyle=grad;b.fillRect(0,0,64,64);
 for(const {x,z,w,d,tree} of objects){
  if(tree){
   const r=.9+w*.31;
   g.drawImage(stamp,x-r,z-r,2*r,2*r);
  }else{
   for(let j=6;j>=0;j--){
    const r=j*.27;g.fillStyle='rgba(40,0,106,.13)';
    g.fillRect(x-w/2-r,z-d/2-r,w+2*r,d+2*r);
   }
  }
 }
 const tex=new T.CanvasTexture(c);tex.flipY=false;return tex;
}

// Cylindrical skyline in elevation/azimuth space. Fixed scenery only.
// Render once, far to near. The transparent gaps show the live sky shader.
function skyline(objects,centre){
 const W=1024,H=256,c=canvas(W,H),g=c.getContext('2d');
 const records=objects.map(o=>({...o,dx:o.x-centre.x,dz:o.z-centre.y}))
  .map(o=>({...o,r:Math.hypot(o.dx,o.dz)})).filter(o=>o.r>4&&o.r<95).sort((a,b)=>b.r-a.r);
 for(const o of records){
  const u=W*(.5+Math.atan2(o.dz,o.dx)/(2*Math.PI));
  const top=H*(1-Math.atan2(o.y+o.h-MAP.waterLevel,o.r)*2/Math.PI);
  const w=Math.max(1,W*Math.atan2(o.w*.5,o.r)/Math.PI),h=H-top;
  g.globalAlpha=Math.min(1,1.3-o.r*.01);
  for(const a of [u,u-W,u+W]){
   if(a+w<0||a-w>W)continue;
   if(o.tree){
    g.fillStyle='#463933';g.fillRect(a-.65,top+2,1.3,h);
    g.fillStyle=o.pine?'#34483b':'#233c37';
    for(let i=0;i<4;i++){
     const y=top+h*i*(o.pine ? .075 : .16),r=w*(.45+i*.16);
     g.beginPath();g.moveTo(a,y);g.lineTo(a-r,y+h*.23);g.lineTo(a+r,y+h*.22);g.fill();
    }
   }else{
    g.fillStyle=o.tint||'#754939';g.fillRect(a-w,top,w*2,h);
    g.fillStyle='#313133';g.fillRect(a-w,top,w*2,2);
    for(let j=4;j<2*w-3;j+=6)g.fillRect(a-w+j,top+4,3,Math.max(1,h*.31));
   }
  }
 }
 const tex=new T.CanvasTexture(c);tex.wrapS=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;return tex;
}
export function bakeLandscape(ctx,terrain,water,extras,veg){
 const objects=[...extras.landmarks,...veg.stands];
 const low=ctx.quality.key==='low';
 terrain.uniforms.uForestBase={value:footprint(objects,low)};
 terrain.uniforms.uFieldSize={value:MAP.size};
 if(water&&!low){
  const centre=new T.Vector2(34,ctx.settings.map==='eisenwald'?0:18);
  Object.assign(water.material.uniforms,{uShoreProfile:{value:skyline(objects,centre)},uPondCentre:{value:centre}});
  water.material.defines.SHORE_PROFILE=1;
  water.material.needsUpdate=true;
 }
}
