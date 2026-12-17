import { openGame } from './lib.mjs';
import fs from 'node:fs';
const map = process.argv[2] || 'kiefernbruch';
const g = await openGame({query:'map='+map+'&m=sandbox&q=medium&t=5&tod=day&w=clear'});
const host = g.page;
async function connect(page, role) {
  await page.waitForFunction(()=>window.__game?.flow.is('playing'),null,{timeout:180000});
  await page.evaluate(async ({role,map})=>{
    const c=window.__game;
    c.paused=true;
    if(c.settings.map!==map || !c.destruct.panels) throw Error('missing panels '+c.settings.map);
    const {attachSync}=await import('/js/net/sync/index.js');
    // Real game sessions, same-origin tab transport instead of internet signaling.
    const bus=new BroadcastChannel('breach'), handlers=new Map();
    const send=(to,msg)=>bus.postMessage({to,msg,role});
    bus.onmessage=({data})=>{
      if(!data.to||data.to===role) handlers.get('message')?.(data.msg,data.role);
    };
    attachSync(c,{role,send,broadcast:msg=>send(null,msg),
      on:(k,f)=>handlers.set(k,f),off:k=>handlers.delete(k)});
    const p=c.wallPanels.find(p=>map==='eisenwald'?p.x < -20 && p.z > -16:p.x < -15 && p.z < -27);
    const V=c.player.position.constructor, ph=c.physics;
    const origin=new V(p.x-1.6,3.35,p.z), dir=new V(1,0,0);
    window.walk=()=>{
      const b={position:new V(origin.x,ph.heightAt(origin.x,p.z)+.05,p.z),velocity:new V(),radius:.4,height:1.8,onGround:false};
      for(let i=0;i<24;i++){ b.velocity.x=4; b.velocity.y-=.6; ph.moveBody(b,1/30); }
      return {x:b.position.x-p.x,ray:!!ph.raycast(origin,dir,3,{actors:false}),walls:c.destruct.panels.snapshot()};
    };
    window.fire=()=>{
      c.weapons.fireRocket(c.player,origin,dir,'rpg');
      for(let i=0;i<12;i++)c.weapons.debug.rockets.update(1/60);
    };
    window.frame=()=>{
      const cam=c.camera;
      cam.children.forEach(o=>o.visible=false);
      cam.position.set(p.x-6,3.7,p.z+1.6);cam.lookAt(p.x,3.45,p.z);
      cam.fov=55;cam.updateProjectionMatrix();cam.updateMatrixWorld();
      c.render.followShadow(cam.position);
      c.scene.getObjectByName('sky')?.position.copy(cam.position);
      c.render.render();
      return c.renderer.domElement.toDataURL('image/jpeg',.91).split(',')[1];
    };
  },{role,map});
}
async function capture(name){
  const jpg=await host.evaluate(()=>window.frame());
  fs.writeFileSync(name+'.jpg',Buffer.from(jpg,'base64'));
}
try {
  await connect(host,'host');
  const guest=await g.context.newPage();
  guest.on('pageerror',e=>g.errors.push(e.message));
  await guest.goto(g.url.replace('q=medium','q=low'));
  await connect(guest,'guest');
  await guest.waitForFunction(()=>window.__game.net.me);
  const check=async()=>Promise.all([host,guest].map(page=>page.evaluate(()=>window.walk())));
  const before=await check();console.log({before});
  await capture('before');
  await host.evaluate(()=>window.fire());
  await guest.waitForFunction(()=>window.__game.destruct.panels.snapshot().length);
  for(const page of [host,guest])await page.evaluate(()=>{
    const c=window.__game;
    for(let i=0;i<120;i++){c.destruct.update(1/30);c.rb.update(1/30);}
  });
  await capture('after');
  const after=await check(); console.log(JSON.stringify({before,after}));
  if(before.some(b=>b.x>=0||!b.ray)||after.some(b=>b.x<.6||b.ray)||
     JSON.stringify(after[0].walls)!==JSON.stringify(after[1].walls))throw Error('breach mismatch');
  if(g.errors.length)throw Error(g.errors.join());
} finally { console.log(g.errors); await g.close(); }
