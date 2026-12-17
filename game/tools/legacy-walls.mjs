import {openGame} from './lib.mjs';
for (const map of ['jungle','berlin']) {
  const g=await openGame({query:'map='+map+'&q=low&m=sandbox'});
  try {
    if(!await g.waitStart(180000))throw Error(g.errors.join());
    console.log(await g.page.evaluate(map=>{
      const c=window.__game;
      c.paused=true;
      const hut=map==='jungle';
      const obj=c.destruct._core.objs.find(o=>o.type===(hut?'hut':'apt'));
      const part=obj.parts.find(p=>p.kind===(hut?'plank':'pier') && p.cell && p.alive);
      const cell=part.cell;
      if(c.settings.map!==map||!cell.collider.active)throw Error('wrong baseline');
      c.destruct.explode(part.pos.clone(),5,1100,c.player);
      if(!cell.dead||cell.collider.active||part.alive)throw Error('legacy wall still blocking');
      return {map,kind:part.kind,removed:cell.dead};
    },map));
    if(g.errors.length)throw Error(g.errors.join());
  }finally{await g.close();}
}
