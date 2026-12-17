// Runs inside each actual browser session (injected by Playwright).
export function demolition(map){
  const c=window.__game, all=c.structures, b=all[0], hall=map==='eisenwald';
  const V=c.player.position.constructor;
  const tree=all.filter(o=>o.type==='conifer'&&o.x<-25&&o.x>-76&&o.z<-12)
    .sort((a,b)=>Math.hypot(a.x+43,a.z+45)-Math.hypot(b.x+43,b.z+45))[0];
  const patches=[...c.brush.keys()];
  const patch=patches.find(k=>Math.hypot((k%256-128)*2-tree.x,(Math.floor(k/256)-128)*2-tree.z)<5);
  window.target={id:tree.id,x:tree.x,z:tree.z,patch};
  window.vista=kind=>{
    const cam=c.camera;
    if(kind==='forest'){
      cam.position.set(tree.x+3,tree.y+4,tree.z+8);
      cam.lookAt(tree.x,tree.y+4,tree.z);
      cam.fov=72;
    }else{
      cam.position.set(b.x-(hall?19:11),b.y+(hall?14:8),b.z+(hall?15:7));
      cam.lookAt(b.x,b.y+2,b.z);cam.fov=58;
    }
  };
  window.advance=seconds=>{
    for(let i=0;i<seconds*30;i++){
      c.time+=1/30;c.weapons.fx.update(1/30);c.destruct.update(1/30);c.rb.update(1/30);c.world.update(1/30);
    }
  };
  window.level=()=>{
    if(b.dead)throw Error('single RPG flattened the entire structure');
    let shots=0;
    for(const side of [-1,1])for(const offset of (hall?[-4.8,4.8]:[0,2])){
      if(b.dead)break;
      const from=new V(b.x+offset,b.y+1.5,b.z+side*(hall?11.5:6.5));
      c.weapons.fireRocket(c.player,from,new V(0,0,-side),'rpg');
      for(let i=0;i<15;i++)c.weapons.debug.rockets.update(1/60);
      shots++;
    }
    if(!b.dead)throw Error('building still standing '+b.hp);
    return shots;
  };
  window.fell=()=>{
    const p=new V(tree.x+.4,tree.y+.7,tree.z);
    c.weapons.explode(p,9,190,c.player,{structure:520,weapon:'rpg',crater:0});
    if(!tree.dead)throw Error('standing tree');
  };
  window.inspectDamage=()=>{
    const cam=c.camera;
    for(const a of [0,Math.PI,0]){
      cam.rotation.y=a;cam.updateMatrixWorld();c.render.prepareForest();
    }
    const gone=slot=>{
      const m=cam.matrix.clone(),color=c.render.sun.color.clone();
      slot.mesh.userData.readForest(slot.i,m,color);
      return m.elements[0]===0&&m.elements[5]===0&&m.elements[10]===0;
    };
    const screenClear=tree.slots.every(gone);
    const brushClear=patch===undefined || c.brush.get(patch).slots.every(gone);
    const colliders=[...b.solids,...b.panels.map(p=>p.collider)].filter(o=>o.active).length;
    const body={position:new V(b.x-2,b.y+.08,b.z),velocity:new V(),radius:.4,height:1.8,onGround:false};
    for(let i=0;i<32;i++){body.velocity.x=4;body.velocity.y-=.6;c.physics.moveBody(body,1/30);}
    const report={building:b.type,settled:b.settled,colliders,walk:body.position.x-b.x,
      tree:tree.id,screenClear,brushClear,brush:[...c.brush.values()].filter(p=>p.cleared).length,
      state:c.destruct.landscape.snapshot().length};
    if(!b.dead||!b.settled||colliders||b.objects.some(o=>o.visible)||report.walk<1||
      !tree.dead||tree.solids[0].active||!screenClear||!brushClear||!report.brush)
      throw Error(JSON.stringify(report));
    return report;
  };
}
