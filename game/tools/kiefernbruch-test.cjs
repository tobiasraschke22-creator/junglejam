const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,800))}});
  await p.goto(pathToFileURL(process.argv[2]).href+'?test=1&autostart=1&map=kiefernbruch&m=tdm&tod=cycle&q=low&t=5&w=clear');
  await p.waitForFunction(()=>window.__game?.flow.is('playing'),null,{timeout:160000});
  console.log(await p.evaluate(()=>{
   const c=window.__game;
   if(c.settings.map!=='kiefernbruch'||c.ai.bots.length!==9)throw Error('map or team mismatch');
   if(c.settings.timeOfDay!=='cycle')throw Error('cycle menu');
   for(const [delta,expected] of [[150,1],[150,0],[150,1],[150,1]]){
    c.world.advanceSky(delta);
    if(Math.abs(c.world.daylight-expected)>.04||!Number.isFinite(c.render.sun.intensity))throw Error('cycle timing');
   }
   for(const [x,z] of [[-12,-26],[13,-24],[-14,-11],[13,-9],[-62,10],[13,11],[-12,25],[14,26],[28,-20],[-30,23]]){
    for(let i=-6;i<=6;i+=.4)if(c.physics.overlapSphere(x+i,c.physics.heightAt(x+i,z)+1,z,.39).length)throw Error('door blocked '+[x,z,i]);
   }
   const start=c.ai.bots.map(b=>b.position.clone());
   c.simulate(15);
   const moving=c.ai.bots.filter((b,i)=>b.position.distanceTo(start[i])>3).length;
   if(moving<2)throw Error('spawn movement '+moving);
   if(c.physics.heightAt(34,18)>=-1.2)throw Error('pond');
   for(const [x,z] of [[0,0],[-49,0],[56,0],[0,-94],[0,94]]){
     const result={};
     if(!c.ai.S.nav.nearestFree(x,z,result,4)||Math.hypot(x-result.x,z-result.z)>4)throw Error('blocked '+x+','+z);
   }
   return {moving,trees:c.world?.stats?.trees};
  }));
  if(errors.length)throw Error(errors.join(' ').slice(0,800));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
