// Count triangles submitted by the vegetation batches, independent of GPU speed.
import {openGame} from './lib.mjs';
const [map='kiefernbruch',q='low']=process.argv.slice(2);
const g=await openGame({query:'map='+map+'&q='+q+'&t=5&m=tdm&w=clear'});
try{
 if(!await g.waitStart())throw Error('load '+g.errors.join());
 const report=await g.page.evaluate(()=>{

  const c=window.__game,cam=c.camera,group=c.scene.getObjectByName('vegetation');
  if(!c.render.prepareForest||!group)throw Error('batches not installed');
  const meshes=group.children.filter(m=>m.isInstancedMesh);
  const raw=meshes.reduce((sum,m)=>sum+m.instanceMatrix.count*(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);
  const views=[],counts=[];
  for(const z of [-75,0,65])for(const a of [0,Math.PI*.5,Math.PI,Math.PI*1.5,0]){
   cam.position.set(0,4,z);cam.lookAt(Math.sin(a),4,z+Math.cos(a));cam.updateMatrixWorld(true);
   c.render.prepareForest();
   const n=meshes.reduce((sum,m)=>sum+m.count*(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0);
   if(!Number.isFinite(n)||n<=0||n>raw)throw Error('draw range '+n);
   views.push(n);counts.push(meshes.filter(m=>m.visible).length);
   for(const m of meshes){
    if(m.instanceMatrix.count!==m.instanceColor.count||m.visible!==(m.count>0))throw Error('invalid range');
    const v=m.instanceMatrix.version;c.render.prepareForest();
    if(v!==m.instanceMatrix.version)throw Error('static upload');
   }
  }
  for(const start of [0,5,10])if(views[start]!==views[start+4])throw Error('turn round trip');
  if(Math.min(...views)>=raw)throw Error('no culling');
  return {raw,views,maxCalls:Math.max(...counts),ratio:views.reduce((a,b)=>a+b,0)/views.length/raw};
 });
 console.log('FOREST '+JSON.stringify({map,q,...report}));
 if(g.errors.length)throw Error(g.errors.join());
}finally{await g.close()}
