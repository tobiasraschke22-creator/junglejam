const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const p=await b.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await p.goto(pathToFileURL(process.argv[2]).href+'?test=1&q=low');
    await p.click('#brother-open');
    await p.locator('#brotherhood > button').first().click();
    for(const [index,timeout] of [[0,false],[1,true],[1,false],[2,false]]){
      await p.waitForFunction(i=>window.__game?.flow.is('playing')&&window.__game.settings.operation===i,index,{timeout:150000});
      await p.evaluate(({index,timeout})=>{
        const c=window.__game,o=c.operation,m=c.match,team=c.player.team;
        function check(ok,msg){if(!ok)throw Error(msg)}
        const state=()=>JSON.parse(localStorage.getItem('js-brotherhood-v1'));
        const buttons=document.querySelectorAll('#op-control button');
        check(new Set(c.ai.bots.filter(b=>b.team===team).map(b=>b.personality)).size===4,'roles');
        const allies=c.ai.bots.filter(b=>b.team===team);
        check(new Set(allies.map(b=>b.profile.style)).size===4,'styles');
        check(new Set([c.player,...allies].map(b=>b.classId)).size===4,'classes');
        buttons[0].click();check(o.mode===1,'command');
        if(!index){
          buttons[1].click();
          const {x,z}=o.point;
          c.events.emit('destroyed',{bounds:{minX:x,maxX:x,minZ:z,maxZ:z}});
          check(o.point.z!==z,'reroute');
        }
        if(index===1)check(o.point.x>0,'route persistence');
        if(timeout){
          m.update(361);
          check(m.over&&m.winner!==team&&state().done===1,'timeout');
          return;
        }
        for(let stage=0;stage<3;stage++){
          if(index===1)check(o.rainTarget===[.34,1,.06][stage],"weather");
          const {x,z}=o.point;
          c.player.position.set(x,c.physics.heightAt(x,z)+0.05,z);
          for(let k=0;k<65&&m.score[team]===stage;k++)o.update(.1);
          check(m.score[team]===stage+1,'stage '+stage);
        }
        check(m.over&&m.winner===team&&state().done===index+1,'completion');
        check(document.querySelectorAll('#team-review p').length===4,'review');
        check(JSON.parse(localStorage.getItem('js-squad-v1')).A0.rounds>=index+1,'squad save');
        check(state().xp[c.player.classId]>=3,'mastery');
      },{index,timeout});
      if(index<2)await p.click('#btn-again',{timeout:90000});
    }
    if(errors.length)throw Error(errors.join(', '));
    console.log('Brotherhood OK');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
