import {readSave,writeSave} from '../progress.js';
import {el} from '../ui/options-ui.js';
import {CLASSES} from '../classes/defs.js';
const safe=x=>Number.isSafeInteger(x)&&x>=0?x:0;
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};
const uniforms=['Standard','Farn','Sandstein','Schiefer','Herbstlaub'];
const badges=['Erster Einsatz','Kartograf','Teamgeist','Vielseitig'];
export function normalizeProfile(raw){
 const r=plain(raw),maps={},classes={};
 for(const [k,v] of Object.entries(plain(r.maps))){
  if(!/^[a-z0-9-]{1,48}$/.test(k)||k in Object.prototype)continue;
  const m=plain(v);
  maps[k]={played:safe(m.played),wins:Math.min(safe(m.played),safe(m.wins)),seconds:safe(m.seconds),flags:safe(m.flags),revives:safe(m.revives)};
 }
 for(const id of Object.keys(CLASSES)){
  const c=plain(plain(r.classes)[id]);
  classes[id]={rounds:safe(c.rounds),wins:safe(c.wins),tasks:safe(c.tasks)};
 }
 const count=Object.values(classes).filter(c=>c.tasks>=3).length;
 return {maps,classes,outfit:safe(r.outfit)<=count?safe(r.outfit):0};
}
export function outfit(){return normalizeProfile(readSave().profile).outfit}
export function finishProfile(ctx,m,won){
 if(ctx.settings.mode==='sandbox')return;
 const p=normalizeProfile(readSave().profile),id=ctx.player.classId,key=ctx.settings.map;
 const r=p.maps[key]??={played:0,wins:0,seconds:0,flags:0,revives:0};
 r.played++;r.wins+=Number(won);r.seconds+=Math.floor(ctx.match.time||0);r.flags+=m.flags;r.revives+=m.revives;
 const c=p.classes[id];
 if(c){
  c.rounds++;c.wins+=Number(won);
  const completed=ctx.operation?ctx.match.score[ctx.player.team]||0:0;
  if(completed>0||m.flags>0||m.revives>0||won)c.tasks++;
 }
 writeSave({profile:p});
}
export function profileBlock(root){
 const p=normalizeProfile(readSave().profile),values=Object.values(p.maps);
 const sum=k=>values.reduce((n,m)=>n+m[k],0);
 const earned=Object.values(p.classes).filter(c=>c.tasks>=3).length;
 const block=el('section');block.id='profile-detail';
 block.append(el('h3','opt-h','Einsatzpass'),el('p','opt-note',sum('played')+' Runden · '+sum('wins')+' Siege · '+Math.floor(sum('seconds')/60)+' Minuten'));
 const goals=[sum('played')>0,values.length>=3,sum('flags')+sum('revives')>=5,earned===4];
 block.append(el('p','opt-note',badges.map((b,i)=>(goals[i]?'✓ ':'○ ')+b).join(' · ')));
 block.append(el('p','opt-note','Orden für die erste Runde, drei Karten, fünf Flaggen oder Rettungen und alle vier Klassenabzeichen.'));
 block.append(el('h3','opt-h','Klassenabzeichen'),el('p','opt-note','Drei erfolgreiche Runden je Abschlussklasse. Ein Sieg, eine Flagge, eine Rettung oder eine gesicherte Station zählt. Jede Klasse schaltet eine weitere Truppuniform frei.'));
 for(const [id,c] of Object.entries(p.classes)){
  const bar=el('progress');bar.max=3;bar.value=Math.min(3,c.tasks);bar.style.width='100%';
  block.append(el('div','opt-note',CLASSES[id].name+' · '+c.wins+' Siege / '+c.rounds+' Runden · '+Math.min(c.tasks,3)+'/3'),bar);
 }
 const select=el('select','pick');select.setAttribute('aria-label','Truppuniform');
 uniforms.forEach((v,i)=>{const o=el('option','',v+(i>earned?' · gesperrt':''));o.value=String(i);o.disabled=i>earned;select.append(o)});
 select.value=String(p.outfit);
 select.onchange=()=>{const fresh=normalizeProfile(readSave().profile);fresh.outfit=Number(select.value);writeSave({profile:normalizeProfile(fresh)})};
 block.append(el('h3','opt-h','Truppuniform · eigene Bots ab der nächsten Runde'),select);
 block.append(el('h3','opt-h','Kartenbilanz'));
 for(const [k,m] of Object.entries(p.maps).sort((a,b)=>b[1].played-a[1].played)){
  const name=Array.from(document.querySelectorAll('#opt-map option')).find(o=>o.value===k)?.textContent||k;
  block.append(el('p','opt-note',name+' · '+m.wins+'/'+m.played+' Siege · '+Math.floor(m.seconds/60)+' min · '+m.flags+' Flaggen · '+m.revives+' Rettungen'));
 }
 if(!values.length)block.append(el('p','opt-note','Die Kartenbilanz beginnt mit der ersten abgeschlossenen Runde ab Version 1.8.'));
 root.append(block);
}
