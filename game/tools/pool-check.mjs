// Two simulation steps before a draw must not lose the first matrix update.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(id,ctx,next){
  if(id==='three')return {url:new URL('../vendor/three/build/three.module.min.js',import.meta.url).href,shortCircuit:true};
  return next(id,ctx);
}});
const {Pool}=await import('../js/destruct/pool.js');
import {BoxGeometry,MeshBasicMaterial,Scene,Vector3,Quaternion} from '../vendor/three/build/three.module.min.js';
const p=new Pool('test',new BoxGeometry(),new MeshBasicMaterial());
const set=i=>p.set(i,new Vector3(1,2,3),new Quaternion(),new Vector3(1,1,1));
for(let i=0;i<24;i++)set(p.alloc());
p.finalize(new Scene());
p.release(0); p.flush();
for(let i=1;i<200;i++){set(23);p.flush();}
const attr=p.mesh.instanceMatrix;
assert.deepEqual(attr.updateRanges,[{start:0,count:384}]);
attr.clearUpdateRanges(); // renderer acknowledged upload
set(23); p.flush();
assert.deepEqual(attr.updateRanges,[{start:368,count:16}]);
console.log('Pending instance uploads OK');
