const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const p=await b.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await p.goto(pathToFileURL(process.argv[2]).href+'?test=1&q=low');
    const comfort=async(name,v)=>{await p.click('#btn-options');await p.click('#opt-tabs [data-tab="game"]');await p.locator('#opt-body .field',{hasText:name}).locator('[data-v="'+v+'"]').click();await p.click('#opt-back')};
    const has=c=>p.evaluate(c=>document.documentElement.classList.contains(c),c);
    await comfort('Ruhigere Egoansicht',true);
    await comfort('Treffertext',false);
    await p.reload();
    if(!await has('steady-view') || await has('hit-text')) throw Error('Comfort preferences not saved');
    await comfort('Treffertext',true);
    await p.click('#campaign-open');
    await p.locator('#chapters > button').first().click();
    await p.waitForFunction(()=>window.__game?.flow.is('playing'),null,{timeout:150000});
    await p.evaluate(()=>{
      const c=window.__game;
      const rig=c.ai.bots[0].body?.skeleton;
      if(!rig||rig.bones.length!==12||rig.bones.some(b=>!b.isBone))throw Error('Rig mismatch');
      for(const i of [0,1]){
        const ankle=rig.bones[10+i];
        if(ankle.parent!==rig.bones[8+i]||ankle.name!==['ankle.L','ankle.R'][i]||ankle.position.y>=0)throw Error('Ankle hierarchy');
      }
      const badge=document.querySelector('.h-confirm');
      const send=data=>c.events.emit('hit',{shooter:c.player,...data});
      send({});send({headshot:true});
      if(!badge.textContent.includes('×2'))throw Error('Hit chain');
      send({kill:true});send({});
      if(badge.dataset.rank!=='3')throw Error('Hit priority');
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    });
    await p.waitForSelector('#btn-resume');
    await p.click('#btn-fullscreen');
    await p.waitForFunction(()=>!!document.fullscreenElement);
    await p.click('#btn-fullscreen');
    await p.waitForFunction(()=>!document.fullscreenElement);
    await p.click('#btn-resume');
    await p.waitForFunction(()=>window.__game.flow.is('playing'));
    if(errors.length) throw Error(errors.join(' '));
    console.log('Offline HTML started in Chromium');
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
