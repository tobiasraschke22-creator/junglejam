import {KIEFERNBRUCH as base} from '../kiefernbruch/index.js';
import {smoothstep} from '../../core/noise.js';
const FLAGS=[{id:'A',x:-49,z:0,name:'Güterbahnhof'},{id:'B',x:0,z:0,name:'Werkstor'},{id:'C',x:56,z:0,name:'Ostkai'}];
function height(x,z){
 const edge=smoothstep(43,65,Math.max(Math.abs(x)*.68,Math.abs(z)));
 const bed=(1-smoothstep(5,9,Math.abs(x-34)))*(1-smoothstep(29,37,Math.abs(z)))*smoothstep(2.4,6,Math.abs(z));
 return 2+edge*(base.height(x,z)-2)-5*bed;
}
export const EISENWALD={...base,id:'eisenwald',label:'Eisenwald',description:'Verlassene Maschinenfabrik am Stichkanal',height,FLAGS,
 FRONTLINE:{posts:[{id:'A',name:'Pförtnerhaus',x:0,z:-34},FLAGS[1],{id:'C',name:'Verladung',x:0,z:36}]},
 WAYPOINTS:[...FLAGS.map(f=>({...f,weight:3})),...base.WAYPOINTS.slice(3),{id:'halle',x:-16,z:-16,weight:2},{id:'kai',x:34,z:0,weight:2}],
 FEATURES:{...base.FEATURES,extras:()=>import('./works.js'),grassTint:[1.42,.84,.6],
 surface(x,z,h){
  const s=base.FEATURES.surface(x,z,h);
  if(Math.abs(x)<45&&Math.abs(z)<40&&h>1.8)return {...s,rock:.76,dirt:.17};
  return s;
 },
 tod:{day:{...base.FEATURES.tod.day,dir:[.62,.31,-.48],horizon:0xffdfa9,zenith:0x8097a4,fog:1.12,sun:3.55}}
 }};
