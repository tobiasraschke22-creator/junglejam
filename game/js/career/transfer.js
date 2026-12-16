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
export function unpack(code) {
  if (!code.startsWith(prefix) || code.length > 65536) throw Error();
  const { progress:p, career:c } = JSON.parse(atob(code.slice(prefix.length)));
  if (p.v !== 2 || !count(p.kills) || !count(p.xp)) throw Error();
  const totals = clean(c.totals,count), badges = clean(c.badges,token);
  if (!count(totals.matches) || !count(totals.kills)) throw Error();
  const d = c.daily;
  if (typeof d.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.date) ||
      !Array.isArray(d.ids) || d.ids.length !== 3 || !d.ids.every(token)) throw Error();
  return {progress:{v:2,kills:p.kills,xp:p.xp},career:{totals,badges,
    daily:{date:d.date,ids:d.ids,prog:clean(d.prog,count),done:clean(d.done,v=>v===true)}}};
}
function pack() {
  const data = {progress:{v:2,kills:kills(),xp:xp()},career:career()};
  const code = prefix + btoa(JSON.stringify(data));
  unpack(code);
  return code;
}
export function transfer(root) {
  const box = el('details'), info = el('p','opt-note','Überträgt XP, Statistik, Abzeichen und Tagesaufgaben. Deine Geräteeinstellungen bleiben erhalten.');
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
    pending = unpack(code.trim());
    confirm.textContent = 'Mit '+pending.progress.xp+' XP ersetzen';
    info.textContent = 'Aktuell '+xp()+' XP. Der bisherige Stand wird als letzte Sicherung gespeichert.';
    confirm.hidden = false;
  }
  field.oninput = () => { confirm.hidden = true; };
  action('Code prüfen',()=>preview(field.value));
  action('Letzte Sicherung',()=>preview(localStorage.getItem(backup)||''));
  confirm.onclick = () => {
    try {
      flush(); flushCareer();
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}');
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error();
      localStorage.setItem(backup,pack());
      localStorage.setItem(STORAGE_KEY,JSON.stringify({...raw,...pending}));
      location.reload();
    } catch { info.textContent='Speichern fehlgeschlagen. Prüfe den freien Speicher.'; }
  };
  box.append(confirm); root.append(box);
}
