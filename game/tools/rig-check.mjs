import {openGame} from './lib.mjs';
const g=await openGame({query:'map=kiefernbruch&t=5&q=low&m=tdm'});
try{
 if(!await g.waitStart())throw Error('load '+g.errors.join());
 console.log(await g.page.evaluate(async()=>{
  const c=window.__game,body=c.ai.bots[0].body;
  const {poseLegs}=await import('/js/ai/body-anim.js');
  const {getTemplates}=await import('/js/ai/body-geo.js');
  const parts=getTemplates();
  if(body.skeleton.bones.length!==12||body.rig.length!==10)throw Error('bone map');
  let vertices=0;
  for(const key of ['upper','fore','thigh','shin','boot','torso']){
   const geo=parts[key];
   if(!geo.index||!geo.attributes.position.count)throw Error(key);
   for(const a of Object.values(geo.attributes)){
    if(a.count!==geo.attributes.position.count||!a.array.every(Number.isFinite))throw Error('attribute '+key);
   }
   vertices+=geo.attributes.position.count;
  }
  let tests=0;
  for(const crouch of [0,.5,1])for(const air of [0,.5,1])for(const forward of [-1,0,1])for(let i=0;i<64;i++){
   const b={thigh:body.thigh,shin:body.shin,ankle:body.ankle,phase:i*Math.PI/32,sideS:forward===0?1:0,fwdS:forward,landDip:0,leanV:0,aim:0,airW:air,spd:5,sprintW:1};
   const h=poseLegs(b,{velocity:{y:0}},crouch,1);
   if(!Number.isFinite(h)||h<0||h>1)throw Error('hips '+h);
   for(const a of b.ankle)if(!Number.isFinite(a.rotation.x)||Math.abs(a.rotation.x)>1.051)throw Error('ankle');
   tests++;
  }
  c.simulate(3);body.root.updateMatrixWorld(true);
  if(body.skeleton.bones.some(b=>!b.matrixWorld.elements.every(Number.isFinite)))throw Error('bad transform');
  return {vertices,tests};
 }));
 if(g.errors.length)throw Error(g.errors.join());
}finally{await g.close()}
