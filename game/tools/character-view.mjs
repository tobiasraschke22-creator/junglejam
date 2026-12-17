// Fixed-camera image of an actual soldier in a running match.
import {openGame} from './lib.mjs';
import {writeFileSync} from 'node:fs';
const g=await openGame({query:'map=kiefernbruch&m=tdm&q=medium&t=5&tod=day&w=clear'});
try {
  const p=g.page;
  await p.waitForFunction(()=>window.__game?.flow.is('playing')&&window.__game.ai?.bots?.some(b=>b.alive),null,{timeout:210000});
  const jpg=await p.evaluate(()=>{
    const c=window.__game,b=c.ai.bots.find(b=>b.alive),cam=c.camera;
    c.paused=true;cam.children.forEach(o=>o.visible=false);
    const V=cam.position.constructor;
    const v=new V(-Math.sin(b.yaw),0,-Math.cos(b.yaw));
    cam.position.copy(b.position).addScaledVector(v,2.4);
    cam.position.y+=1.3;
    cam.lookAt(b.position.x,b.position.y+.95,b.position.z);
    cam.fov=43;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    c.render.followShadow(cam.position);
    c.ai.S.botRender.update();
    c.render.render();const gl=c.renderer.getContext();gl.finish();
    if(gl.isContextLost())throw Error('WebGL lost');
    return c.renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1];
  });
  writeFileSync('character.jpg',Buffer.from(jpg,'base64'));
  if(g.errors.length)throw Error(g.errors.join());
} finally {await g.close();}
