import {landscape,collapse} from './land.js';
import * as THREE from 'three';
import { CLASSES } from '../classes/defs.js';
const KEY='js-brotherhood-v1', NEXT=KEY+'-next';
const missions=[
 ['Funkschatten','day','clear','Aktiviere das Relais. Die Wahl der Route bestimmt den nächsten Einsatz.'],
 ['Flutzeichen','dusk','rain','Berge die Daten am Relais und bring sie zum Tempel.'],
 ['Heimweg','night','clear','Hol die Daten am Tempel ab und kehre ins Lager zurück.'],
 ['Die letzte Fahrt','day','clear','Am 17. Oktober 1991 fuhr der letzte Bus. Finde die Liste im Konsum und prüfe das Kirchenbuch.'],
 ['Im Nebel','dusk','rain','Die Familien zogen gemeinsam fort. Folge den Markierungen der Försterin vom Friedhof bis zur Datsche.'],
 ['Das Tonband','night','clear','Ein Band aus dem Sägewerk verweist auf die Gärten am Teich. Bring es zum Ortsschild.']
];
const rank=x=>x>=12?'Meister':x>=6?'Veteran':x>=3?'Spezialist':'Anwärter';
const roles=['Späher','Begleiter','Sammler','Anker'];
function load(){
 let d={};try{d=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
 const xp={};
 for(const id of Object.keys(CLASSES)) xp[id]=Number.isSafeInteger(d.xp?.[id])?Math.min(9999,Math.max(0,d.xp[id])):0;
 return {land:landscape(d.land),mark:Number.isInteger(d.mark)?Math.min(3,Math.max(0,d.mark)):0,done:Number.isInteger(d.done)?Math.min(3,Math.max(0,d.done)):0,east:d.east===true,xp};
}
function save(d){try{localStorage.setItem(KEY,JSON.stringify(d));return true}catch{return false}}
function button(text,action){
 const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;return b;
}
export function operations(start,read){
 const d=load(), dialog=document.createElement('dialog');
 const launch=i=>{
  if(i>=3&&d.land.wind===null){d.land.wind=Math.random()<.5?0:1;save(d)}
  return start({...read(),land:i>=3?{...d.land,fallen:[...d.land.fallen],phase:d.mark}:null,operation:i,map:i<3?'jungle':i===3?'kiefernbruch':'kiefernbruch-herbst',mode:'tdm',teamSize:5,timeOfDay:missions[i][1],weather:i>=3?'rain':missions[i][2]});
 };
 dialog.id='brotherhood';
 dialog.innerHTML='<header>MINI-KAMPAGNE  /  5 GEGEN 5</header><h2>Brotherhood</h2><p>Bleib im Leuchtkreis, bis er gefüllt ist. Verbündete beschleunigen den Fortschritt. Im Pausenmenü steuerst du den Trupp.</p>';
 document.body.append(dialog);
 missions.forEach(([title,,,brief],i)=>{
  if(i===3){const h=document.createElement('h2');h.textContent='Operation Stille Mark';dialog.append(h)}
  const b=button('',()=>{dialog.close();launch(i)});
  const n=i%3,done=i<3?d.done:d.mark;
  b.disabled=n>done;
  b.innerHTML='<strong>'+(n<done?'✓ ':'')+(n+1)+' · '+title+'</strong><small>'+brief+'</small>';
  dialog.append(b);
 });
 const stats=document.createElement('p');
 stats.textContent='KLASSENMEISTERSCHAFT · 3 / 6 / 12 Punkte\n'+Object.entries(d.xp).map(([id,x])=>CLASSES[id].name+' · '+rank(x)+' · '+x).join('\n');
 const weather=button('',()=>{
  const old=d.land;
  d.land={wind:old.wind===0?1:0,fallen:[]};
  if(!save(d)){d.land=old;weather.textContent='Speichern fehlgeschlagen';return}
  describe();
 });
 function describe(){
  weather.textContent=(d.land.wind===null?'Zufälliger Wind':d.land.wind?'Ostwind':'Westwind')+' · '+d.land.fallen.length+'/4 Mauern beschädigt · '+(d.land.ruins?.length||0)+' Gebäude zerstört · Wind wechseln und Mauern wiederherstellen (inkl. Gebäude)';
 }
 describe();
 dialog.append(weather,stats,button('Zurück',()=>dialog.close()));
 const open=button('BROTHERHOOD · '+d.done+'/3',()=>{dialog.showModal();dialog.scrollTop=0});
 open.id='brother-open';document.getElementById('campaign-open').after(open);
 const mark=button('STILLE MARK · '+d.mark+'/3',()=>{dialog.showModal();dialog.querySelectorAll('h2')[1].scrollIntoView();});
 mark.id='mark-open';open.after(mark);
 let next=null;
 return {
  resume(){
   try{
    const v=sessionStorage.getItem(NEXT);sessionStorage.removeItem(NEXT);
    if(v!==null && /^[0-5]$/.test(v) && +v%3<=(+v<3?d.done:d.mark)){launch(+v);return true}
   }catch{}
   return false;
  },
  again(){
   if(next===null)return false;
   try{sessionStorage.setItem(NEXT,String(next))}catch{}
   location.reload();return true;
  },
  attach(ctx){
   const i=ctx.settings.operation;
   if(!Number.isInteger(i)||!missions[i])return null;
   if(i>=3&&ctx.destruct?.landscape){
    // Stable map coordinates survive decoration and quality changes.
    const tag=b=>b.type+'@'+Math.round(b.x)+','+Math.round(b.z);
    const buildings=ctx.structures.filter(b=>b.type!=='conifer');
    const lost=new Set(d.land.ruins||[]);
    ctx.destruct.landscape.apply(buildings.filter(b=>lost.has(tag(b))).map(b=>[b.id,0]),true);
    ctx.events.on('landscapeDamage',()=>{
      if(ctx.match.over||!ctx.flow.is('playing'))return;
      const before=lost.size;
      for(const b of buildings)if(b.dead)lost.add(tag(b));
      if(lost.size!==before){d.land.ruins=[...lost];save(d)}
    });
   }
   return createRoute(ctx,i,d,(won,east)=>{
    if(won&&i>=3)d.mark=Math.max(d.mark,i-2);
    if(won&&i<3){d.done=Math.max(d.done,i+1);if(i<2)d.east=east}
    const ok=save(d);
    next=won&&ok&&i%3<2?i+1:i;
    const b=document.getElementById('btn-again');
    b.textContent=next!==i?'Weiter · '+missions[next][0]:'Einsatz wiederholen';
    const msg=document.createElement('p');
    msg.textContent=(won?(i===5?'Stille Mark · Das Tonband bestätigt die Evakuierung nach dem Moorbrand. Alle 47 Bewohner kamen in Waldmühle an.':i===2?'Brotherhood abgeschlossen':'Route gesichert'):'Zeit abgelaufen')+(ok?'':' · Speichern fehlgeschlagen');
    b.before(msg);
   });
  }
 };
}
function route(i,east){
 if(i>=3)return [
  [[3,-31,'Fahrplan lesen'],[-12,-11,'Liste im Konsum'],[-5,10,'Kirchenbuch']],
  [[-31,10,'Familiennamen'],[-49,0,'Markierung am Forstweg'],[-60,10,'Schlüssel in der Datsche']],
  [[35,46,'Tonband im Sägewerk'],[31,2,'Notiz am Teichweg'],[-2,-36,'Tonband abspielen']]
 ][i-3].map(([x,z,name])=>({x,z,name}));
 const fork=east?[32,-62,'Ostpfad']:[-38,-64,'Westpfad'];
 const relay=east?[47,-40,'Flussrelais']:[-55,-30,'Waldrelais'];
 const shrine=[0,-26,'Tempelzugang'];
 return [[[0,-60,'Signal finden'],fork,relay],[fork,relay,shrine],[shrine,[4,-40,'Daten sichern'],[0,-83,'Basislager']]][i].map(([x,z,name])=>({x,z,name}));
}
function beacon(ctx){
 const group=new THREE.Group(),mint=0x75ffce;
 const flat=new THREE.MeshBasicMaterial({color:mint,side:THREE.DoubleSide});
 const ring=new THREE.Mesh(new THREE.RingGeometry(5.6,6,96),flat);
 ring.rotation.x=-Math.PI/2;ring.position.y=0.28;
 const pillar=new THREE.Mesh(new THREE.CylinderGeometry(0.65,0.27,11,8),new THREE.MeshBasicMaterial({color:mint,transparent:true,opacity:0.23,depthWrite:false}));
 pillar.position.y=5.5;
 const gem=new THREE.Mesh(new THREE.OctahedronGeometry(0.72),flat);gem.position.y=3;
 group.add(ring,pillar,gem);ctx.scene.add(group);
 return {group,gem,flat,pillar,ring};
}

function createRoute(ctx,i,data,complete){
 const {player:p,match,ai,scene}=ctx;
 const team=p.team;
 let stage=0,east=data.east,nodes=route(i,east),progress=0,mode=0,age=0,changed=false,notice='',noticeTime=0;
 const friends=ai.bots.filter(b=>b.team===team);
 friends.forEach((b,j)=>b.personality=roles[j%roles.length]);
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const light=beacon(ctx);
 const arc=new THREE.Mesh(new THREE.RingGeometry(5.2,5.55,64),new THREE.MeshBasicMaterial({color:0xffe6a3,side:THREE.DoubleSide}));
 arc.geometry.setDrawRange(0,0);arc.rotation.x=-Math.PI/2;arc.position.y=.32;light.group.add(arc);
 const hud=document.createElement('section');
 hud.id='op-hud';hud.innerHTML='<small></small><strong></strong><progress max="1"></progress><span></span>';
 document.body.append(hud);
 const [top,title,bar,detail]=hud.children;
 const controls=document.createElement('section');controls.id='op-control';
 const roster=document.createElement('small');
 roster.textContent=friends.map(b=>b.name+' · '+b.personality).join('  /  ');
 const modes=['Eigene Rollen','Bei mir bleiben','Zum Ziel'];
 const tell=text=>{notice=text;noticeTime=4};
 const reset=()=>{
  for(const b of friends)if(!b.target){b.goalActive=false;b.hasGoal=false;b.path=null;b.holdT=0}
 };
 const move=()=>{
  const t=nodes[stage];
  light.group.position.set(t.x,ctx.physics.heightAt(t.x,t.z)+0.05,t.z);
  // Rings lie in local XY, rotated onto world XZ. Fit once per station.
  for(const mesh of [light.ring,arc]){
   const vertices=mesh.geometry.attributes.position;
   for(let v=0;v<vertices.count;v++){
    const y=ctx.physics.heightAt(t.x+vertices.getX(v),t.z-vertices.getY(v));
    vertices.setZ(v,y-light.group.position.y);
   }
   vertices.needsUpdate=true;
   mesh.geometry.computeBoundingSphere();
  }
  arc.geometry.setDrawRange(0,6*Math.floor(progress*64));
  reset();
 };
 const command=button('',()=>{
  mode=(mode+1)%3;ai.S.orders.cancel(team);coordinate();reset();label();
  const voice=friends.find(b=>b.alive&&b.profile);
  tell(voice?voice.name+' · '+(mode===1?'Bin bei dir.':mode===2?'Auf dem Weg zum Ziel.':voice.profile.answer):modes[mode]);
 });
 const swap=button('',()=>{
  if(i!==0||stage>0)return;
  east=!east;nodes=route(i,east);label();tell(east?'Ostpfad gewählt':'Westpfad gewählt');
 });
 function label(){
  command.textContent='Trupp · '+modes[mode]+' ↻';
  swap.textContent='Route · '+(east?'Ost':'West')+' ↻';swap.hidden=i!==0||stage>0;
 }
 controls.append(roster,command,swap);document.getElementById('btn-resume').after(controls);
 label();move();
 match.scoreLimit=3;match.timeLeft=360;
 // A destroyed structure inside the active sector invalidates this station once per mission.
 ctx.events.on('destroyed',({bounds:b})=>{
  if(i>=3&&b&&!match.over&&ctx.flow.is('playing')&&collapse(data.land,b)){
   tell(save(data)?'Mauer beschädigt · Durchgang ab nächstem Einsatz':'Speichern fehlgeschlagen');
  }
  if(i>=3||!b||changed||match.over||stage>=3||!ctx.flow.is('playing'))return;
  const t=nodes[stage];
  if(Math.hypot((b.minX+b.maxX)/2-t.x,(b.minZ+b.maxZ)/2-t.z)>10)return;
  changed=true;
  const replacement=t.x<-10?[-46,-48]:t.x>10?[40,-51]:[-19,-62];

  nodes[stage]={x:replacement[0],z:replacement[1],name:'Ersatzstation'};
  light.flat.color.setHex(0xffbb60);move();tell('Strukturschaden · Ziel verlegt');
 });
 let interval=28+Math.random()*32,front=0;
 const wind=data.land.wind||0;
 const strength=()=>[.02,.52,1,.12][(wind*2+i-3+stage+front)%4];
 const forecast=()=>tell(strength()>.75?'Starkregen · Sicht nimmt ab':strength()>.25?'Schauer über dem Dorf':'Der Himmel klart auf');
 if(i>=3)tell((wind?'Ostwind':'Westwind')+' · '+(data.mark>=2?'Beide Hofwege offen':wind?'Östlicher Hof offen':'Westlicher Hof offen'));
 // An optional detour uses existing, navigable landmarks. No change to the main route.
 const clue=i>=3?[[0,0,'Dorfanger'],[-12,-11,'Konsum'],[3,-31,'Haltestelle']][i-3]:null;
 let found=false;
 const direction=new THREE.Vector3();
 let uiTime=0,nearby=0,think=0;
 const intentions=new Map();
 function coordinate(){
  const target=nodes[stage];
  const waiting=dist(p.position,target)>20;
  const collecting=friends[2]?.alive;
  for(const [j,b] of friends.entries()){
   if(!b.alive){intentions.delete(b);continue}
   let key='Ziel';
   if(mode===1&&p.alive)key='Begleiten';
   if(mode===0){
    if(j===0&&progress>.65&&nodes[stage+1]&&nearby>=2)key='Vorerkunden';
    if(j===1&&p.alive)key='Begleiten';
    if(p.alive&&p.health<40&&b.classId==='medic')key='Begleiten';
    if(j===2||j===3&&!collecting)key='Sammeln';
    if(j===3&&collecting&&waiting&&p.alive)key='Aufschließen';
   }
   const prev=intentions.get(b);
   if(prev&&prev!==key&&noticeTime<=0&&mode===0){
    if(j===3&&key==='Sammeln')tell(b.name+' · Ich übernehme das Sammeln.');
    if(key==='Vorerkunden')tell(b.name+' · Ich prüfe die nächste Station.');
   }
   intentions.set(b,key);
   const moving=key==='Begleiten'||key==='Aufschließen';
   if(!b.target&&(key!==prev||(moving&&Math.hypot(b.gx-p.position.x,b.gz-p.position.z)>10))){
    b.goalActive=false;b.hasGoal=false;b.path=null;b.holdT=0;
   }
  }
  roster.textContent=friends.map(b=>b.name+' · '+b.profile.style+' · '+b.personality+' / '+(intentions.get(b)||'wartet')).join('  ·  ');
 }
 return {
  get point(){return nodes[stage]},
  get mode(){return mode},
  get rainTarget(){return i>=3?strength():i===1 ? (stage===0 ? .34:stage===1?1:.06) : undefined},
  goal(bot){
   if(bot.team!==team || !nodes[stage] || match.over)return null;
   const j=friends.indexOf(bot);if(j<0)return null;
   const dest=nodes[stage];
   const key=intentions.get(bot);
   const follow=mode===1||mode===0&&(key==='Begleiten'||key==='Aufschließen');
   const scout=mode===0&&key==='Vorerkunden'&&nodes[stage+1];
   const anchor=scout||(follow&&p.alive?p.position:dest);
   const a=j*Math.PI/2+stage*.48,r=key==='Sammeln'?1.5:[4,2.4,1.8,5][j%4];
   return {x:anchor.x+Math.cos(a)*r,z:anchor.z+Math.sin(a)*r,mode:'squadFollow'};
  },
  update(dt){
   if(match.over||stage>=3)return;
   if(i>=3&&(interval-=dt)<=0){
    front=(front+1)%4;forecast()
    interval=28+Math.random()*32;
   }
   age+=dt;noticeTime-=dt;uiTime-=dt;
   const t=nodes[stage],distance=dist(p.position,t);
   nearby=friends.filter(b=>b.alive&&dist(b.position,t)<9).length;
   if((think-=dt)<=0){think=.75;coordinate()}
   light.gem.rotation.y+=dt*1.5;light.gem.position.y=3+Math.sin(ctx.time*2)*0.22;
   if(clue&&!found&&p.alive&&Math.hypot(p.position.x-clue[0],p.position.z-clue[1])<4&&Object.hasOwn(data.xp,p.classId)){
    found=true;data.xp[p.classId]+=2;
    tell(save(data)?['Fahrkarte','Kassenbuch','Kassettenhülle'][i-3]+' gefunden · +2 Klassenpunkte':'Speichern fehlgeschlagen');
   }
   const active=p.alive&&distance<=6&&Math.abs(p.position.y-light.group.position.y)<4;
   if(active)progress+=dt*(1+0.35*Math.min(nearby,3))/6;
   else progress=Math.max(0,progress-dt*0.045);
   if(progress>=1){
    for(const b of friends)if(b.alive&&dist(b.position,t)<9)b.visits=(b.visits||0)+1;
    const id=p.classId,bonus=nearby>0?2:1;
    if(Object.hasOwn(data.xp,id)){
     data.xp[id]+=bonus;
     tell(save(data)?CLASSES[id].name+' +'+bonus+' · '+rank(data.xp[id]):'Speichern fehlgeschlagen');
    }
    const token=new THREE.Mesh(light.gem.geometry,new THREE.MeshBasicMaterial({color:0x68a1cf}));
    token.position.copy(light.group.position);token.position.y+=1.8;scene.add(token);
    stage++;match.score[team]=stage;age=progress=0;
    if(stage===3){match.end();return}
    if(i>=3)tell([
      ['Letzter Bus · 17.10.1991','47 Namen · Niemand fehlt'],
      ['Kein Grab von 1991','Die Försterin verwahrte den Schlüssel'],
      ['Aufnahme · Rauch über dem Moor','Die Busse fuhren nach Waldmühle']
    ][i-3][stage-1]);
    if(i>=3){interval=28+Math.random()*32;}
    if(i===1)tell(stage===1?'Relais · Starkregen zieht auf':'Tempelzugang · Regen lässt nach');
    label();move();coordinate();light.flat.color.setHex(0x75ffce);return;
   }
   if(uiTime<=0){
    uiTime=0.1;
    ctx.camera.getWorldDirection(direction);
    const heading=Math.atan2(t.x-p.position.x,-(t.z-p.position.z))-Math.atan2(direction.x,-direction.z);
    const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(heading*4/Math.PI)+16)%8];
    top.textContent=missions[i][0]+' · '+(stage+1)+'/3 · '+modes[mode];
    title.textContent=active?'Signal halten · '+Math.floor(progress*100)+' %':arrow+' '+t.name+' · '+Math.ceil(distance)+' m';
    bar.value=progress;
    arc.geometry.setDrawRange(0,6*Math.floor(progress*64));
    detail.textContent=noticeTime>0?notice:clue&&!found&&Math.floor(age/6)%2===0?'Optional · Spur am Zielort '+clue[2]+' · '+Math.round(Math.hypot(p.position.x-clue[0],p.position.z-clue[1]))+' m':nearby?'Trupp am Ziel · '+nearby+' / 4':age>35?'Trupp rufen · Pause → Trupp':'Im Team gibt es doppelte Klassenpunkte';
   }
  },
  finish(){
   hud.remove();light.group.visible=false;controls.remove();complete(stage===3,east);
  }
 };
}
