(async()=>{let b=await require('playwright').chromium.launch({args:['--no-sandbox']});try{let p=await b.newPage({viewport:{width:1024,height:640},hasTouch:true});
await p.route('https://tablet.test/**',r=>r.fulfill({contentType:'text/html',body:'<button id="btn-options"></button><div id="hud"></div>'}));
await p.route('https://tablet.test/audio/context.js',r=>r.fulfill({contentType:'text/javascript',path:'game/js/audio/context.js'}));
await p.goto('https://tablet.test/?tablet=1');
await p.addStyleTag({path:"game/css/hud.css"});
await p.addScriptTag({type:'module',content:require('fs').readFileSync('game/js/input/tablet.js','utf8')+';if(!tablet())document.querySelector("button+button").click();window.s={lookX:0,lookY:0};window.a=pad({settings:{sensitivity:1}},s,()=>{});a(true)'});
await p.waitForSelector('#stick');let r=await p.locator('#stick').boundingBox(),c=await p.context().newCDPSession(p);let touch=(type,...touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});let pt={x:r.x+r.width/2,y:r.y+10,id:1};
await touch('touchStart',pt);
await touch('touchStart',pt,{x:540,y:260,id:2});
await touch('touchMove',pt,{x:595,y:240,id:2});
await p.waitForFunction(()=>s.moveY>.9 && s.lookX>0);
await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
await p.waitForFunction(()=>s.moveY===0 && !s.sprint);
await touch('touchEnd');
await p.getByText('Pause').tap();
await p.waitForFunction(()=>s.moveY===0 && s.pause);console.log("Tablet OK")}finally{await b.close()}})()
