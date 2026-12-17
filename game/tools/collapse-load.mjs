// Fixed-camera software WebGL benchmark. Measures completed draws, not device FPS.
import {openGame} from './lib.mjs';
import {writeFileSync} from 'node:fs';
const map=process.argv[2];
const g=await openGame({query:'map='+map+'&m=sandbox&q=medium&t=5&tod=day&w=clear'});
try{
  const p=g.page;
  await p.waitForFunction(()=>window.__game?.flow.is('playing'),null,{timeout:210000});
  await p.evaluate(()=>{
    const c=window.__game,cam=c.camera,render=c.render.render.bind(c.render);
    c.paused=true;c.render.render=()=>{};
    cam.children.forEach(o=>o.visible=false);
    const group=c.structures.filter(b=>b.type!=='conifer');
    const base=group.find(b=>b.upper&&b.x>0)||group[0];
    const {x,y,z}=base;
    cam.position.set(x+8,y+6,z+12);cam.lookAt(x,y+3,z);cam.fov=53;
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    c.render.followShadow(cam.position);
    c.scene.getObjectByName('sky')?.position.copy(cam.position);
    const gl=c.renderer.getContext(),pixel=new Uint8Array(4);
    window.draw=()=>{
      const start=performance.now();
      render();
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      if(gl.isContextLost())throw Error('WebGL lost');
      return performance.now()-start;
    };
    window.photo=()=>{
      window.draw();
      return c.renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1];
    };
    window.step=n=>{
      for(let j=0;j<n;j++){
        c.time+=1/30;c.destruct.update(1/30);c.rb.update(1/30);c.world.update(1/30);c.weapons.fx.update(1/30);
      }
    };
    window.upper=()=>{
      c.destruct.landscape.hit(base.upper.solids[0],850);
      window.step(240);
      if(base.dead||!base.upper.settled)throw Error('storey isolation');
    };
    window.stress=()=>{
      const start=performance.now();
      c.destruct.landscape.apply(group.map(b=>[b.id,0]),false);
      const dispatchMs=performance.now()-start;
      const samples=[];
      for(let i=0;i<5;i++){window.step(10);samples.push(window.draw());}
      window.step(250);
      for(const b of group){
        if(!b.settled||b.solids.some(k=>k.active)||b.upper&&!b.upper.settled)throw Error('unfinished '+b.type);
      }
      return {buildings:group.length,dispatchMs,samples,finalMs:window.draw()};
    };
  });
  async function capture(name){
    writeFileSync(name+'.jpg',Buffer.from(await p.evaluate(()=>window.photo()),'base64'));
  }
  await capture('intact');
  console.log('BASELINE',await p.evaluate(()=>[window.draw(),window.draw()]));
  if(map==='eisenwald'){await p.evaluate(()=>window.upper());await capture('upper');}
  console.log('LOAD',JSON.stringify(await p.evaluate(()=>window.stress())));
  await capture('settled');
  if(g.errors.length)throw Error(g.errors.join());
}finally{await g.close();}
