// Details are local to the house. X is the front normal, Z follows the facade.
// All variants share the two open doors, the existing capture area and aisle.
export function houseDetails({id,x,y,z,side,put,low}){
 const wood=0x594532,cream=0xe0d4b8;
 const box=(c,a,h,b,w,t,d,rot=0,roll=0)=>put('box',c,x+side*a,y+h,z+b,w,t,d,0,rot,side*roll);
 const face=(c,h,b,t,d,offset=.13)=>box(c,3.52+offset,h,b,.05,t,d);
 const pine=id===4,shop=id===2,school=id===3,timber=id===0||id===5||id===9;
 const paint=id===1?0x7d382b:wood;
 // Split glazing, grime, curtained panes and a shadow under the sill.
 for(const b of [-3.35,-1.62,1.62,3.35]){
  for(const a of [-1,1]){
   const edge=b+a*.26;
   if(!low){
    face(0x455353,2.4,edge,.49,.43,.075);
    face((id+b+a)%2>0?0x343e36:0x202b2c,1.58,edge,.79,.43,.075);
    if(!shop&&id!==1)face(0xb9ad92,1.49,b+a*.418,.71,.084,.093);
    face(0x8e9b91,2.58,edge,.024,.386,.104);
   }
  }
  face(0x453b31,.9,b,.08,1.45,.055);
 }
 if(shop){
  // Faded striped fabric, two broken slats and folded metal struts.
  for(let n=0;n<19;n++){
   const k=n-9,h=2.89-.021*Math.abs(k);
   if(n===4||n===16)continue;
   const c=n%2?0xa64e36:0xe2c893;
   box(c,4.14,h,k*.39,1.28,.051,.39,0,-.22);
   box(c,4.761,h-.206,k*.39,.04,.144,.391);
  }
  for(const a of [-1,1])box(0x3e4d44,4.05,2.51,a*3.48,1.37,.074,.073,0,.39);
 }else if(pine){
  for(const a of [-1,1]){
   for(let j=0;j<14;j++)box(j%3?0x7c392b:0x683129,3.524,.41+j*.226,a*3.02,.049,.204,3.74);
   box(cream,3.571,1.88,a*4.86,.13,3.4,.15);
  }
  for(let k=0;k<8;k++)box(0x34574c,4.21,2.94,k*.4-1.4,1.78,.115,.39,0,-.26);
  for(const a of [-1,1])box(cream,4.42,2.54,a*1.21,.85,.084,.095,0,.48);
 }else if(timber){
  for(const a of [-1,1]){
   for(const b of [1.145,2.48,4.76])box(wood,3.571,1.91,a*b,.135,3.35,.13);
   for(const h of [.48,2.86,3.49])box(wood,3.554,h,a*3.01,.12,.126,3.91);
   for(let k=0;k<4;k++)box(wood,3.573,3.17,a*(1.65+k*.89),.103,.091,1.05,k%2 ? .61:-.61);
  }
 }else if(school){
  for(const s of [-1,1]){
   box(cream,3.58,1.68,1.16*s,.24,3.3,.22);
   box(cream,3.58,3.19,1.16*s,.41,.19,.38);
  }
  box(0x5e4936,3.63,3.39,0,.64,.19,3.25);
  box(0x30291f,3.67,1.66,2.47,.11,.44,.47);
  put('wheel',0xa37940,x+side*3.76,y+1.66,z+2.47,.25,.13,.25,0,0,Math.PI*.5);
 }else{
  box(paint,3.84,2.96,0,1.06,.124,2.65,0,-.23);
  for(const a of [-1,1])box(wood,3.87,2.66,a*1.16,.85,.089,.092,0,.46);
 }
 // Dormers sit in intact roof bays only.
 if(school||timber||shop){
  for(const s of [-1,1]){
   box(0x574a3e,2.18,5.08,s*2.35,1.19,1.03,1.47);
   box(0x293838,2.79,5.13,s*2.35,.054,.78,1.13);
   for(const h of [4.72,5.14,5.57])box(cream,2.828,h,s*2.35,.063,.062,1.22);
   for(const k of [-1,0,1])box(cream,2.835,5.14,s*2.35+k*.58,.07,.87,.051);
   put('tile',0x6a483d,x+side*2.1,y+5.73,z+s*2.35,1.94,.137,1.85,0,0,-side*.1);
  }
 }
 if(low)return;
 // Room dressing lives on the shelves and existing table footprints.
 if(school){
  box(wood,0,2.87,-4.69,3.1,1.33,.16);
  box(0x304841,0,2.87,-4.59,2.97,1.19,.04);
  for(let n=0;n<6;n++)box(0xbfbda5,-1+.26*n,3.11,-4.55,.026,.29,.02,0,.19);
  box(0xa6a692,0,2.57,-4.55,2.42,.022,.03);
 }else if(!shop){
  const c=[0x697146,0xa46742,0x557683][id%3];
  box(0x392e24,-1.61,2.72,4.69,1.56,1.08,.14);
  box(0xe4cc99,-1.61,2.72,4.61,1.46,.97,.031);
  box(c,-1.61,2.68,4.58,1.35,.72,.03);
  put('wheel',0xf3cb84,x-side*1.96,y+2.82,z+4.55,.29,.02,.29,0,Math.PI/2);
  for(let k=0;k<4;k++)box(0x314939,-1.97+.19*k,2.52,4.53,.084,.39,.025);
  put('wheel',cream,x+side*.59,y+1.17,z+2.58,.22,.21,.22);
  put('wheel',0x574236,x+side*.59,y+1.28,z+2.58,.17,.011,.17);
 }
}
