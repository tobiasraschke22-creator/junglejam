const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const url=require('node:url').pathToFileURL;
const gallery=require('./gallery.cjs');
(async()=>{
 const b=await chromium.launch();
 try {
  const img=await b.newPage();
  await img.screenshot({path:'test.jpg',type:'jpeg'});
  fs.writeFileSync('test.html',gallery([['Wald','1.0.24','1.0.25','test.jpg','test.jpg']]));
  for(const javaScriptEnabled of [true,false]){
   const p=await b.newPage({javaScriptEnabled,hasTouch:true,viewport:{width:1100,height:720}});
   await p.goto(url(path.resolve('test.html')).href);
   assert.equal(await p.locator('img:visible').count(),2);
   assert(await p.evaluate(()=>Array.from(document.images).every(i=>i.naturalWidth>0)));
   if(javaScriptEnabled){
    await p.locator('button').tap();
    await p.locator('input').press('ArrowRight');
    assert.equal(await p.locator('.slide').evaluate(el=>el.style.getPropertyValue('--cut')),'51%');
    await p.locator('button').tap();
   }
   await p.setViewportSize({width:390,height:840});
   const boxes=await p.locator('figure').evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect().top));
   assert(boxes[1]>boxes[0]);
   await p.close();
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
