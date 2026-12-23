const KEY = 'js-campaign-v1';
const NEXT = 'js-next-chapter';
export const chapters = [
  ['Regenzeit','Dschungel','jungle','tdm','day','rain',5],
  ['Am Wasserfall','Wasserfall','jungle-falls','conquest','dusk','clear',5],
  ['Über den Pass','Gebirge','gebirge','frontlinie','day','clear',8],
  ['Schichtwechsel','Industriestadt','urban-industrie','capture','dusk','rain',5],
  ['Erster Schnee','Berlin Winter','berlin-winter','conquest','day','clear',8],
  ['Letzte Nacht','Neonviertel','urban-neon','tdm','night','rain',8],
];
const modes = {tdm:'Gefecht', conquest:'Eroberung', capture:'Gefangennahme', frontlinie:'Frontlinie'};
export function mission(s,i) {
  const [, ,map,mode,timeOfDay,weather,teamSize] = chapters[i];
  return {...s,map,mode,timeOfDay,weather,teamSize,chapter:i};
}
export function campaign(start, read) {
  const n = chapters.length;
  let done = 0;
  try {
    const v = Number(localStorage.getItem(KEY));
    if (Number.isInteger(v) && v >= 0 && v <= n) done = v;
  } catch {}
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
  chapters.forEach(([title,area,,mode,,,size],i)=>{
    const b=document.createElement('button');
    b.disabled=i>done;
    b.innerHTML='<b>'+(i<done?'✓ ':'')+(i+1)+' · '+title+'</b><small>'+area+' · '+modes[mode]+' · '+size+' gegen '+size+'</small>';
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
        try { localStorage.setItem(KEY,String(done)); }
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
