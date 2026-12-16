import {openGame} from './lib.mjs';
import fs from 'node:fs';
const [map,tod]=process.argv.slice(2);
const g=await openGame({query:'map='+map+'&tod='+tod+'&w=clear&q=medium&t=5',init:()=>{
 let seed=9421;
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}});
try {
 await g.page.waitForFunction(()=>window.__game?.flow.is('playing'),null,{timeout:300000});
 const data=await g.page.evaluate(()=>{
   const c=window.__game,cam=c.camera;
   cam.children.forEach(o=>o.visible=false);
   cam.position.set(-38, c.settings.map==="berlin" ? 24 : 47,17);
   cam.lookAt(12,c.settings.map==="berlin" ? 7 : 34,-4);
   cam.fov=57;cam.updateProjectionMatrix();
   c.render.followShadow(cam.position);
   c.scene.getObjectByName('sky')?.position.copy(cam.position);
   c.render.render();
   return [c.settings.map,c.settings.timeOfDay,c.renderer.domElement.toDataURL('image/jpeg',0.9).split(',')[1]];
 });
 if(data[0]!==map||data[1]!==tod||!data[2]||g.errors.length) throw Error([data[0],data[1],...g.errors].join(' '));
 fs.writeFileSync('frame.jpg',Buffer.from(data[2],'base64'));
} finally {await g.close()}
