// Headless physics and navigation regression, independent of GPU speed.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(id,ctx,next){
  if(id.startsWith('three/addons/'))return {url:new URL('../vendor/three/examples/jsm/'+id.slice(13),import.meta.url).href,shortCircuit:true};
  if(id==='three')return {url:new URL('../vendor/three/build/three.module.min.js',import.meta.url).href,shortCircuit:true};
  return next(id,ctx);
}});
const T=await import('../vendor/three/build/three.module.min.js');
const {NavGrid}=await import("../js/ai/nav.js");
const {createNavQueue}=await import("../js/ai/nav-queue.js");
const {demolition}=await import('../tools/demolition.mjs');
const {createCore,REGION_N}=await import('../js/destruct/core.js');
const {buildPanels}=await import('../js/destruct/panels.js');
const {Pool}=await import('../js/destruct/pool.js');
const {Physics}=await import('../js/core/physics.js');
const {buildLandscape}=await import('../js/destruct/landscape.js');
const {Bot}=await import("../js/ai/bot.js");
const {buildVegetation}=await import('../js/maps/kiefernbruch/forest.js');
const noop=()=>{},g=new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]||noop});
globalThis.document={createElement:()=>({getContext:()=>g})};
for(const map of ['kiefernbruch','eisenwald']){
 const {buildExtras}=await import('../js/maps/'+(map==='eisenwald'?'eisenwald/works':'kiefernbruch/village')+'.js');
 const height=(await import('../js/maps/'+map+'/index.js'))[map.toUpperCase()].height;
 let coords;
 for(const key of ['low','medium']){
  const physics=new Physics({n:241,half:120,size:240,data:Float32Array.from({length:241**2},(_,i)=>height(i%241-120,Math.floor(i/241)-120))});
  const ctx={settings:{map},quality:{key},physics,scene:new T.Scene(),render:{sun:{color:new T.Color()}},camera:new T.PerspectiveCamera(),events:{emit:noop}};
  const {keepOut}=buildExtras(ctx);
  buildVegetation(ctx,null,null,null,keepOut);
  const all=ctx.structures,trees=all.filter(b=>b.type==='conifer');
  if(coords)assert.deepEqual(coords,trees.map(b=>b.x));else coords=trees.map(b=>b.x);
  ctx.forestGround={image:{width:241,data:new Float32Array(241**2*2)}};
  ctx.forestFall=t=>{physics.remove(t.collider);t.detach(new T.Group())};

  const pools={};
  for(let i=0;i<REGION_N**2;i++)pools['stone@'+i]=new Pool('stone',new T.BoxGeometry(),new T.MeshBasicMaterial());
  const S=createCore(ctx,pools,{dust:noop,update:noop},{launch:noop,spawn:noop,update:noop});
  const land=S.landscape=buildLandscape(S);
  buildPanels(S);
  for(const p of Object.values(pools))p.finalize(ctx.scene);
  ctx.destruct={landscape:land};
  globalThis.window={__game:ctx};
  ctx.player={position:new T.Vector3()};
  ctx.weapons={explode:(p,r)=>S.explode(p,r,520),fireRocket:(a,o,d)=>{
   const hit=physics.raycast(o,d,15,{actors:false});
   if(hit)S.explode(hit.point.clone().addScaledVector(hit.normal,.25),9,520);
  },debug:{rockets:{update:noop}}};
  demolition(map);ctx.render.prepareForest();
  const nav=new NavGrid(physics);
  nav.build();
  const clock={time:0},queue=createNavQueue(clock,nav,key==='low');
  ctx.events.emit=(name,r)=>{if(name==='navChanged')queue.add(r)};
  const b=all[0];
  const route=()=>nav.findPath(b.x-6,b.z,2,b.x+6,b.z,2);
  const oldRoute=route();assert(oldRoute.length>2);
  const p=ctx.wallPanels[0];ctx.weapons.fireRocket(null,new T.Vector3(p.x-1.6,3.35,p.z),new T.Vector3(1,0,0));
  const n=window.level();window.fell();
  for(let i=0;i<120;i++)S.update(1/30);
  console.log(map,key,n,window.inspectDamage());
  const checkGeometry=b=>{
    const temp=new T.Matrix4();
    for(const slot of b.slots){
      slot.mesh.getMatrixAt(slot.i,temp);
      const m=temp.elements;
      const extent=Math.max(Math.hypot(m[0],m[1],m[2]),Math.hypot(m[4],m[5],m[6]),Math.hypot(m[8],m[9],m[10]));
      assert(extent<=.73, 'oversize debris or intact geometry '+b.type);
      if(extent>0)assert(m[13]<=(b.base&&!b.base.dead?b.y:physics.heightAt(m[12],m[14]))+.41);
    }
  };
  checkGeometry(b);
  const {Actor}=await import('../js/core/actor.js');
  // Exercise bot path invalidation and movement without constructing a skinned model.
  const bot=Object.setPrototypeOf(new Actor({name:'Test',team:'A'}),Bot.prototype);
  Object.assign(bot,{alive:true,path:oldRoute,pathIdx:0});
  for(let j=0;j<180;j++){clock.time+=1/30;queue.flush([bot]);}
  assert(bot.replan && route().length===2 && !route().partial);
  const {navTo}=await import('../js/ai/move.js');
  const state={nav,ctx,bots:[],time:6,camPos:ctx.camera.position,paths:{request(agent,x,z){agent.setPath(nav.findPath(agent.position.x,agent.position.z,2,x,z,2),x,z)}}};
  const walker=bot;
  Object.assign(walker,{S:state,alive:true,path:oldRoute,pathIdx:0,hasGoal:true,reqX:b.x+6,reqZ:b.z,replan:bot.replan,lastPathReq:0,throwT:-1,stuckT:0,stepTimer:0});
  walker.position.set(b.x-6,2.1,b.z);
  for(let i=0;i<180;i++){
    state.time+=1/30;
    if(navTo(walker,b.x+6,b.z,4,state,.7))break;
    walker.moveStep(1/30);
  }
  console.log('BOT',map,key,walker.position.x-b.x,walker.position.z-b.z);
  assert(walker.position.x-b.x>4 && Math.abs(walker.position.z-b.z)<.5);
  if(map==='eisenwald'){
   const base=all.find(o=>o.upper&&!o.dead),u=base.upper;
   const ray=h=>!!physics.raycast(new T.Vector3(base.x,h,base.z-5),new T.Vector3(0,0,1),10,{actors:false});
   assert(ray(7)&&ray(3));
   land.hit(u.solids[0],850);
   for(let j=0;j<90;j++)S.update(1/30);
   assert(u.settled&&!base.dead&&!ray(7)&&ray(3));
   land.hit(base.solids[0],1600);
   assert(!ray(3));
  }
  if(map==='kiefernbruch'){
   const base=all.find(o=>o.type==='bellTower'),u=base.upper;
   assert(u&&!u.dead&&u.solids[0].active);
   land.hit(u.solids[0],900);
   for(let j=0;j<180;j++)S.update(1/30);
   assert(u.settled&&!base.dead&&base.solids[0].active);
   checkGeometry(u);
   land.hit(base.solids[0],1600);
   assert(u.slots.every(({mesh,i})=>mesh.instanceMatrix.array[i*16]===0));
  }
  const group=all.filter(o=>!o.dead&&o.type!=='conifer');
  const start=performance.now();
  land.apply(group.map(o=>[o.id,0]),false);
  const frames=[];
  for(let i=0;i<150;i++){const t=performance.now();S.update(1/30);frames.push(performance.now()-t);}
  assert(group.every(o=>o.settled&&o.solids.every(c=>!c.active)));
  group.forEach(checkGeometry);
  for(const structure of all.filter(o=>o.type!=='conifer')){
    assert(structure.dead&&structure.settled&&structure.solids.every(c=>!c.active));
    checkGeometry(structure);
    if(structure.upper){
      assert(structure.upper.dead&&structure.upper.settled&&structure.upper.solids.every(c=>!c.active));
      checkGeometry(structure.upper);
    }
  }
  console.log({structures:group.length,totalMs:performance.now()-start,p95UpdateMs:frames.sort((a,b)=>a-b)[142]});
 }
}
