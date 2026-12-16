const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,800))}});
  await p.goto(pathToFileURL(process.argv[2]).href+'?test=1&q=low');
  await p.click('#mark-open');
  await p.locator('#brotherhood > button').nth(3).click();
  for(let i=3;i<6;i++){
   await p.waitForFunction(i=>window.__game?.flow.is('playing')&&window.__game.settings.operation===i,i,{timeout:160000});
   await p.evaluate(i=>{
    const c=window.__game;
    if(c.settings.map!==(i===3?'kiefernbruch':'kiefernbruch-herbst'))throw Error('map');
    const o=c.operation;
    for(let n=0;n<3;n++){
     const {x,z}=o.point;
     const h=c.physics.heightAt(x,z);
     if(c.physics.overlapSphere(x,h+1,z,.35).length)throw Error('Blocked point '+x+','+z);
     c.player.position.set(x,h+.05,z);
     for(let j=0;j<65&&c.match.score[c.player.team]===n;j++)o.update(.1);
    }
    const save=JSON.parse(localStorage.getItem('js-brotherhood-v1'));
    if(!c.match.over||save.mark!==i-2||save.done!==0)throw Error('save');
   },i);
   if(i<5)await p.click('#btn-again',{timeout:90000});
  }
  if(errors.length)throw Error(errors.join(' ').slice(0,800));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
