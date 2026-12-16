const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const p=await b.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await p.goto(pathToFileURL(process.argv[2]).href+'?test=1&q=low');
    await p.click('#campaign-open');
    await p.locator('#chapters > button').first().click();
    await p.waitForFunction(()=>window.__game?.flow.is('playing'),null,{timeout:150000});
    await p.evaluate(()=>{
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
