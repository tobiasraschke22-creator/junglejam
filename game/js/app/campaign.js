import { attachGoal, goalText, stars } from './campaign-goals.js';
const KEY = 'js-campaign-v1';
// Bis 1.17 gab es 6 Kapitel; ältere Fassungen verwerfen größere Werte. Der alte Eintrag bleibt daher bei höchstens 6, der ganze Stand liegt daneben.
const FULL = 'js-campaign-full', OLD_MAX = 6;
const NEXT = 'js-next-chapter';
export const chapters = [
  ['Regenzeit','Dschungel','jungle','tdm','day','rain',5],
  ['Am Wasserfall','Wasserfall','jungle-falls','conquest','dusk','clear',5],
  ['Über den Pass','Gebirge','gebirge','frontlinie','day','clear',8],
  ['Schichtwechsel','Industriestadt','urban-industrie','capture','dusk','rain',5],
  ['Erster Schnee','Berlin Winter','berlin-winter','conquest','day','clear',8],
  ['Letzte Nacht','Neonviertel','urban-neon','tdm','night','rain',8],
  // Operation Havelheide: Großschlachten mit Auftrag und Nebenziel (campaign-goals.js)
  ['Brückenkopf','Havelheide','havelheide','frontlinie','day','clear',32,{brief:'Operation Havelheide beginnt. Setzt euch in der Heide fest.',goal:{kind:'capture',n:1}}],
  ['Über das Wasser','Havelheide','havelheide','frontlinie','dusk','clear',32,{brief:'Schleuse und Bahnhof liegen am Fluss. Am Eulenwehrsee warten Boote.',goal:{kind:'boat',n:400}}],
  ['Stahl in der Heide','Havelheide','havelheide','frontlinie','day','rain',48,{brief:'Der Gegner schickt Panzer. Nehmt Raketen und Minen mit.',goal:{kind:'vehicles',n:2}}],
  ['Nachtfrost','Havelheide im Winter','havelheide-winter','frontlinie','night','clear',32,{brief:'Der erste Frost. Schlagt zu, solange es dunkel ist.',goal:{kind:'kills',n:10}}],
  ['Entscheidung im Schnee','Havelheide im Winter','havelheide-winter','frontlinie','day','clear',48,{brief:'Die letzte Großschlacht. Wer die Heide hält, gewinnt.',goal:{kind:'capture',n:3}}],
];
const modes = {tdm:'Gefecht', conquest:'Eroberung', capture:'Gefangennahme', frontlinie:'Frontlinie'};
const valid = (v) => Number.isInteger(v) && v >= 0 && v <= chapters.length ? v : 0;
/** Anzahl geschaffter Kapitel: der höhere der beiden Einträge. */
export const progress = () => Math.max(...[KEY, FULL].map((k) => valid(Number(localStorage.getItem(k)))));
/** Zu schreibende Einträge [Schlüssel, Wert] für `n` geschaffte Kapitel. */
export const progressEntries = (n) => [[KEY, String(Math.min(n, OLD_MAX))], [FULL, String(n)]];
export function mission(s,i) {
  const [, ,map,mode,timeOfDay,weather,teamSize] = chapters[i];
  return {...s,map,mode,timeOfDay,weather,teamSize,chapter:i};
}
export function campaign(start, read) {
  const n = chapters.length;
  let done = 0;
  try { done = progress(); } catch {}
  const launch = document.createElement('button');
  launch.id='campaign-open';
  launch.textContent='Kampagne '+done+'/'+n;
  document.getElementById('story-row').append(launch);
  const dlg=document.createElement('dialog');
  dlg.id='chapters';
  dlg.innerHTML='<form method="dialog"><button aria-label="Schließen">×</button></form><h2>Jungle Strike</h2><p>Ein Sieg öffnet das nächste Kapitel. Der Fortschritt bleibt auf diesem Gerät.</p>';
  document.body.append(dlg);
  dlg.setAttribute('aria-label','Kampagne');
  launch.onclick=()=>{
    dlg.showModal();
    dlg.querySelector('[aria-current="step"]')?.focus();
  };
  const run=i=>start(mission(read(),i));
  const got=stars();
  chapters.forEach(([title,area,,mode,,,size,op],i)=>{
    const b=document.createElement('button');
    b.disabled=i>done;
    b.innerHTML='<b>'+(i<done?'✓ ':'')+(i+1)+' · '+title+'</b><small>'+area+' · '+modes[mode]+' · '+size+' gegen '+size+(op?'<br>'+op.brief+'<br>'+(got.includes(i)?'★':'☆')+' Nebenziel: '+goalText(op.goal):'')+'</small>';
    if(i===done) {
      b.setAttribute('aria-current','step');
      b.querySelector('b').prepend(done ? 'Weiter · ' : 'Start · ');
    }
    b.onclick=()=>{dlg.close();run(i)};
    dlg.append(b);
  });
  let next=null;
  return {
    resume(){
      try {
        const v=sessionStorage.getItem(NEXT);
        sessionStorage.removeItem(NEXT);
        if (v !== null && /^[0-9]+$/.test(v) && Number(v)<n && Number(v)<=done) { run(Number(v)); return true; }
      } catch {}
      return false;
    },
    /** Nebenziel des laufenden Kapitels anhängen (oder nichts). */
    goal(ctx){
      const op=chapters[ctx.settings.chapter]?.[7];
      return op?attachGoal(ctx,ctx.settings.chapter,op.goal):null;
    },
    finish(ctx,e){
      const i=ctx.settings.chapter;
      if (!Number.isInteger(i)) return;
      const won=e.winner===ctx.player.team;
      next=won && i+1<n ? i+1 : i;
      const b=document.getElementById('btn-again');
      b.textContent=!won?'Kapitel wiederholen':i+1<n?'Weiter · '+chapters[next][0]:'Finale erneut spielen';
      const msg=document.createElement('p');
      msg.textContent=won && i+1===n?'Kampagne abgeschlossen!':'Kapitel '+(i+1)+' · '+chapters[i][0];
      b.before(msg);
      if (won && i>=done) {
        done=i+1;
        try { for (const [k, v] of progressEntries(done)) localStorage.setItem(k, v); }
        catch { msg.textContent+=' · Speichern fehlgeschlagen'; next=i; b.textContent='Kapitel wiederholen'; }
      }
    },
    again(){
      if (next===null) return false;
      try {sessionStorage.setItem(NEXT,String(next));location.reload();}
      catch {location.reload();}
      return true;
    }
  };
}
