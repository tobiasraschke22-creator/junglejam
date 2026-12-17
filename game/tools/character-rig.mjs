// Geometry and pose regression without a GPU. Browser renders remain a separate check.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(id,ctx,next){
  if(id.startsWith('three/addons/'))return {url:new URL('../vendor/three/examples/jsm/'+id.slice(13),import.meta.url).href,shortCircuit:true};
  if(id==='three')return {url:new URL('../vendor/three/build/three.module.min.js',import.meta.url).href,shortCircuit:true};
  return next(id,ctx);
}});
const T=await import('../vendor/three/build/three.module.min.js');
const {getTemplates,makeBotMaterial}=await import('../js/ai/body-geo.js');
const {BotBody}=await import('../js/ai/body.js');
const {PLAYER}=await import('../js/config.js');
const noop=()=>{},canvas=new Proxy({},{get:()=>noop});
globalThis.document={createElement:()=>({getContext:()=>canvas})};
const templates=getTemplates();
for(const [name,g] of Object.entries(templates)){
  const p=g.attributes.position,w=g.attributes.aHead;
  assert(p.array.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite));
  assert.equal(p.count,w.count);
  if(['fore','shin','boot'].includes(name)){
    assert(w.array.some(v=>v<-.99)&&w.array.some(v=>v<-.1&&v>-.9),name+' missing blended joints');
  }else assert(w.array.every(v=>v>=0));
}
for(const rich of [false,true]){
  const m=makeBotMaterial(rich),shader={
    vertexShader:'#include <common>\n#include <color_vertex>\n#include <beginnormal_vertex>\n#include <begin_vertex>',
    fragmentShader:'#include <common>\n#include <emissivemap_fragment>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <opaque_fragment>'
  };
  m.onBeforeCompile(shader);
  assert(shader.vertexShader.includes('rotateJoint(transformed,aLook)'));
  assert(shader.vertexShader.includes('rotateJoint(objectNormal,aLook)'));
}
const body=new BotBody('B',null,'Test','');
const actor={id:1,position:new T.Vector3(),velocity:new T.Vector3(),yaw:0,pitch:0,height:PLAYER.height,onGround:true,alive:true,sprinting:false,aimRaised:0,reloadFrac:0,leanOffset:new T.Vector3(),rpgT:0};
for(const weapon of ['rifle','pistol','sniper']){
  body.weaponId=weapon;
  for(const [name,speed,side,crouch,air,aim,reload] of [
    ['idle',0,0,false,false,0,0],['walk',2.4,0,false,false,0,0],
    ['run',5.8,0,false,false,0,0],['strafe',0,3,false,false,1,0],
    ['crouch',1.8,0,true,false,1,0],['jump',2,0,false,true,1,0],
    ['reload',0,0,false,false,1,.43],['land',0,0,false,false,0,0]
  ]){
    actor.velocity.set(side,air?-4:0,-speed);
    actor.height=crouch?PLAYER.crouchHeight:PLAYER.height;
    actor.onGround=!air;actor.sprinting=speed>4;actor.aimRaised=aim;actor.reloadFrac=reload;
    for(let i=0;i<30;i++)body.update(1/60,actor,new T.Vector3());
    body.root.updateMatrixWorld(true);
    for(const bone of body.skeleton.bones)assert(bone.matrixWorld.elements.every(Number.isFinite),weapon+' '+name);
    for(const bone of [...body.elbow,...body.shin,...body.ankle])assert(Math.abs(bone.quaternion.length()-1)<1e-5);
  }
}
body.doFlinch(actor,new T.Vector3(1,1,1));
body.update(.016,actor,camForTest());
assert(body.flinchS>0);
body.die(.7,.5,actor.yaw);
for(let f=0;f<50;f++)body.update(1/60,actor,camForTest());
assert(body.dead&&Math.abs(body.tilt.rotation.x)>1.3);
body.reset();assert(!body.dead&&body.tilt.rotation.z===0);
function camForTest(){return new T.Vector3(0,1.6,4)}
console.log('Character templates, blended joint weights and 24 poses OK');
const {createBotRenderer}=await import('../js/ai/instancing.js');
const cam=new T.PerspectiveCamera(70,1.5,.1,100);cam.position.set(0,1.6,4);cam.lookAt(0,1,0);
const b={...actor,body,team:'B',classId:'engineer',position:new T.Vector3()};
body.root.visible=true;
const context={camera:cam,quality:{key:'medium',viewDist:100},scene:new T.Scene(),player:{team:'A'}};
const renderer=createBotRenderer({ctx:context,bots:[b]},makeBotMaterial(false));
renderer.update();
for(const [meshKey,bones] of [['fore',body.elbow],['shin',body.shin],['boot',body.ankle]]){
  const mesh=renderer.meshes[meshKey],a=mesh.geometry.attributes.aLook.array;
  assert.equal(mesh.count,2);
  for(let i=0;i<2;i++){
    const q=bones[i].quaternion.clone().invert().normalize(),sign=q.w<0?-1:1;
    assert(Math.abs(a[i*3]-q.x*sign)<1e-6&&Math.abs(a[i*3+1]-q.y*sign)<1e-6&&Math.abs(a[i*3+2]-q.z*sign)<1e-6);
  }
}
b.position.set(0,0,-80);body.root.position.copy(b.position);
renderer.update();
assert.equal(renderer.meshes.far.count,1);
assert.equal(renderer.meshes.fore.count,0);
console.log('Instanced joint data and distant LOD OK');
