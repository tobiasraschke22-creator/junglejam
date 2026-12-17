import { openGame } from './lib.mjs';
import {demolition} from './demolition.mjs';
import fs from 'node:fs';
const map = process.argv[2] || 'kiefernbruch';
const regular=process.argv.includes('--tdm');
const g = await openGame({query:'map='+map+'&m='+ (regular?'tdm':'sandbox') +'&q=medium&t=5&tod=day&w=clear'});
const host = g.page;
async function connect(page, role) {
  await page.waitForFunction(()=>window.__game?.flow.is('playing'),null,{timeout:180000});
  await page.evaluate(async ({role,map,regular})=>{
    const c=window.__game;
    if(regular && c.settings.mode!=='tdm')throw Error('wrong mode '+c.settings.mode);
    c.paused=true;
    const render=c.render.render.bind(c.render);
    c.render.render=()=>{}; // single-step captures on software WebGL
    if(c.settings.map!==map || !c.destruct.panels) throw Error('missing panels '+c.settings.map);
    const {attachSync}=await import('/js/net/sync/index.js');
    const rtc=await import('/js/net/rtc.js');
    if(role==='host'){
      window.room=rtc.createRoom({iceServers:[]});
      attachSync(c,window.room);
    }else{
      window.answer=async text=>{
        window.ticket=await rtc.joinRoom(text,{iceServers:[]});
        return window.ticket.answerText;
      };
      window.join=async()=>{attachSync(c,await window.ticket.ready);};
    }
    const p=c.wallPanels.find(p=>map==='eisenwald'?p.x < -20 && p.z > -16:p.x < -15 && p.z < -27);
    const V=c.player.position.constructor, ph=c.physics;
    const origin=new V(p.x-1.6,3.35,p.z), dir=new V(1,0,0);
    const wall=c.destruct._core.objs.find(o=>o.p===p);
    const slots=wall.parts.map(part=>[c.destruct.pools[part.poolName],part.idx]);
    window.walk=()=>{
      // A freed slot may be reused by a small fragment, never a full stone.
      const blocks=slots.filter(([pool,index])=>{
        const m=pool.mesh.instanceMatrix.array, k=index*16;
        return Math.hypot(m[k+8],m[k+9],m[k+10])>.5;
      }).length;
      const b={position:new V(origin.x,ph.heightAt(origin.x,p.z)+.05,p.z),velocity:new V(),radius:.4,height:1.8,onGround:false};
      for(let i=0;i<24;i++){ b.velocity.x=4; b.velocity.y-=.6; ph.moveBody(b,1/30); }
      return {blocks,x:b.position.x-p.x,ray:!!ph.raycast(origin,dir,3,{actors:false}),walls:c.destruct.panels.snapshot()};
    };
    window.fire=()=>{
      c.weapons.fireRocket(c.player,origin,dir,'rpg');
      for(let i=0;i<12;i++)c.weapons.debug.rockets.update(1/60);
    };
    const Three=await import('three');
    window.frame=kind=>{
      const b=c.structures[0];
      const cam=c.camera;
      cam.children.forEach(o=>o.visible=false);
      cam.position.set(p.x-6,3.7,p.z+1.6);cam.lookAt(p.x,3.45,p.z);
      cam.fov=55;if(kind)window.vista(kind);if(kind==='reverse'){
        cam.position.set(b.x+8,b.y+6,b.z+12);cam.lookAt(b.x,b.y+3,b.z);cam.fov=53;
      }
      cam.updateProjectionMatrix();cam.updateMatrixWorld();
      if(kind==='whole'||kind==='reverse'){
        const ray=new Three.Raycaster(new V(b.x,b.y+20,b.z+.85),new V(0,-1,0),0,19);
        const meshes=[...new Set(b.slots.map(s=>s.mesh))];
        const hits=ray.intersectObjects(meshes,false).filter(h=>Number.isFinite(h.distance));
        console.log('roof ray',b.x,b.z,b.dead,hits.length);
        if(b.dead&&hits.length)throw Error('Standing roof '+hits[0].object.name);
      }
      c.render.followShadow(cam.position);
      c.scene.getObjectByName('sky')?.position.copy(cam.position);
      render();
      const gl=c.renderer.getContext();gl.finish();
      if(gl.isContextLost())throw Error('capture context lost');
      return c.renderer.domElement.toDataURL('image/jpeg',.91).split(',')[1];
    };
  },{role,map,regular});
  await page.evaluate(demolition,map);
}
async function capture(name,kind){
  const jpg=await host.evaluate(k=>window.frame(k),kind);
  fs.writeFileSync(name+'.jpg',Buffer.from(jpg,'base64'));
}
try {
  g.context.setDefaultTimeout(150000);
  await connect(host,'host');
  let guest=await g.context.newPage();
  guest.on('pageerror',e=>g.errors.push(e.message));
  await guest.goto(g.url.replace('q=medium','q=low'),{waitUntil:'commit',timeout:150000});
  await connect(guest,'guest');
  const pair=async()=>{
    const offer=await host.evaluate(async()=>{
      window.invitation=await window.room.invite();
      return window.invitation.text;
    });
    const answer=await guest.evaluate(text=>window.answer(text),offer);
    await host.evaluate(text=>window.invitation.accept(text).then(()=>true),answer);
    await guest.evaluate(()=>window.join());
    await guest.waitForFunction(()=>window.__game.net?.me);
  };
  console.log('connecting',regular?'tdm':'sandbox');
  await pair();
  const check=async()=>Promise.all([host,guest].map(page=>page.evaluate(()=>window.walk())));
  const before=await check();console.log({before});
  await capture('before');
  await capture('intact','whole');
  if(map==='kiefernbruch')await capture('back','reverse');
  if(map==='kiefernbruch')await capture('woods','forest');
  const shooter=regular||process.platform==='win32'?guest:host;
  await shooter.waitForFunction(()=>window.__game.player.alive);
  console.log('RPG fired by',shooter===host?'host':'guest');
  await shooter.evaluate(()=>window.fire());
  await Promise.all([host,guest].map(page=>page.waitForFunction(
    ()=>window.__game.destruct.panels.snapshot().length,null,{timeout:45000})));
  for(const page of [host,guest])await page.evaluate(()=>{
    const c=window.__game;
    for(let i=0;i<120;i++){c.weapons.fx.update(1/30);c.destruct.update(1/30);c.rb.update(1/30);}
  });
  await capture('after');
  const after=await check(); console.log(JSON.stringify({before,after}));
  if(before.some(b=>b.blocks!==24||b.x>=0||!b.ray)||after.some(b=>b.blocks||b.x<.6||b.ray)||
     JSON.stringify(after[0].walls)!==JSON.stringify(after[1].walls))throw Error('breach mismatch');
  console.log('additional RPGs',await host.evaluate(()=>window.level()));
  await host.evaluate(()=>window.fell());
  await guest.waitForFunction(()=>window.__game.structures[0].dead&&window.__game.structures[window.target.id].dead);
  for(const page of [host,guest])await page.evaluate(()=>window.advance(4));
  for(const page of [host,guest]){
    const report=await page.evaluate(()=>{
      const b=window.__game.structures[0];
      const high=b.slots.filter(({mesh,i})=>mesh.instanceMatrix.array[16*i+13]>b.y+.4);
      const large=b.slots.filter(({mesh,i})=>{const m=mesh.instanceMatrix.array,k=i*16;return Math.max(Math.hypot(m[k],m[k+1],m[k+2]),Math.hypot(m[k+4],m[k+5],m[k+6]),Math.hypot(m[k+8],m[k+9],m[k+10]))>.73;});
      return {settled:b.settled,parts:b.slots.length,standing:high.length,large:large.length};
    });
    console.log('Structure matrices',report);
    if(!report.settled||!report.parts||report.standing||report.large)throw Error('standing geometry');
  }
  await host.evaluate(()=>window.advance(5));
  await capture('ruins','whole');
  if(map==='kiefernbruch')await capture('gone','reverse');
  if(map==='kiefernbruch')await capture('cleared','forest');
  const reports=await Promise.all([host,guest].map(page=>page.evaluate(()=>window.inspectDamage())));
  console.log('DEMOLITION',JSON.stringify(reports));
  if(reports[0].state!==reports[1].state)throw Error('landscape mismatch');
  const finalWalls=await host.evaluate(()=>window.__game.destruct.panels.snapshot());
  // Abrupt page loss in TDM, graceful disconnect in sandbox.
  if(!regular)await guest.evaluate(()=>window.ticket.room.close());
  // Drop the previous renderer and its WebGL context before loading another
  // world on software-rendered Windows workers. Rejoin with a new peer.
  const guestURL=g.url.replace('q=medium','q=low');
  await guest.close({runBeforeUnload:false});
  guest=await g.context.newPage();
  guest.on('pageerror',e=>g.errors.push(e.message));
  await guest.goto(guestURL,{waitUntil:'commit',timeout:150000});
  await connect(guest,'guest');
  console.log('connecting',regular?'tdm':'sandbox');
  await pair();
  await guest.waitForFunction(()=>window.__game.structures[window.target.id].dead);
  console.log('LATE',await guest.evaluate(()=>window.inspectDamage()));
  const late=await guest.evaluate(()=>{
    window.__game.destruct.update(1/30);
    return window.walk();
  });
  console.log('WebRTC rejoin',late);
  if(late.blocks||late.ray||late.x<.6||JSON.stringify(late.walls)!==JSON.stringify(finalWalls))throw Error('rejoin');
  if(g.errors.length)throw Error(g.errors.join());
} finally { console.log(g.errors); await g.close(); }
