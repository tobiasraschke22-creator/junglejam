// Damage for the instanced Reforged maps. Do not count one blast once per
// decorative collider. Each structure receives its strongest point of impact.
import * as T from 'three';
const empty=new T.Matrix4().makeScale(0,0,0);
function write(slot,m){
  const {mesh,i}=slot;
  if(mesh.userData.writeForest)mesh.userData.writeForest(i,m);
  else {
    mesh.setMatrixAt(i,m);
    // Geometry belongs to a shared batch. Do not retain a stale partial upload
    // range from an earlier frame when a different building changes.
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.needsUpdate=true;
  }
}
function distance(c,p){
  const dx=p.x-c.cx,dz=p.z-c.cz;
  if(c.kind==='cyl')return Math.hypot(Math.max(0,Math.hypot(dx,dz)-c.r),Math.max(0,c.y0-p.y,p.y-c.y1));
  return Math.hypot(Math.max(0,Math.abs(dx)-c.hx),Math.max(0,Math.abs(dz)-c.hz),Math.max(0,Math.abs(p.y-c.cy)-c.hy));
}

// Detach the original trunk and needles from the visibility grid. One temporary
// batch per material, using the same fall/landing path as the Jungle trees.
function detachTree(ctx,b,group){
  const byMesh=new Map();
  for(const slot of b.slots){
    if(!byMesh.has(slot.mesh))byMesh.set(slot.mesh,[]);
    byMesh.get(slot.mesh).push(slot);
  }
  for(const [mesh,slots] of byMesh){
    const moving=new T.InstancedMesh(mesh.geometry.clone(),mesh.material,slots.length);
    moving.frustumCulled=false;
    const m=new T.Matrix4(),color=new T.Color();
    slots.forEach((slot,i)=>{
      mesh.userData.readForest(slot.i,m,color);
      m.elements[12]-=b.x;m.elements[13]-=b.y;m.elements[14]-=b.z;
      moving.setMatrixAt(i,m);moving.setColorAt(i,color);
      write(slot,empty);
    });
    group.add(moving);
  }
  ctx.forestDirty=true;
}

function caveIn(S,b,instant,angle=0){
  // Losing the base pulls down the supported storey. A previously broken
  // upper floor must never leave floating debris or finish an old animation.
  const generation=b.generation=(b.generation||0)+1;
  if(b.upper){
    const u=b.upper;
    if(!u.dead){u.dead=true;caveIn(S,u,instant,angle);}
    else {
      u.generation++;
      for(const slot of u.slots)write(slot,empty);
      u.settled=true;
    }
  }
  const supported=b.base && !b.base.dead;
  const lag=b.base && !supported ? .38 : 0;
  // A failed wall starts a travelling collapse. Roof bays fall towards the
  // unsupported side. The same angle is carried in the network event.
  const failed=b.supports?.filter(a=>!a.c.active)||[];
  if(failed.length){
    const dx=failed.reduce((v,a)=>v+a.c.cx-b.x,0),dz=failed.reduce((v,a)=>v+a.c.cz-b.z,0);
    if(Math.hypot(dx,dz)>.01)angle=Math.atan2(dz,dx);
  }
  for(const c of b.solids){
    if(!c.active)continue;
    S.dirty.push(S.physics.bounds(c));S.physics.remove(c);
  }
  for(const c of b.panels)for(const part of c.parts)if(part.alive)S.destroyPart(part,{quiet:instant});
  for(const o of b.objects)o.visible=false;
  const blocks=[],m=new T.Matrix4(),q=new T.Quaternion(),scale=new T.Vector3(),pos=new T.Vector3();
  const axis=new T.Vector3(-Math.sin(angle),0,Math.cos(angle));
  // Falling pieces keep their original transform, then settle as low rubble.
  // Limit rubble per building regardless of the quality-specific decoration.
  let stones=0;
  b.slots.forEach((slot,i)=>{
    if(slot.broken){write(slot,empty);return;}
    const start=slot.original.clone();
    const x=start.elements[12],z=start.elements[14],y=start.elements[13];
    const g=supported?b.y:S.physics.heightAt(x,z);
    const keep=stones<32 && / (brick|stone|tile|box|bark)$/.test(slot.mesh.name) && y>g+.4;
    const rest=keep?new T.Matrix4():empty;
    if(keep){
      stones++;
      const a=i*2.39996,u=x+Math.sin(a)*1.6,v=z+Math.cos(a)*1.6;
      pos.set(u,(supported?b.y:S.physics.heightAt(u,v))+.035,v);
      q.setFromEuler(new T.Euler(.12*Math.sin(a),a,.16*Math.cos(a)));
      rest.compose(pos,q,scale.set(.38+.34*Math.abs(Math.sin(a)),.12+.09*Math.abs(Math.cos(a)),.42));
    }
    const span=(x-b.x)*Math.cos(angle)+(z-b.z)*Math.sin(angle);
    const delay=lag+Math.max(0,.18-.026*span)+.015*(i%5)+Math.min(.65,Math.max(0,y-g)*.045);
    blocks.push({slot,start,rest,delay,drop:Math.max(.05,y-g),sign:i%2?1:-1});
  });
  const settle=()=>{for(const r of blocks)write(r.slot,r.rest);b.settled=true;};
  if(instant){settle();return;}
  S.sound('debris',new T.Vector3(b.x,b.y,b.z));
  S.fx.dust(b.x,b.y+1,b.z,14,[.48,.39,.31],2,5);
  let time=0;
  S.anims.push(dt=>{
    if(generation!==b.generation)return true;
    time+=dt;
    let pending=false;
    for(const r of blocks){
      if(r.done)continue;
      const t=time-r.delay;
      if(t<0){pending=true;continue;}
      const fall=4.905*t*t;
      if(fall>=r.drop){write(r.slot,r.rest);r.done=true;continue;}
      pending=true;
      m.makeRotationAxis(axis,-Math.min(1.45,t*t*(.57+.1*r.sign))).multiply(r.start);
      m.elements[14]=r.start.elements[14]+Math.sin(angle)*fall*.18;
      m.elements[12]=r.start.elements[12]+Math.cos(angle)*fall*.18;
      m.elements[13]=r.start.elements[13]-fall;
      write(r.slot,m);
    }
    if(!pending){settle();S.fx.dust(b.x,b.y+.3,b.z,9,[.46,.4,.32],1.3,4);}
    return !pending;
  });
}

export function buildLandscape(S){
  const {ctx}=S, all=ctx.structures.concat(ctx.structures.filter(b=>b.upper).map(b=>b.upper)), history=new Map();
  const isGuest=()=>ctx.net?.role==='guest';
  all.forEach((b,id)=>{
    b.id=id;b.maxHp=b.hp;
    // Keep an immutable transform for every static structural piece. A damaged
    // support or a partial GPU upload must never become the collapse's source.
    if(b.type!=='conifer')for(const slot of b.slots){
      slot.original=new T.Matrix4();slot.mesh.getMatrixAt(slot.i,slot.original);
    }
  });
  // Load-bearing facade sections lose their attached shutters, glass and trim.
  // Stable indices come from physics shapes, never the number of decorations.
  const supports=new Map();
  for(const b of all){
    if(!['cottage','hall','sawmill','block','upper'].includes(b.type))continue;
    b.supports=[];
    for(const c of b.solids){
      if(c.kind==='cyl'||c.hy<1.6 || (b.type==='hall'&&c.data.material!=='stone'))continue;
      const key=80000+b.id*64+b.supports.length;
      const support={key,c,owner:b,hp:b.type==='hall'?680:540,slots:[]};
      b.supports.push(support);supports.set(key,support);c.data.support=support;
    }
    const m=new T.Matrix4(),v=new T.Vector3();
    for(const s of b.slots){
      s.mesh.getMatrixAt(s.i,m);v.setFromMatrixPosition(m);
      const a=b.supports.find(a=>distance(a.c,v)<.39 && v.y<b.y+a.c.hy*2+.1);
      if(a)a.slots.push(s);
    }
  }
  function breakSupport(a,instant){
    const {c,owner:b}=a;
    if(!c.active||b.dead)return;
    S.dirty.push(S.physics.bounds(c));S.physics.remove(c);
    for(const s of a.slots){write(s,empty);s.broken=true;}
    if(!instant){
      S.fx.dust(c.cx,c.cy,c.cz,7,[.56,.43,.32],1.2,2);
      S.sound('debris',new T.Vector3(c.cx,c.cy,c.cz));
    }
  }
  function clearPatch(key){
    const patch=ctx.brush.get(key);
    if(patch){
      for(const slot of patch.slots)write(slot,empty);
      ctx.forestDirty=true;patch.cleared=true;
    }
    const tex=ctx.forestGround, n=tex.image.width;
    const x=(key%256-128)*2+(n-1)/2,z=(Math.floor(key/256)-128)*2+(n-1)/2;
    for(let i=x;i<=x+2;i++)for(let j=z;j<=z+2;j++)
      if(i>=0&&i<n&&j>=0&&j<n)tex.image.data[2*(j*n+i)+1]=0;
    tex.needsUpdate=true;
  }
  function apply(id,angle,instant=false){
    if(!Number.isInteger(id)||history.has(id)||!Number.isFinite(angle))return;
    if(supports.has(id))breakSupport(supports.get(id),instant);
    else if(id>=10000&&id<75536)clearPatch(id-10000);
    else {
      const b=all[id];if(!b)return;
      if(b.dead){history.set(id,angle);return;}
      b.dead=true;
      if(b.type==='conifer'){
        const tree={x:b.x,y:b.y,z:b.z,H:b.height,r:b.solids[0].r,alive:true,hp:1,
          collider:b.solids[0],parts:[],detach:group=>detachTree(ctx,b,group),instant};
        ctx.forestFall(tree,{x:b.x-Math.cos(angle),z:b.z-Math.sin(angle)});
      }else caveIn(S,b,instant,angle);
    }
    history.set(id,angle);
  }
  function commit(changes){
    const delta=[];
    for(const [id,angle] of changes)if(!history.has(id)){
      apply(id,angle);delta.push([id,angle]);
    }
    if(delta.length)ctx.events.emit('landscapeDamage',delta);
  }
  function hitSupport(c,amount,out){
    const a=c.data.support;
    if(!a||!c.active||a.hp<=0)return;
    a.hp-=amount;
    if(a.hp<=0)out.push([a.key,0]);
  }
  function hurt(b,amount,dir,out){
    if(!b||b.dead||!(amount>0))return;
    b.hp-=amount;
    const failed=b.supports?.filter(a=>a.hp<=0).length||0;
    if(b.hp<=0 || (failed && 2*failed>=b.supports.length)){
      const angle=Math.atan2(dir?.z||0,dir?.x||0);
      out.push([b.id,angle]);
    }else if(b.type!=='conifer'&&b.hp<b.maxHp*.55&&!b.damaged){
      b.damaged=true;
      S.fx.dust(b.x,b.y+2,b.z,6,[.52,.46,.39],1.2,3);
      for(const {mesh,i} of b.slots){
        const color=new T.Color();mesh.getColorAt(i,color);
        mesh.setColorAt(i,color.multiplyScalar(.68));mesh.instanceColor.needsUpdate=true;
      }
    }
  }
  return {
    snapshot:()=>Array.from(history),
    apply(rows,instant){if(Array.isArray(rows))for(const r of rows)if(Array.isArray(r))apply(r[0],r[1],instant);},
    hit(c,amount,dir){
      if(isGuest()||!c.active)return false;
      const out=[];
      hitSupport(c,amount,out);
      hurt(c.data.structure,amount,dir,out);
      commit(out);
      return out.length>0;
    },
    blast(p,r,damage){
      if(isGuest()||!(r>0&&damage>0))return;
      const hits=new Map(),out=[];
      for(const c of S.physics.overlapSphere(p.x,p.y,p.z,r)){
        const b=c.data?.structure;if(!b||b.dead)continue;
        const amount=damage*(1-distance(c,p)/r);
        hitSupport(c,amount,out);
        hits.set(b,Math.max(hits.get(b)||0,amount));
      }
      for(const [b,d] of hits)hurt(b,d,{x:b.x-p.x,z:b.z-p.z},out);
      const reach=Math.min(32,r*.95);
      for(let x=Math.floor((p.x-reach)/2);x<=Math.floor((p.x+reach)/2);x++)
        for(let z=Math.floor((p.z-reach)/2);z<=Math.floor((p.z+reach)/2);z++){
          const u=2*x+1,v=2*z+1;
          if(Math.hypot(u-p.x,v-p.z)>reach||Math.abs(p.y-S.physics.heightAt(u,v))>r+2)continue;
          out.push([10000+x+128+(z+128)*256,0]);
        }
      commit(out);
    }
  };
}
