// Produce one double-clickable HTML file with the same module graph as the desktop game.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname,'..');
const read = p => fs.readFileSync(path.resolve(root,p),'utf8');
let html = read('index.html');
const entry = [];
let aliases;
html = html.replace(/<script type="importmap">([^]*?)<\/script>/,(_,s)=>{
  aliases = JSON.parse(s).imports;
  return '';
}).replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,p)=>'<style>'+read(p)+'</style>')
.replace(/<script type="module" src="([^"]+)"><\/script>/g,(_,p)=>{
  entry.push("import './"+p+"';");
  return '';
});
if (!entry.length || !aliases) throw Error('Missing entries');
const result=require('esbuild').buildSync({
  stdin:{contents:entry.join('\n'),resolveDir:root}, bundle:true,write:false,
  format:'esm',target:'es2022',minify:true,legalComments:'inline',
  alias:Object.fromEntries(Object.entries(aliases).map(([k,v])=>[k.replace(/\/$/,''),path.resolve(root,v)]))
});
const licenses=['three','cannon-es'].map(p=>read('vendor/'+p+'/LICENSE')).join('\n');
const script=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const pics=Object.fromEntries(fs.readdirSync(path.join(root,'img/maps')).map(f=>[f.slice(0,-4),'data:image/jpeg;base64,'+fs.readFileSync(path.join(root,'img/maps',f),'base64')]));
html=html.replace('</body>',()=>'<script>window.JS_MAP_PICS='+JSON.stringify(pics)+'</script><script type="module">\n'+licenses.split('\n').map(line=>'// '+line).join('\n')+'\n'+script+'</script></body>');
fs.writeFileSync(process.argv[2],html);
