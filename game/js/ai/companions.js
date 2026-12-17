const styles=[
 ['Umsichtig',.24,1.3,'medic','Ich bleibe bei dir.'],
 ['Neugierig',.73,.69,'recon','Ich sehe mich um.'],
 ['Pragmatisch',.53,.92,'engineer','Übernehme das Ziel.'],
 ['Beständig',.41,1.12,'assault','Ich komme mit.']
];
export function identity(team,slot){
 const [style,initiative,patience,favourite,answer]=styles[(slot+(team==='B'?2:0))%styles.length];
 return {id:team+slot,style,initiative,patience,favourite,answer};
}
export function summary(ctx,winner){
 if(ctx.settings.mode==='sandbox'||ctx.net?.room)return;
 const allies=ctx.ai.bots.filter(b=>b.profile&&b.team===ctx.player.team);
 if(!allies.length)return;
 let records={};
 try{records=JSON.parse(localStorage.getItem('js-squad-v1'))||{}}catch{}
 const panel=document.createElement('details');
 panel.id='team-review';
 const head=document.createElement('summary');
 head.textContent='Truppbericht · '+allies.length+' Mitglieder · '+allies.reduce((n,b)=>n+(b.visits||0),0)+' Stationsbeiträge';
 panel.append(head);
 for(const b of allies){
  const key=b.profile.id,prev=records[key]||{};
  const count=k=>Number.isSafeInteger(prev[k])&&prev[k]>=0?prev[k]:0;
  const r={rounds:count('rounds')+1,wins:count('wins')+Number(winner===b.team),visits:count('visits')+(b.visits||0)};
  records[key]=r;
  const row=document.createElement('p');
  row.textContent=b.name+' · '+b.profile.style+' · '+(r.rounds>=20?'Veteran':r.rounds>=5?'Erfahren':'Neu')+' · '+r.rounds+' Runden · '+r.wins+' Siege · '+r.visits+' Beiträge';
  panel.append(row);
 }
 try{localStorage.setItem('js-squad-v1',JSON.stringify(records))}catch{head.textContent+=' · nicht gespeichert'}
 panel.style.cssText='max-height:24vh;overflow:auto;padding:8px;color:#c3dfd1;cursor:pointer;font:14px/1.5 system-ui';
 document.getElementById('end-table').before(panel);
}
