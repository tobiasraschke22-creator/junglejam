import {openGame} from './lib.mjs';
const g=await openGame({menu:true});
try{
 await g.page.waitForSelector('#campaign-open');
 await g.page.evaluate(async()=>{
  const {pack,unpack,restore}=await import('./js/career/transfer.js');
  const {finishProfile,outfit,profileBlock}=await import('./js/career/profile.js');
  const {readSave,writeSave}=await import('./js/progress.js');
  const ops='js-brotherhood-v1',team='js-squad-v1';
  localStorage.setItem(ops,JSON.stringify({land:{wind:1,fallen:[2]},done:2,mark:1,xp:{medic:5},east:true}));
  localStorage.setItem(team,JSON.stringify({A0:{rounds:2,wins:1,visits:2}}));
  for(let i=0;i<3;i++)finishProfile({player:{team:'A',classId:'medic'},settings:{mode:'tdm',map:'jungle'},match:{time:110}},{flags:1,revives:1},true);
  const root=document.createElement('div');profileBlock(root);
  const select=root.querySelector('select');select.value='1';select.onchange();
  if(outfit()!==1)throw Error('unlock');
  const code=pack(),{progress,career,journey}=unpack(code);
  unpack('JS1.'+btoa(JSON.stringify({progress,career})));
  journey.chapter=900;
  let rejected=false;
  try{unpack('JS1.'+btoa(JSON.stringify({progress,career,journey})))}catch{rejected=true}
  if(!rejected)throw Error('chapter validation');
  writeSave({profile:{},deviceTest:true});localStorage.removeItem(team);localStorage.removeItem(ops);
  restore(code);
  if(JSON.parse(localStorage.getItem(ops)).land.fallen[0]!==2||!readSave().deviceTest||outfit()!==1||readSave().profile.maps.jungle.seconds!==330||JSON.parse(localStorage.getItem(team)).A0.visits!==2||JSON.parse(localStorage.getItem(ops)).mark!==1)throw Error('round trip');
 });
}finally{await g.close()}
