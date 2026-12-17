import {openGame} from './lib.mjs';
import fs from 'node:fs';
const [map,tod,angle]=process.argv.slice(2);
const g=await openGame({menu:angle==='menu'||angle==='brother',query:'map='+map+'&tod='+tod+'&w='+(angle==='regen'?'rain':'clear')+'&q=medium&t=5',init:()=>{
 let seed=9421;
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}});
try {
 g.page.on("pageerror", e=>console.error(e.message));
 const shaderErrors=[];
 g.page.on("console", m=>{if(m.type()==="error"){console.error(m.text().slice(0,1500));if(/shader|WebGLProgram/i.test(m.text()))shaderErrors.push(m.text())}});
 if(angle==='brother'){
   await g.page.click('#brother-open');
   await g.page.locator('#brotherhood > button').first().click();
 }
 if(angle==='menu'){
   await g.page.waitForSelector('#btn-play');
   await g.page.screenshot({path:'frame.jpg',type:'jpeg',quality:90});
 }else{
 await g.page.waitForFunction(()=>window.__game?.flow.is('playing'),null,{timeout:300000});
 if(angle==='lauf')await g.page.evaluate(async()=>{window.poseLegs=(await import('/js/ai/body-anim.js')).poseLegs});
 const data=await g.page.evaluate((angle)=>{
   const c=window.__game,cam=c.camera;
   if(angle!=='play'&&angle!=='rig') cam.children.forEach(o=>o.visible=false);
   const elevation=(x,z)=>c.grid.data[(z+c.grid.half)*c.grid.n+x+c.grid.half];
   if(c.settings.timeOfDay==='cycle'){
     const dt={morgen:0,abend:150,nacht:300}[angle];
     c.world.advanceSky(dt);
     if(Math.abs(c.world.daylight-(angle==='nacht'?0:1))>.04)throw Error('sky cycle');
   }
   if(angle==='regen')for(let n=0;n<90;n++)c.world.update(.05);
   const street=[1.4,3.7,-19,-3,5.5,12];
   const view={
    morgen:street,abend:street,nacht:street,regen:street,
    tor:[-8,3.8,-39,-17,7,-20],
    bahn:[-48,4.2,-1,-18,6,2],
    kran:[44,5,-12,16,7,9],
    konsum:[-4.8,3.54,-13,-13,4.1,-11],
    rad:[-5.3,3.35,-15.6,-9.6,3,-13.7],
    laden:[-2.4,3.8,-14.5,-11,4.62,-11],
    schule:[2.1,3.6,-6.8,11,4.61,-9],
    hof:[-2.2,3.64,-21.5,-12,4.9,-26],
    innen:[-11.4,3.62,-12.7,-14.8,3.25,-8.7],
    herbst:[2,3.7,-34,-1,5,11],
    werk:[32, c.physics.heightAt(32,34)+2.2,34,35,6.1,50],
    bus:[1,3.65,-32,5.9,3.5,-31],
    schild:[-1.6,3.7,-41,-3.3,4,-35],
    datsche:[-49,c.physics.heightAt(-49,9)+1.6,9,-62,4.7,10],
    dorf:[1.4,3.7,-19,-3,5.5,12],
    gleis:[-7,3.8,-7,11,4,11],
    see:[34,2.4,4,30,1.3,25],
    baum:[-50,4.2,-28,-33,14,-27],
    wald:[-48, c.physics.heightAt(-48,-43)+1.62,-43,-54,4,-25],
    teich:[43,2.1,22,18,3,11],
    luft:[42,48,-55,0,1,1],
    forest:[-55,elevation(-55,-30)+1.7,-30,-44,elevation(-55,-30)+0.6,-21],
    trail:[4,elevation(4,-40)+1.55,-40,0,elevation(4,-40)-0.25,-31],
    river:[57.9,2.2,24,50,1,1],
    city:[-38,11,17,12,8,-4],
    canopy:[-38,47,17,12,34,-4]
   }[angle];
   if(angle==='brother'){
     const t=c.operation.point,y=c.physics.heightAt(t.x,t.z);
     cam.position.set(t.x,y+3,t.z-13);
     cam.lookAt(t.x,y+1.5,t.z);
   } else if(angle==='play'){
     // Stop the render loop for deterministic HUD capture on slow software renderers.
     window.requestAnimationFrame=()=>0;
     c.events.emit('hit',{shooter:c.player});
     c.hud.update(1/60);
     for(const el of document.querySelectorAll('.h-confirm,.h-hit')){
       for(const effect of el.getAnimations()){effect.pause();effect.currentTime=85;}
     }
   } else if(angle==='rig'){
     cam.position.set(-4.8,3.54,-13);cam.lookAt(-13,4.1,-11);
     const holder=cam.children.find(o=>o.children.some(k=>k.children.length>=6&&k.isGroup));
     if(!holder)throw Error('Missing viewmodel');
     const rig=holder.children.find(k=>k.children.length>=6&&k.isGroup);
     holder.scale.setScalar(.25);
     rig.position.set(.03,-.08,-.63);
     rig.rotation.set(.16,.91,-.14);
   } else if(['portrait','face','lauf','trupp'].includes(angle)){
     const bot=c.ai.bots[0], pos=bot.position;
     if(angle==='lauf'){
       const {poseLegs}=window;
       Object.assign(bot.body,{phase:1.75,spd:4.7,sprintW:.68,airW:0,fwdS:1,sideS:0});
       bot.body.hips.position.y=poseLegs(bot.body,bot,0,1);
     }
     const close=angle==='face', orbit=bot.yaw+(close?Math.PI+.38:angle==='lauf'?1.91:Math.PI+.66);
     const distance=close?0.61:2.24;
     cam.position.set(pos.x+Math.sin(orbit)*distance,pos.y+(close?1.63:1.08),pos.z+Math.cos(orbit)*distance);
     cam.lookAt(pos.x,pos.y+(close?1.54:.94),pos.z);
     cam.updateMatrixWorld();
     c.ai.S.botRender.update();
   } else {
     cam.position.set(...view.slice(0,3));
     cam.lookAt(...view.slice(3));
   }
   if(angle!=="play") cam.fov=57;cam.updateProjectionMatrix();
   c.render.followShadow(cam.position);
   c.scene.getObjectByName('sky')?.position.copy(cam.position);
   c.render.render();
   return [c.settings.map,c.settings.timeOfDay,c.renderer.domElement.toDataURL('image/jpeg',0.9).split(',')[1]];
 },angle);
 if(shaderErrors.length)throw Error(shaderErrors[0].slice(0,1200));
 if(data[0]!==map||data[1]!==tod||!data[2]||g.errors.length) throw Error([data[0],data[1],...g.errors].join(' '));
 if(angle==='play') await g.page.screenshot({path:'frame.jpg',type:'jpeg',quality:90,timeout:140000});
 else fs.writeFileSync('frame.jpg',Buffer.from(data[2],'base64'));
 }
} finally {await g.close()}
