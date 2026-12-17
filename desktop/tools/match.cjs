const { _electron } = require('playwright');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
  const root=path.resolve('dist/win-unpacked');
  const exe=fs.readdirSync(root).find(n=>/^Jungle.*\.exe$/i.test(n));
  if(!exe)throw Error('Missing Windows executable');
  const app=await _electron.launch({executablePath:path.join(root,exe),args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-gpu-rasterization'],timeout:90000});
  try{
    const p=await app.firstWindow(),errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,200))});
    p.on('requestfailed',r=>console.log('failed',r.url().slice(0,110)));
    await p.locator('#btn-play').waitFor({timeout:60000});
    await app.evaluate(({BrowserWindow})=>{
      const w=BrowserWindow.getAllWindows()[0];
      w.setSize(980,560);w.show();w.focus();
      return w.loadURL('app://game/index.html?test=1&autostart=1&m=tdm&map=kiefernbruch&q=low&t=5');
    });
    for(let i=0;i<45;i++){
      const state=await p.evaluate(()=>{
        const c=window.__game;
        return {url:location.href,mode:c?.settings.mode,map:c?.settings.map,playing:c?.flow.is('playing'),bots:c?.ai?.bots.length,time:c?.time,body:document.body.innerText.slice(0,140)};
      });
      console.log(state);
      if(errors.length)throw Error(errors.join());
      if(state.mode==='tdm'&&state.map==='kiefernbruch'&&state.playing&&state.bots===9&&state.time>0){console.log('WINDOWS MATCH OK',exe);return}
      await new Promise(resolve=>setTimeout(resolve,2000));
    }
    throw Error('Match did not advance');
  }finally{await app.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
