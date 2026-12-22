// Body part geometry of the bot soldier: rounded forms (ellipsoids, tapered tubes, capsules with few segments).
// Per-bot variants (headgear, face cover, pack, skin, cloth tone) live in the SAME meshes and are switched in the
// vertex shader through the vertex attribute aPart (body-vary.js) - no extra draw calls or instances.
import * as THREE from 'three';
import { part, loft, jointCuff, box, cyl, cap, ell, tube, merge, PART as K } from './body-prim.js';

// One neutral palette for both teams; accent parts (accent: true) take the team colour per instance.
export const PAL = { camo: 0xb2b68e, pants: 0xa3a87f, vest: 0x4a4f48, accent: 0xffffff, helmet: 0x4d5640, band: 0xffffff };
const SKIN = 0xc79a78, BOOT = 0x1d1b19, GLOVE = 0x23211f, METAL = 0x2a2c2f, METAL2 = 0x3a3d41, SCOPE = 0x181a1c, HAIR = 0x2b2119, WRAP = 0x3c4136;

export function buildTorso(p) {
  const L = [];
  L.push(part(loft([[.02,.148,.106],[.07,.154,.109],[.15,.161,.112],[.27,.19,.125,-.006],[.38,.202,.122,-.003],[.46,.209,.113],[.51,.115,.087]],18),p.camo,{camo:true,kind:K.CLOTH}));         // chest, waist-narrowed
  L.push(part(ell(0.47, 0.15, 0.25, 10, 5), p.camo, { pos: [0, 0.44, 0.005], camo: true, kind: K.CLOTH }));         // shoulder yoke
  L.push(part(loft([[.115,.187,.134],[.14,.197,.142],[.21,.198,.151,-.01],[.32,.219,.146],[.39,.219,.133],[.425,.168,.113]],16),p.vest,{kind:K.VEST}));                // plate carrier
  L.push(part(tube(.264,.25,.19,.05,12), METAL2, { pos: [0, 0.31, -0.155], kind: K.VEST }));                          // chest plate
  L.push(part(tube(0.46, 0.46, 0.05, 0.30, 12), p.accent, { pos: [0, 0.41, 0.005], accent: true }));               // team band
  for (const sx of [-1, 1]) {
    L.push(part(ell(0.085, 0.045, 0.12, 8, 4), p.accent, { pos: [sx * 0.215, 0.505, 0], accent: true }));               // shoulder patch
    L.push(part(box(0.09, 0.11, 0.05), METAL, { pos: [sx * 0.11, 0.14, -0.155], kind: K.VEST }));                  // mag pouches
  }
  L.push(part(box(0.09, 0.09, 0.05), METAL, { pos: [0, 0.14, -0.155], kind: K.VEST }));
  L.push(part(ell(0.30, 0.34, 0.14, 8, 5), p.helmet, { pos: [0, 0.30, 0.2], camo: true, kind: K.PACK }));           // backpack
  L.push(part(cyl(0.045, 0.17, 6), METAL, { pos: [0.1, 0.4, 0.2], kind: K.RADIO }));                                // radio ...
  L.push(part(cyl(0.005, 0.34, 4), METAL, { pos: [0.11, 0.62, 0.21], kind: K.RADIO }));                            // ... + antenna
  // Folded collar, webbing, clasps and stitched pack flap share the torso batch.
  L.push(part(tube(0.21,0.24,0.065,0.19,10), WRAP,{pos:[0,0.503,0],kind:K.CLOTH}));
  for (const side of [-1,1]) {
    L.push(part(box(0.043,0.28,0.022),0x554f3f,{pos:[side*0.134,0.33,-0.133],rot:[0,0,-side*0.14],kind:K.VEST}));
    L.push(part(box(0.055,0.036,0.018),0xb2a285,{pos:[side*0.14,0.36,-0.15],kind:K.VEST}));
    L.push(part(box(0.03,0.23,0.026),WRAP,{pos:[side*0.073,0.30,0.265],kind:K.PACK}));
    L.push(part(ell(0.025,0.015,0.014,5,3),HAIR,{pos:[side*0.037,0.623,-0.106],head:true}));
  }
  L.push(part(box(0.228,0.065,0.044),p.pants,{pos:[0,0.393,0.245],camo:true,kind:K.PACK}));
  for(const side of [-1,1]){
    L.push(part(box(.052,.274,.026),0x414733,{pos:[side*.139,.291,-.118],rot:[0,-side*.24,side*.12]}));
    L.push(part(box(.059,.045,.031),0x958c6e,{pos:[side*.143,.34,-.131]}));
    L.push(part(ell(.086,.048,.075,8,5),SKIN,{pos:[side*.04,.57,-.061],head:true,kind:K.SKIN}));
  }
  // Class insignia on the right half of the chest, in the same instanced mesh.
  for(let n=0;n<4;n++){
    const kind=11+n;
    L.push(part(box(.084,.037,.012),[0x4c5435,0xe6dcc0,0xd18c33,0x354752][n],{pos:[.061,.375,-.189],kind}));
    const stripes=n===1?2:n===3?1:3;
    for(let i=0;i<stripes;i++){
      L.push(part(box(.008,.028,.006),n===1?0x215643:0x222920,{pos:[.061+(n===1?0:(i-(stripes-1)/2)*.017),.375,-.198],rot:[0,0,n===1?i*1.57:n===2?-.49:.36],kind}));
    }
  }
  // Three textile pockets with curved flaps, webbing and a woven team tab.
  for(const n of [-1,0,1]){
    const x=n*.085;
    L.push(part(tube(.081,.078,.115,.058,8),p.pants,{pos:[x,.278,-.18],kind:K.CLOTH,camo:true}));
    L.push(part(ell(.086,.048,.036,8,4),p.camo,{pos:[x,.318,-.202],kind:K.CLOTH,camo:true}));
    L.push(part(box(.018,.069,.009),0x433f31,{pos:[x,.286,-.212]}));
    L.push(part(box(.024,.012,.01),0x968975,{pos:[x,.274,-.218]}));
  }
  for(const y of [.354,.393])L.push(part(box(.228,.009,.014),0x695f46,{pos:[0,y,-.178]}));
  L.push(part(box(.093,.042,.012),0x232925,{pos:[-.06,.375,-.189]}));
  for(let n=0;n<3;n++)L.push(part(box(.009,.027,.005),p.band,{pos:[-.085+n*.022,.375,-.198],rot:[0,0,-.34],accent:true}));
  // A roll and harness travel with the backpack variation.
  L.push(part(cyl(.051,.335,10),0x7d7756,{pos:[0,.429,.227],rot:[0,0,1.571],kind:K.PACK}));
  for(const s of [-1,1]){
    L.push(part(cyl(.054,.028,10),0x393e33,{pos:[s*.106,.429,.227],rot:[0,0,1.571],kind:K.PACK}));
    L.push(part(ell(.083,.175,.094,8,5),p.pants,{pos:[s*.148,.29,.196],kind:K.PACK}));
    L.push(part(box(.017,.115,.013),0x453e31,{pos:[s*.089,.573,-.058],rot:[.41,0,-s*.2],head:true,kind:K.HELMET}));
    L.push(part(box(.048,.026,.067),0x414538,{pos:[s*.12,.676,-.025],head:true,kind:K.HELMET}));
  }
  L.push(part(box(.063,.042,.024),0x323834,{pos:[0,.691,-.114],rot:[-.38,0,0],head:true,kind:K.HELMET}));
  L.push(part(box(.036,.019,.012),0x938967,{pos:[0,.694,-.127],rot:[-.38,0,0],head:true,kind:K.HELMET}));
  // Sculpted collar, brow and cheek planes follow the head and existing variation masks.
  for(const side of [-1,1]){
    L.push(part(box(0.045,0.008,0.013),HAIR,{pos:[side*0.038,0.638,-0.103],rot:[0,-side*0.26,side*0.12],head:true}));
    L.push(part(ell(0.061,0.051,0.038,10,6),SKIN,{pos:[side*0.047,0.586,-0.072],head:true,kind:K.SKIN}));
    L.push(part(box(0.13,0.052,0.072),p.pants,{pos:[side*0.068,0.487,-0.099],rot:[0,-side*0.24,side*0.35],kind:K.CLOTH}));
    L.push(part(box(0.115,0.025,0.022),p.accent,{pos:[side*0.048,0.299,-0.188],rot:[0,0,side*0.43],accent:true}));
    L.push(part(box(0.083,0.163,0.11),p.pants,{pos:[side*0.14,0.265,0.208],kind:K.PACK,camo:true}));
  }
  L.push(part(box(0.042,0.007,0.012),0x6b4032,{pos:[0,0.563,-0.102],head:true}));
  L.push(part(cyl(0.056,0.306,8),0x897755,{pos:[0,0.465,0.224],rot:[0,0,Math.PI/2],kind:K.PACK}));
  L.push(part(box(0.19,0.048,0.024),p.accent,{pos:[0,0.325,0.284],accent:true,kind:K.PACK}));
  // Lens rims and reflections share the glasses visibility mask.
  for(const s of [-1,1]){
    L.push(part(ell(.089,.054,.04,12,6),0x282f30,{pos:[s*.047,.624,-.108],head:true,kind:K.GLASSES}));
    L.push(part(ell(.076,.043,.036,12,6),0x378292,{pos:[s*.047,.625,-.116],head:true,kind:K.GLASSES}));
    L.push(part(box(.045,.006,.005),0xb9e8e8,{pos:[s*.046,.635,-.133],rot:[0,0,.13],head:true,kind:K.GLASSES}));
    L.push(part(box(.039,.105,.023),0x665a40,{pos:[s*.095,.235,-.157],kind:K.VEST}));
    L.push(part(box(.045,.018,.014),0xb5a889,{pos:[s*.095,.216,-.173],kind:K.VEST}));
    L.push(part(box(.026,.092,.03),0x474536,{pos:[s*.091,.458,.27],kind:K.PACK}));
  }
  L.push(part(ell(.112,.07,.111,10,6),SKIN,{pos:[0,.561,-.04],head:true,kind:K.SKIN}));
  for(const s of [-1,1])L.push(part(ell(.02,.038,.024,6,4),0x935e48,{pos:[s*.1,.615,-.009],head:true,kind:K.SKIN}));
  for(const s of [-1,1]){
    L.push(part(ell(.033,.011,.009,7,4),0xc7b499,{pos:[s*.036,.621,-.109],head:true}));
    L.push(part(ell(.011,.013,.008,6,4),0x322c25,{pos:[s*.036,.621,-.113],head:true}));
    L.push(part(ell(.018,.009,.016,6,4),SKIN,{pos:[s*.012,.584,-.109],head:true,kind:K.SKIN}));
    L.push(part(box(.018,.108,.024),WRAP,{pos:[s*.082,.436,-.109],kind:K.CLOTH,rot:[0,0,s*.38]}));
  }
  // Curved brow ridge and cheek planes follow the head yaw, including reloads.
  for(const s of [-1,1]){
    L.push(part(ell(.048,.011,.014,9,4),HAIR,{head:true,pos:[s*.038,.636,-.107],rot:[0,-s*.2,s*.105]}));
    L.push(part(ell(.055,.027,.035,9,5),SKIN,{head:true,kind:K.SKIN,pos:[s*.047,.597,-.078],rot:[0,-s*.3,0]}));
    L.push(part(loft([[-.068,.022,.042],[-.049,.045,.054],[.023,.048,.057],[.068,.034,.048]],10),p.pants,{kind:K.PACK,camo:true,pos:[s*.154,.31,.217]}));
  }
  // head (turns about the neck via aLook)
  L.push(part(cyl(0.062, 0.1, 8), SKIN, { pos: [0, 0.53, 0], head: true, kind: K.SKIN }));                         // neck
  L.push(part(loft([
    [-.109,.012,.014,-.049],[-.099,.037,.053,-.042],[-.087,.052,.066,-.032],[-.074,.067,.079,-.018],
    [-.053,.074,.092,-.008],[-.032,.084,.096,-.003],[-.016,.087,.102,-.003],[-.001,.086,.099,.001],
    [.019,.09,.108],[.058,.092,.102,.008],[.088,.077,.081,.013],
    [.107,.045,.053,.013],[.111,.002,.003,.013]
  ],18), SKIN, { pos: [0, 0.615, -0.005], head: true, kind: K.SKIN }));      // head
  L.push(part(loft([[-.019,.009,.009],[-.014,.016,.018,-.003],[-.006,.014,.021,-.004],[.012,.011,.014,.005],[.034,.006,.01,.009]],10), SKIN, { pos: [0, 0.6, -0.105], head: true, kind: K.SKIN }));          // nose
  for (const sx of [-1, 1]) L.push(part(ell(0.03, 0.065, 0.045, 5, 3), SKIN, { pos: [sx * 0.093, 0.615, 0.0], head: true, kind: K.SKIN }));   // ears
  L.push(part(ell(0.2, 0.05, 0.07, 12, 5), SCOPE, { pos: [0, 0.625, -0.087], head: true, kind: K.GLASSES }));         // glasses / goggles
  L.push(part(loft([[-.061,.064,.071,.016],[-.035,.088,.095,.006],[-.012,.094,.108],[.001,.091,.106],[.009,.095,.11],[.039,.094,.107],[.043,.093,.106]],16), WRAP, { pos: [0, 0.549, -0.01], head: true, kind: K.WRAP }));          // balaclava / scarf over the lower face
  // Ear cups and pads follow the existing head joint and helmet mask.
  for(const side of [-1,1]){
    L.push(part(ell(.048,.092,.077,8,6),0x212726,{pos:[side*.104,.618,.002],head:true,kind:K.HELMET}));
    L.push(part(ell(.033,.073,.06,8,5),p.helmet,{pos:[side*.123,.618,.002],head:true,kind:K.HELMET}));
    L.push(part(box(.018,.087,.025),0x313431,{pos:[side*.119,.659,.005],head:true,kind:K.HELMET}));
    L.push(part(ell(.052,.026,.031,7,4),SKIN,{pos:[side*.039,.606,-.088],head:true,kind:K.SKIN}));
    L.push(part(box(.044,.014,.021),0x827159,{pos:[side*.088,.428,.278],kind:K.PACK}));
    L.push(part(box(.046,.026,.019),0x3e3731,{pos:[side*.088,.402,.277],kind:K.PACK}));
  }
  const hel = new THREE.SphereGeometry(0.128, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.56);
  // Keep the rear shell low while lifting the visor above the brow.
  const verts = hel.getAttribute('position');
  for(let i=0;i<verts.count;i++){
    const front = Math.max(0, -verts.getZ(i)/0.128);
    const edge = Math.max(0, Math.min(1, (0.09-verts.getY(i))/0.102));
    verts.setY(i,verts.getY(i)+0.059*front*edge);
  }
  hel.computeVertexNormals();
  L.push(part(hel, p.helmet, { pos: [0, 0.631, 0.005], scale: [1, 1.03, 1.08], camo: true, head: true, kind: K.HELMET }));
  L.push(part(cyl(0.127, 0.024, 12), p.band, { pos: [0, 0.653, 0.005], rot:[0.174,0,0], scale: [1, 1, 1.08], accent: true, head: true, kind: K.HELMET }));   // team helmet band
  L.push(part(cyl(0.112, 0.08, 10), p.helmet, { pos: [0, 0.685, 0], camo: true, head: true, kind: K.BOONIE }));     // soft hat crown
  L.push(part(cyl(0.2, 0.012, 12), p.helmet, { pos: [0, 0.655, 0], camo: true, head: true, kind: K.BOONIE }));      // soft hat brim
  L.push(part(new THREE.SphereGeometry(0.104, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.55), HAIR, { pos: [0, 0.628, 0.006], scale: [1, 1, 1.05], head: true, kind: K.HAIR }));
  return merge(L);
}

export function buildArm(p) {
  const upper = [
    part(ell(0.156,0.148,0.155,8,4),p.camo,{pos:[0,-0.05,0],kind:K.CLOTH,camo:true}),
    part(cyl(0.067,0.031,8),p.accent,{pos:[0,-0.12,0],accent:true}),
    part(loft([[-.141,.036,.038],[-.118,.052,.054],[-.082,.064,.065,.005],[-.061,.059,.058],[-.015,.071,.072],[.051,.077,.076],[.113,.069,.069],[.14,.026,.028]]), p.camo, { pos: [0, -0.135, 0], camo: true, kind: K.CLOTH }),
    part(cyl(0.058, 0.055, 8), p.accent, { pos: [0, -0.09, 0], accent: true }),                                       // armband
  ];
  const fore = [
    jointCuff([[-.074,.052,.059],[-.045,.061,.064],[-.015,.064,.066],[.02,.064,.066],[.06,.058,.06],[.084,.049,.051]],p.camo),
    part(tube(0.114,0.097,0.105,0.125,8),p.pants,{pos:[0,-0.067,0],kind:K.CLOTH}),
    part(cyl(0.052,0.034,8),GLOVE,{pos:[0,-0.211,0]}),
    part(cyl(.054,.028,10),WRAP,{pos:[0,-.196,0],kind:K.CLOTH}),
    part(loft([[-.132,.034,.038],[-.095,.043,.045],[-.051,.051,.056],[.004,.055,.059,.007],[.041,.062,.067],[.067,.06,.062],[.114,.049,.051],[.132,.022,.025]]), p.camo, { pos: [0, -0.125, 0], camo: true, kind: K.CLOTH }),
    ...[0,1,2,3].map(i=>part(ell(.025,.056,.062,6,4),GLOVE,{pos:[(i-1.5)*.019,-.302,-.019]})),
    part(ell(0.085, 0.1, 0.105, 8, 5), GLOVE, { pos: [0, -0.275, 0] }),                                               // gloved hand
  ];
  return { upper: merge(upper), fore: merge(fore) };
}

export function buildLeg(p) {
  const thigh = merge([
    part(loft([[-.054,.058,.022],[-.04,.071,.032],[.034,.073,.035],[.054,.062,.029]],10),p.camo,{pos:[0,-0.239,-0.082],camo:true,kind:K.CLOTH}),
    part(box(0.148,0.032,0.071),WRAP,{pos:[0,-0.20,-0.082],kind:K.CLOTH}),
    part(loft([[-.247,.05,.052],[-.21,.073,.077],[-.147,.081,.088],[-.12,.074,.08],[-.09,.087,.094],[.04,.092,.101,-.008],[.154,.093,.109],[.21,.085,.098],[.247,.053,.059]]), p.pants, { pos: [0, -0.23, 0], camo: true, kind: K.CLOTH }),
    part(ell(0.075, 0.13, 0.085, 6, 4), METAL, { pos: [0.08, -0.2, 0], kind: K.VEST }),                               // cargo pocket
  ]);
  const shin = merge([
    jointCuff([[-.09,.062,.07],[-.05,.074,.08],[-.015,.078,.082],[.02,.078,.082],[.057,.069,.074],[.09,.059,.063]],p.pants),
    part(ell(.134,.147,.079,8,5),0x41473e,{pos:[0,-.045,-.061],kind:K.CLOTH}),
    part(cyl(.073,.021,10),WRAP,{pos:[0,-.094,0],kind:K.CLOTH}),
    part(loft([[-.339,.054,.058],[-.29,.061,.064],[-.26,.072,.076],[-.242,.062,.066],[-.203,.077,.079,.009],[-.124,.078,.084,.013],[-.041,.064,.067],[.008,.055,.058]]),p.pants,{camo:true,kind:K.CLOTH}),
    part(cyl(.071,.061,10),BOOT,{pos:[0,-.303,0]}),
    part(ell(0.1, 0.1, 0.07, 6, 3), METAL, { pos: [0, -0.02, -0.075], kind: K.VEST }),                                 // knee pad
  ]);
  const boot=merge([
    jointCuff([[-.03,.057,.061],[.01,.058,.063],[.05,.063,.065],[.09,.064,.065],[.115,.055,.057]],BOOT,false),
    part(loft([[-.066,.062,.144,-.055],[-.045,.067,.148,-.055],[-.015,.065,.137,-.047],[.012,.062,.098,-.017],[.054,.058,.068],[.081,.059,.064]],12),BOOT),
    part(tube(.132,.126,.024,.299,14),0x21221f,{pos:[0,-.064,-.056]}),
    ...[0,1,2].map(n=>part(box(.071,.009,.012),0x665d46,{pos:[0,.004+n*.014,-.129+n*.019],rot:[-.55,0,0]}))
  ]);
  return { thigh, shin, boot };
}

export function buildPelvis(p) {
  return merge([
    part(tube(0.35, 0.34, 0.2, 0.22, 12), p.pants, { pos: [0, 0.03, 0], camo: true, kind: K.CLOTH }),
    part(tube(0.37, 0.37, 0.05, 0.235, 12), METAL, { pos: [0, 0.14, 0] }),                                           // belt
  ]);
}

/** Low-poly silhouette for distant bots (> 55 m, static standing pose, ~130 triangles). Same variation attributes as the near parts. */
export function buildFar(p) {
  return merge([
    part(cyl(0.1, 0.9, 5), p.pants, { pos: [-0.1, 0.45, 0], kind: K.CLOTH }),
    part(cyl(0.1, 0.9, 5), p.pants, { pos: [0.1, 0.45, 0], kind: K.CLOTH }),
    part(tube(0.44, 0.38, 0.55, 0.28, 6), p.vest, { pos: [0, 1.22, 0], kind: K.VEST }),
    part(box(0.45, 0.07, 0.3), p.accent, { pos: [0, 1.38, 0], accent: true }),
    part(ell(0.2, 0.24, 0.22, 6, 3), SKIN, { pos: [0, 1.66, 0], kind: K.SKIN }),
    part(new THREE.SphereGeometry(0.13, 6, 3, 0, Math.PI * 2, 0, Math.PI * 0.56), p.helmet, { pos: [0, 1.7, 0], kind: K.HELMET }),
    part(box(0.07, 0.1, 0.95), METAL, { pos: [0.1, 1.2, -0.4] }),
  ]);
}
