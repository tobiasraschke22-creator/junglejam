// Build a standalone comparison from trusted local screenshots.
const fs=require('node:fs');
function gallery(rows){
 const cards=rows.map(([name,oldVersion,newVersion,left,right],i)=>{
  const photo=(file,version)=>'<figure><img alt="'+name+' '+version+'" src="data:image/jpeg;base64,'+fs.readFileSync(file).toString('base64')+'"><figcaption>'+version+'</figcaption></figure>';
  return '<section><h2>'+name+'</h2><div class="pair">'+photo(left,oldVersion)+photo(right,newVersion)+'</div><div hidden><button type="button">Schieberegler</button><input hidden type="range" min="0" max="100" value="50" aria-label="Bildgrenze '+name+'"></div></section>';
 }).join('');
 return `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jungle Strike · Grafikvergleich</title>
<style>
*{box-sizing:border-box}body{max-width:1320px;padding:3vw;margin:auto;background:#0a1719;color:#edf6ed;font:16px/1.45 system-ui}header{font-weight:bold;letter-spacing:.18em;color:#a6eac5;font-size:13px}h1{font-size:clamp(26px,4vw,48px);margin:.25em 0}h2{font-size:21px;margin:0 0 .45em}section{margin:28px 0;border-top:1px solid #335453;padding-top:18px}figure{position:relative;margin:0;min-width:0}img{width:100%;height:auto;display:block}figcaption{position:absolute;top:8px;left:8px;padding:4px 10px;background:#0b1417e6;color:#fff;border-radius:6px}figure+figure figcaption{left:auto;right:8px;color:#b1f1cb}.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px;position:relative;border-radius:10px;overflow:hidden}button{background:#a6eac5;border:0;border-radius:25px;padding:10px 15px;font:inherit;color:#112220}section>div:last-child:not([hidden]){display:flex;align-items:center;gap:12px;margin-top:12px}input{flex:1;min-width:40px;height:44px;accent-color:#a6eac5;cursor:ew-resize}.slide{display:block;--cut:50%}.slide figure+figure{position:absolute;inset:0;clip-path:inset(0 0 0 var(--cut))}.slide:after{content:'';position:absolute;left:var(--cut);top:0;bottom:0;width:2px;background:white;box-shadow:0 0 4px #000}@media(max-width:650px){.pair{grid-template-columns:1fr}}
</style><header>JUNGLE STRIKE</header><h1>Grafikvergleich</h1><p>Die ältere Version steht links, auf schmalen Bildschirmen oben. Die Versionsnummern stehen direkt im Bild.</p>${cards}
<script>
if(window.CSS && CSS.supports('clip-path','inset(0 0 0 50%)')){
 document.querySelectorAll('section').forEach(section=>{
 const pair=section.querySelector('.pair'),btn=section.querySelector('button'),range=section.querySelector('input');
 btn.onclick=()=>{const on=pair.classList.toggle('slide');range.hidden=!on;btn.textContent=on?'Beide Bilder':'Schieberegler';};
 range.oninput=()=>pair.style.setProperty('--cut',range.value+'%');
 btn.parentElement.hidden=false;
 });
}
</script></html>`;
}
module.exports=gallery;
