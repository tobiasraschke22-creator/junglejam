import { FAR_PAD,spawnsFor } from '../variant.js';
import { pathDistIn } from '../paths.js';
import { smoothstep,fbm2 } from '../../core/noise.js';

const BASES={A:{x:0,z:-94,radius:14,height:2},B:{x:0,z:94,radius:14,height:2}};
const LANES={
 center:[[0,-94],[-6,-68],[0,-39],[0,38],[6,68],[0,94]],
 west:[[-6,-90],[-43,-62],[-54,-28],[-49,0],[-52,36],[-34,62],[-6,90]],
 east:[[6,-90],[41,-62],[51,-30],[56,0],[49,34],[32,66],[6,90]]
};
const CROSS_PATHS=[[[-49,0],[0,0],[56,0]],[[-54,-28],[-26,-37],[0,-39],[28,-39],[51,-30]],[[-52,36],[0,38],[49,34]]];
const paths=[...Object.values(LANES),...CROSS_PATHS];
export const trail=(x,z)=>pathDistIn(paths,x,z);
export const pond=(x,z)=>Math.hypot((x-34)/11,(z-18)/13);
const rolling=(x,z)=>{
 const edge=smoothstep(96,122,Math.max(Math.abs(x),Math.abs(z)));
 const ridge=smoothstep(38,88,Math.hypot(x,z)) * smoothstep(13,25,Math.hypot(x,Math.abs(z)-94));
 return 2+ridge*(1.9*Math.sin(x*.066)*Math.cos(z*.077)+.9*Math.sin(z*.15+x*.06))+edge*11-6.1*(1-smoothstep(.42,1.35,pond(x,z)));
};
const height=(x,z)=>{
 const blend=1-smoothstep(0,3,Math.max(0,Math.abs(x+62)-4,Math.abs(z-10)-5.5));
 return rolling(x,z)*(1-blend)+rolling(-62,10)*blend;
};
const FLAGS=[{id:'A',x:-49,z:0,name:'Forsthaus'},{id:'B',x:0,z:0,name:'Dorfanger'},{id:'C',x:56,z:0,name:'Teichweg'}];
const WAYPOINTS=[...FLAGS.map(f=>({...f,weight:3})),...Object.values(LANES).flatMap((a,k)=>a.slice(1,-1).map(([x,z],i)=>({id:'weg'+k+'_'+i,x,z,weight:1})))];
export const KIEFERNBRUCH={
 id:'kiefernbruch',family:'jungle',label:'Kiefernbruch',description:'Verlassener Anger zwischen Kiefern und Tannen. Drei Waldwege, Dorfteich und alte Feldsteinkirche.',
 FRONTLINE:{posts:[{id:'A',name:'Haltestelle',x:0,z:-34},{id:'B',name:'Dorfanger',x:0,z:0},{id:'C',name:'Südweg',x:0,z:36}]},
 SIZE:240,BASES,LANES,CROSS_PATHS,FLAGS,WAYPOINTS,height,
 TEMPLE:FAR_PAD,WEST_RUINS:FAR_PAD,RIVER:{baseX:34,amp:0,period:20,halfWidth:11,bankWidth:4,bedY:-4},
 SPAWNS:spawnsFor(BASES.A,BASES.B),SPAWN_YAW:{A:Math.PI,B:0},WALKWAYS:[],
 PROPS:[-1,1].flatMap(s=>[{type:'wall',material:'stone',x:s*6,z:s*32,rot:0,len:5,h:1.15},{type:'wall',material:'stone',x:s*15,z:s*56,rot:s*.4,len:6,h:1.3}]),
 FEATURES:{temple:false,ruins:false,bridges:false,piers:false,swamp:false,
  vegetation:()=>import('./forest.js'),extras:()=>import('./village.js'),
  grassTint:[1.65,.86,.97],rockTint:[1.18,1.09,1],
  surface(x,z,h){
   const lane=trail(x,z), n=fbm2(x*.24,z*.24,3);
   return {rock:Math.abs(z)<36&&Math.abs(x)<2.7 ? .54:0,mud:1-smoothstep(-1.3,.55,h),
    dirt:Math.max((1-smoothstep(1.2,3.4,lane+n))*.91,.38*n)};
  },
  tod:{day:{dir:[.62,.45,-.57],sun:4.45,light:[1,.8,.54],hemi:1.63,hemiSky:0xb8d3f0,hemiGround:0x806248,horizon:0xffe6c1,zenith:0x507faa,fog:.66}},
 }
};

export const HERBST={...KIEFERNBRUCH,id:'kiefernbruch-herbst',label:'Kiefernbruch · Herbst',
 FEATURES:{...KIEFERNBRUCH.FEATURES,grassTint:[2.25,.78,.42],
 tod:{day:{...KIEFERNBRUCH.FEATURES.tod.day,dir:[.8,.29,-.57],light:[1,.68,.39],fog:1.04,horizon:0xffd9ab}}}};
