import * as T from 'three';

export function landmarks({ctx,group,ground,solid,box,put,keepOut}){
 const timber=0x60432f,rust=0x8c452c;
 function plaque(x,y,z,w,h,angle,lines,bg,ink){
  const c=document.createElement('canvas');c.width=768;c.height=Math.round(768*h/w);
  const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
  g.strokeStyle=g.fillStyle=ink;g.lineWidth=7;g.strokeRect(10,10,748,c.height-20);
  g.textAlign='center';g.textBaseline='middle';
  const step=(c.height-30)/lines.length;
  g.font='bold '+Math.min(126,step*.68)+'px sans-serif';
  lines.forEach((s,i)=>g.fillText(s,384,16+(i+.5)*step,704));
  for(let i=0;i<800;i++){g.fillStyle='#452e212a';g.fillRect((i*71)%768,(i*133.1)%c.height,3,7)}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,.072),new T.MeshLambertMaterial({map:tex}));
  mesh.rotation.y=angle;mesh.position.set(x,y,z);group.add(mesh);
 }
 plaque(-10.41,5.17,-11,5.5,.87,Math.PI/2,['K O N S U M'],'#9c3421','#eadcb2');
 // Waiting shelter and a printed timetable.
 const y=ground(5,-31);
 keepOut.push({x:5,z:-31,r:4});
 box(0x456456,6,y+1.25,-31,.16,2.5,4);solid(6,y+1.25,-31,.16,2.5,4);
 box(0x394845,5,y+2.55,-31,2.6,.18,4.4,0,0,-.08);
 for(const s of [-1,1])box(timber,4,y+1.21,-31+s*1.9,.13,2.46,.13);
 box(timber,5.4,y+.48,-31,.68,.16,3.8);solid(5.4,y+.25,-31,.68,.5,3.8);
 plaque(5.87,y+1.53,-31,1.1,1.36,-Math.PI/2,['KIEFERNBRUCH','Linie 608','Waldmühle','06.14   14.28','Letzte Fahrt','17.10.1991'],'#d7c8a2','#35332c');
 plaque(3.9,y+2.22,-32.86,.68,.68,Math.PI,['H'],'#f2cd52','#216247');
 // Old cemetery, with a path between the rows.
 keepOut.push({x:-30,z:10,r:9});
 for(let i=0;i<12;i++){
  const x=-35+(i%4)*3,z=6+Math.floor(i/4)*4,y=ground(x,z);
  put('stone',0x969184,x,y+.55,z,.76,1.15,.26,0,0,.13*Math.sin(i));
  solid(x,y+.55,z,.76,1.15,.26);
  box(0x48433c,x,y+.7,z-.14,.39,.09,.04);
  box(0x48433c,x,y+.67,z-.14,.08,.51,.04);
  put('ivy',0x566338,x,y+.1,z-.84,.93,.29,1.88);
 }
 // Allotments, raised beds and two glasshouses.
 keepOut.push({x:31,z:-11,r:10});
 for(let i=0;i<6;i++){
  const x=24+i%3*3,z=-13+Math.floor(i/3)*6,y=ground(x,z);
  box(timber,x,y+.17,z,1.75,.34,4);solid(x,y+.15,z,1.75,.3,4);
  for(let j=0;j<8;j++)put('vine',0xabb869,x+Math.sin(j)*.45,y+.42,z-1.6+j*.44,.9,.98,1,j,1.28);
 }
 for(const z of [-14,-8]){
  const y=ground(37,z);
  box(0x597878,37,y+1,z,4,2,4.4);solid(37,y+1,z,4,2,4.4);
  for(const s of [-1,1])box(0x819d98,37+s,y+2.46,z,2.33,.16,4.6,0,0,-s*.44);
  for(let i=-2;i<=2;i++)box(timber,37,y+1,z+i,4.12,2.08,.09);
 }
 // Timber yard with an open saw shed.
 keepOut.push({x:35,z:50,r:15});
 const base=ground(35,50);
 for(const s of [-1,1]){
  put('tile',0x6a4839,35+s*2.85,base+6,50,6.45,.23,16,0,0,-s*.41);
  for(const dz of [-7,0,7]){
   const x=35+s*5.2,z=50+dz,g=ground(x,z);
   box(timber,x,(g+base+5)/2,z,.42,base+5-g,.42);solid(x,g+2.5,z,.42,5,.42);
  }
 }
 plaque(35,base+5.23,42,8,1.1,Math.PI,['SÄGEWERK  ·  1958'],'#69513a','#e6d3ac');
 for(const x of [25,44])for(let i=0;i<5;i++){
  const X=x+(i%3)*.84,z=51,Y=ground(X,z)+.43+Math.floor(i/3)*.84;
  put('bark',0x926b46,X,Y,z,.9,8,.9,0,Math.PI/2);
  solid(X,Y,z,.8,.8,8);
 }
 for(const [x,z,tractor] of [[5,17,false],[-5,-18,false],[31,55,true]]){
  const y=ground(x,z);
  box(rust,x,y+.68,z,1.75,.66,3.9);solid(x,y+.73,z,1.8,1.46,3.9);
  box(tractor?0x4c6542:0xb6ab83,x,y+.89,z,1.77,.35,3.7);
  box(0x394642,x,y+1.31,z+.3,1.54,tractor?1.27:.66,1.85);
  box(rust,x,y+(tractor?2:1.67),z+.3,1.65,.1,2);
  for(const s of [-1,1]){
   box(0xb9ae8e,x+s*.61,y+.8,z-1.96,.29,.21,.08);
   for(const a of [-1,1]){
    const r=tractor&&a===1 ? .83:.4;
    put('wheel',0x211e1a,x+s*.91,y+r,z+a*1.2,r*2,.36,r*2,0,0,Math.PI/2);
    put('wheel',rust,x+s*1.1,y+r,z+a*1.2,r,.04,r,0,0,Math.PI/2);
   }
  }
 }
}
