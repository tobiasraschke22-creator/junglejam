import { chapters, progress, progressEntries } from '../app/campaign.js';
import { GOALS_KEY, stars } from '../app/campaign-goals.js';
import {landscape} from '../app/land.js';
import {normalizeProfile} from './profile.js';
import {today} from './challenges.js';
import { flush, xp, kills } from '../progress.js';
import { career, flushCareer } from './store.js';
import { STORAGE_KEY } from '../settings.js';
import { el } from '../ui/options-ui.js';

const backup = 'js-career-backup';
const prefix = 'JS1.';
function clean(map, check) {
  if (!map || Array.isArray(map) || typeof map !== 'object') throw Error();
  for (const [k,v] of Object.entries(map)) {
    if (!/^[a-zA-Z0-9_-]{1,48}$/.test(k) || k in Object.prototype || !check(v)) throw Error();
  }
  return map;
}
const count = x => Number.isSafeInteger(x) && x >= 0;
const token = x => typeof x === 'string' && /^[a-zA-Z0-9_.: -]{1,64}$/.test(x);
const keys=['js-brotherhood-v1','js-squad-v1'];
function extras(data){
 if(!Object.hasOwn(data,'journey'))return {};
 const {chapter,full=chapter,ops,squad,goals}=data.journey;                    // chapter: höchstens 6 für ältere Fassungen, full: ganzer Stand
 if(!count(chapter)||!count(full)||Math.max(chapter,full)>chapters.length||(goals!==undefined&&!(Array.isArray(goals)&&goals.length<=chapters.length&&goals.every(count)))||!count(ops.done)||ops.done>3||!count(ops.mark)||ops.mark>3||typeof ops.east!=='boolean')throw Error();
 const history={};
 for(const [id,v] of Object.entries(clean(squad,v=>v&&count(v.rounds)&&count(v.wins)&&v.wins<=v.rounds&&count(v.visits)))){
  if(!/^[AB][0-9]{1,2}$/.test(id))throw Error();
  history[id]={rounds:v.rounds,wins:v.wins,visits:v.visits};
 }
 const cos=data.cosmetics||{};
 const style=x=>x===''||token(x)?x:'';
 return {profile:normalizeProfile(data.profile),cosmetics:{camo:style(cos.camo),title:style(cos.title),frame:style(cos.frame),camoW:clean(cos.camoW||{},token)},
  journey:{chapter:Math.max(chapter,full),goals,ops:{land:landscape(ops.land),done:ops.done,mark:ops.mark,east:ops.east,xp:clean(ops.xp,count)},squad:history}};
}
export function unpack(code) {
  if (!code.startsWith(prefix) || code.length > 65536) throw Error();
  const data=JSON.parse(atob(code.slice(prefix.length)));const {progress:p,career:c}=data;
  if (p.v !== 2 || !count(p.kills) || !count(p.xp)) throw Error();
  const totals = clean(c.totals,count), badges = clean(c.badges,token);
  if (!count(totals.matches) || !count(totals.kills)) throw Error();
  const d = c.daily;
  if (typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date) ||
      !Array.isArray(d.ids) || d.ids.length !== 3 || !d.ids.every(token)) throw Error();
  return {...extras(data),progress:{v:2,kills:p.kills,xp:p.xp},career:{totals,badges,
    daily:{date:d.date,ids:d.ids,prog:clean(d.prog,count),done:clean(d.done,v=>v===true)}}};
}
export function pack() {
  today();flush();flushCareer();
  const raw=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}');
  const ops=JSON.parse(localStorage.getItem(keys[0])||'{}');
  const journey={chapter:Number(progressEntries(progress())[0][1]),full:progress(),goals:stars(),
   ops:{land:landscape(ops.land),done:ops.done??0,mark:ops.mark??0,xp:ops.xp||{},east:!!ops.east},
   squad:JSON.parse(localStorage.getItem(keys[1])||'{}')};
  const data = {progress:{v:2,kills:kills(),xp:xp()},career:career(),journey,profile:normalizeProfile(raw.profile),cosmetics:raw.cosmetics};
  const code = prefix + btoa(JSON.stringify(data));
  unpack(code);
  return code;
}
export function restore(code){
 const {journey,...pending}=unpack(code);
 const previous=pack();
 const raw=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}');
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error();
 const writes=[[STORAGE_KEY,JSON.stringify({...raw,...pending})]];
 if(journey)writes.push(...progressEntries(journey.chapter),[keys[0],JSON.stringify(journey.ops)],[keys[1],JSON.stringify(journey.squad)]);
 if(journey?.goals)writes.push([GOALS_KEY,JSON.stringify(journey.goals)]);
 const rollback=writes.map(([key])=>[key,localStorage.getItem(key)]);
 localStorage.setItem(backup,previous);
 try{for(const [key,value] of writes)localStorage.setItem(key,value)}
 catch(e){for(const [key,value] of rollback.reverse())value===null?localStorage.removeItem(key):localStorage.setItem(key,value);throw e}
}
export function transfer(root) {
  const box = el('details'), info = el('p','opt-note','Überträgt XP, Statistik, Orden, Tagesaufgaben, Kampagnen, Trupp und Uniformen. Deine Geräteeinstellungen bleiben erhalten.');
  const field = el('textarea');
  field.placeholder = 'Spielstand hier einfügen';
  field.maxLength = 65536;
  field.style.cssText = 'width:100%;height:64px;user-select:text;-webkit-user-select:text;background:#122024;color:white';
  box.append(el('summary','opt-h','Karriere sichern oder übertragen'),info,field);
  const action = (name, fn) => {
    const b = el('button','',name); b.type='button';
    b.onclick = () => { try { fn(); } catch { info.textContent='Ungültiger Spielstand oder lokaler Speicher nicht verfügbar.'; } };
    box.append(b);
  };
  action('Code anzeigen', () => {
    confirm.hidden = true; field.value = pack(); field.focus(); field.select();
    info.textContent = 'Markierten Code kopieren und auf dem anderen Gerät einfügen.';
  });
  const confirm = el('button');
  confirm.hidden = true;
  let pending;
  function preview(code) {
    confirm.hidden = true;
    const parsed=unpack(code.trim());pending=code.trim();
    confirm.textContent = 'Mit '+parsed.progress.xp+' XP ersetzen';
    info.textContent = 'Aktuell '+xp()+' XP. Der bisherige Stand wird als letzte Sicherung gespeichert.';
    confirm.hidden = false;
  }
  field.oninput = () => { confirm.hidden = true; };
  action('Code prüfen',()=>preview(field.value));
  action('Letzte Sicherung',()=>preview(localStorage.getItem(backup)||''));
  confirm.onclick = () => {
    try {
      restore(pending);
      location.reload();
    } catch { info.textContent='Speichern fehlgeschlagen. Prüfe den freien Speicher.'; }
  };
  box.append(confirm); root.append(box);
}
