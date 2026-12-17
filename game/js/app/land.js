// Stable landmark ids across both seasons of Kiefernbruch.
export const walls=[[-6,-32],[-15,-56],[6,32],[15,56]];
export function landscape(v){
 const ruins=Array.isArray(v?.ruins)?[...new Set(v.ruins.filter(k=>typeof k==='string'&&/^(cottage|bellTower|church|sawmill|shelter|garden|glasshouse)@-?\d+,-?\d+$/.test(k)))].slice(0,64):[];
 return {...(ruins.length?{ruins}:{}),wind:v?.wind===0||v?.wind===1?v.wind:null,
  fallen:walls.map((_,i)=>i).filter(i=>Array.isArray(v?.fallen)&&v.fallen.includes(i))};
}
export function approach(map,settings){
 if(!map.id.startsWith('kiefernbruch')||!settings.land||!(settings.operation>=3))return map;
 const missing=settings.land.fallen.map(i=>walls[i]);
 return {...map,PROPS:map.PROPS.filter(p=>p.type!=='wall'||!missing.some(([x,z])=>p.x===x&&p.z===z))};
}
export function collapse(land,b){
 const x=(b.minX+b.maxX)/2,z=(b.minZ+b.maxZ)/2;
 const id=walls.findIndex(([a,c])=>Math.hypot(a-x,c-z)<3.6);
 if(id<0||land.fallen.includes(id))return false;
 land.fallen.push(id);return true;
}
