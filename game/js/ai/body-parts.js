// Body part geometry of the bot soldier: rounded forms (ellipsoids, tapered tubes, capsules with few segments).
// Per-bot variants (headgear, face cover, pack, skin, cloth tone) live in the SAME meshes and are switched in the
// vertex shader through the vertex attribute aPart (body-vary.js) - no extra draw calls or instances.
import * as THREE from 'three';
import { part, loft, jointCuff, box, rbox, strap, cyl, ell, tube, merge, PART as K } from './body-prim.js';
import { buildHead } from './body-head.js';

// One neutral palette for both teams; accent parts (accent: true) take the team colour per instance.
export const PAL = { camo: 0xb2b68e, pants: 0xa3a87f, vest: 0x4a4f48, accent: 0xffffff, helmet: 0x4d5640, band: 0xffffff };
const BOOT = 0x3a3028, GLOVE = 0x2b2a26, METAL = 0x2a2c2f, WRAP = 0x3c4136;

export function buildTorso(p) {
  const L = [...buildHead(p)], add = (geo, color, o) => L.push(part(geo, color, o)), both = (fn) => { fn(-1); fn(1); };
  const V = { kind: K.VEST }, P = { kind: K.PACK };
  // jacket with collar
  add(loft([[0.0, 0.152, 0.108], [0.05, 0.163, 0.117], [0.1, 0.158, 0.114], [0.17, 0.168, 0.118], [0.28, 0.195, 0.128, -0.004], [0.38, 0.208, 0.126, -0.002], [0.45, 0.19, 0.112, 0.004], [0.495, 0.118, 0.086, 0.008], [0.51, 0.08, 0.075, 0.01]], 18), p.camo, { camo: true, kind: K.CLOTH });
  add(ell(0.45, 0.13, 0.215, 14, 6), p.camo, { pos: [0, 0.437, 0.004], camo: true, kind: K.CLOTH });
  add(loft([[0.485, 0.086, 0.084, 0.008], [0.515, 0.08, 0.077, 0.01], [0.538, 0.08, 0.076, 0.012], [0.535, 0.066, 0.062, 0.012]], 14), p.pants, { camo: true, kind: K.CLOTH });
  // plate carrier: front and back plate, cummerbund, shoulder straps, webbing rows
  add(rbox(0.29, 0.33, 0.062, 0.022), p.vest, { pos: [0, 0.285, -0.128], rot: [0.03, 0, 0], ...V });
  add(rbox(0.29, 0.34, 0.05, 0.02), p.vest, { pos: [0, 0.29, 0.128], ...V });
  add(loft([[0.12, 0.176, 0.126], [0.135, 0.186, 0.134], [0.24, 0.198, 0.138], [0.255, 0.186, 0.128]], 16), p.vest, V);
  both((s) => {
    add(strap([s * 0.1, 0.425, -0.13], [s * 0.112, 0.502, -0.035], 0.05, 0.013), p.vest, V);
    add(strap([s * 0.112, 0.502, -0.035], [s * 0.112, 0.502, 0.05], 0.05, 0.013), p.vest, V);
    add(strap([s * 0.112, 0.502, 0.05], [s * 0.1, 0.43, 0.13], 0.05, 0.013), p.vest, V);
    add(rbox(0.055, 0.018, 0.05, 0.006), p.accent, { pos: [s * 0.178, 0.481, 0.004], rot: [0, 0, -s * 0.5], accent: true });        // shoulder tab
    add(rbox(0.036, 0.024, 0.012, 0.003), METAL, { pos: [s * 0.1, 0.418, -0.16] });                                              // buckle
    add(rbox(0.05, 0.105, 0.075, 0.012), p.vest, { pos: [s * 0.196, 0.2, -0.035], rot: [0, s * 0.2, 0], ...V });                  // side pouch
  });
  for (const y of [0.335, 0.36]) add(rbox(0.25, 0.009, 0.008, 0.002), 0x5d5f4d, { pos: [0, y, -0.161], ...V });
  // three rifle magazines in open pouches
  for (const n of [-1, 0, 1]) {
    const x = n * 0.084;
    add(rbox(0.074, 0.115, 0.044, 0.01), p.vest, { pos: [x, 0.2, -0.176], ...V });
    add(rbox(0.058, 0.06, 0.026, 0.005), METAL, { pos: [x, 0.272, -0.174], rot: [0.06, 0, 0] });
    add(rbox(0.018, 0.1, 0.006, 0.002), WRAP, { pos: [x, 0.232, -0.2] });
    add(rbox(0.064, 0.012, 0.006, 0.002), 0x5d5f4d, { pos: [x, 0.17, -0.199], ...V });
  }
  add(rbox(0.1, 0.075, 0.03, 0.01), p.vest, { pos: [0, 0.115, -0.152], rot: [-0.12, 0, 0], ...V });                               // drop pouch
  // chest panel: team tab left, class insignia right (kinds 11..14: only the class of the bot shows)
  add(rbox(0.07, 0.036, 0.008, 0.002), p.accent, { pos: [-0.062, 0.396, -0.162], accent: true });
  for (let n = 0; n < 4; n++) {
    const kind = 11 + n, stripes = n === 1 ? 2 : n === 3 ? 1 : 3;
    add(rbox(0.07, 0.036, 0.008, 0.002), [0x4c5435, 0xe6dcc0, 0xc58a3a, 0x354752][n], { pos: [0.062, 0.396, -0.162], kind });
    for (let i = 0; i < stripes; i++) add(box(0.007, 0.024, 0.004), n === 1 ? 0xa8322a : 0x20271f, { pos: [0.062 + (n === 1 ? 0 : (i - (stripes - 1) / 2) * 0.016), 0.396, -0.167], rot: [0, 0, n === 1 ? i * 1.57 : n === 2 ? -0.49 : 0.36], kind });
  }
  // radio on the left shoulder blade with a whip antenna
  add(rbox(0.06, 0.14, 0.036, 0.008), METAL, { pos: [-0.13, 0.36, 0.168], kind: K.RADIO });
  add(cyl(0.012, 0.03, 6), 0x15181a, { pos: [-0.13, 0.445, 0.168], kind: K.RADIO });
  add(cyl(0.0035, 0.34, 4), 0x15181a, { pos: [-0.135, 0.62, 0.175], rot: [0.05, 0, 0.03], kind: K.RADIO });
  // backpack: bag, lid, front pocket, side pockets, straps, sleeping mat
  add(rbox(0.27, 0.34, 0.125, 0.04), p.helmet, { pos: [0, 0.27, 0.212], camo: true, ...P });
  add(rbox(0.28, 0.075, 0.145, 0.03), p.pants, { pos: [0, 0.437, 0.212], rot: [0.08, 0, 0], camo: true, ...P });
  add(rbox(0.19, 0.17, 0.05, 0.022), p.pants, { pos: [0, 0.225, 0.29], camo: true, ...P });
  add(rbox(0.1, 0.03, 0.01, 0.003), p.accent, { pos: [0, 0.345, 0.278], accent: true, ...P });
  add(cyl(0.05, 0.31, 12), 0x5f6148, { pos: [0, 0.075, 0.215], rot: [0, 0, Math.PI / 2], ...P });
  both((s) => {
    add(rbox(0.05, 0.17, 0.085, 0.02), p.pants, { pos: [s * 0.152, 0.23, 0.208], camo: true, ...P });
    add(rbox(0.02, 0.37, 0.008, 0.003), WRAP, { pos: [s * 0.075, 0.29, 0.277], ...P });
    add(rbox(0.026, 0.022, 0.012, 0.004), METAL, { pos: [s * 0.075, 0.375, 0.285], ...P });
    add(cyl(0.053, 0.022, 12), WRAP, { pos: [s * 0.085, 0.075, 0.215], rot: [0, 0, Math.PI / 2], ...P });
  });
  return merge(L);
}

export function buildArm(p) {
  const upper = [
    part(ell(0.156,0.148,0.155,8,4),p.camo,{pos:[0,-0.05,0],kind:K.CLOTH,camo:true}),
    part(loft([[-.141,.036,.038],[-.118,.052,.054],[-.082,.064,.065,.005],[-.061,.059,.058],[-.015,.071,.072],[.051,.077,.076],[.113,.069,.069],[.14,.026,.028]]), p.camo, { pos: [0, -0.135, 0], camo: true, kind: K.CLOTH }),
    part(loft([[-0.022, 0.066, 0.068], [-0.018, 0.0705, 0.072], [0.018, 0.0735, 0.0745], [0.022, 0.069, 0.07]], 12), p.accent, { pos: [0, -0.105, 0], accent: true }),                                       // armband
  ];
  const fore = [
    jointCuff([[-.074,.052,.059],[-.045,.061,.064],[-.015,.064,.066],[.02,.064,.066],[.06,.058,.06],[.084,.049,.051]],p.camo),
    part(rbox(0.092, 0.11, 0.04, 0.018), 0x41473e, { pos: [0, -0.02, 0.052], kind: K.CLOTH }),                      // elbow pad
    part(cyl(0.052,0.034,8),GLOVE,{pos:[0,-0.211,0]}),
    part(cyl(.054,.028,10),WRAP,{pos:[0,-.196,0],kind:K.CLOTH}),
    part(loft([[-.132,.034,.038],[-.095,.043,.045],[-.051,.051,.056],[.004,.055,.059,.007],[.041,.062,.067],[.067,.06,.062],[.114,.049,.051],[.132,.022,.025]]), p.camo, { pos: [0, -0.125, 0], camo: true, kind: K.CLOTH }),
    part(rbox(0.082, 0.085, 0.04, 0.014), GLOVE, { pos: [0, -0.252, 0.002] }),                                        // palm + knuckle guard
    part(rbox(0.076, 0.026, 0.022, 0.008), 0x1b1b19, { pos: [0, -0.276, 0.02] }),
    ...[0, 1, 2, 3].flatMap((i) => {                                                                                // curled fingers, two joints each
      const x = (i - 1.5) * 0.0205, l = [0.92, 1, 0.97, 0.82][i];
      return [part(rbox(0.019, 0.04 * l, 0.021, 0.007), GLOVE, { pos: [x, -0.307, -0.006], rot: [0.35, 0, 0] }), part(rbox(0.018, 0.019, 0.036 * l, 0.007), GLOVE, { pos: [x, -0.322, -0.03], rot: [-0.25, 0, 0] })];
    }),
    part(rbox(0.022, 0.05, 0.024, 0.008), GLOVE, { pos: [0.046, -0.262, -0.024], rot: [0.7, 0, 0.12] }),              // thumb
  ];
  return { upper: merge(upper), fore: merge(fore) };
}

export function buildLeg(p) {
  const thigh = merge([
    part(loft([[-.247,.05,.052],[-.21,.073,.077],[-.147,.081,.088],[-.12,.074,.08],[-.09,.087,.094],[.04,.092,.101,-.008],[.154,.093,.109],[.21,.085,.098],[.247,.053,.059]]), p.pants, { pos: [0, -0.23, 0], camo: true, kind: K.CLOTH }),
    part(rbox(0.026, 0.13, 0.09, 0.01), p.pants, { pos: [0.084, -0.22, 0], camo: true, kind: K.CLOTH }), part(rbox(0.026, 0.13, 0.09, 0.01), p.pants, { pos: [-0.084, -0.22, 0], camo: true, kind: K.CLOTH }),                               // cargo pocket
  ]);
  const shin = merge([
    jointCuff([[-.09,.062,.07],[-.05,.074,.08],[-.015,.078,.082],[.02,.078,.082],[.057,.069,.074],[.09,.059,.063]],p.pants),
    part(rbox(.112,.14,.05,.024),0x41473e,{pos:[0,-.03,-.066],kind:K.CLOTH}),
    part(cyl(.073,.021,10),WRAP,{pos:[0,-.094,0],kind:K.CLOTH}),
    part(loft([[-.339,.054,.058],[-.29,.061,.064],[-.26,.072,.076],[-.242,.062,.066],[-.203,.077,.079,.009],[-.124,.078,.084,.013],[-.041,.064,.067],[.008,.055,.058]]),p.pants,{camo:true,kind:K.CLOTH}),
    part(cyl(.071,.061,10),BOOT,{pos:[0,-.303,0]}),
    part(rbox(0.082, 0.082, 0.03, 0.013), METAL, { pos: [0, -0.022, -0.085], kind: K.VEST }),                                 // knee pad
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
    part(loft([[-0.105, 0.09, 0.08], [-0.045, 0.172, 0.12, 0.004], [0.03, 0.178, 0.122, 0.006], [0.1, 0.163, 0.114], [0.15, 0.155, 0.11]], 16), p.pants, { camo: true, kind: K.CLOTH }),
    part(loft([[0.092, 0.166, 0.118], [0.096, 0.174, 0.125], [0.134, 0.17, 0.123], [0.138, 0.16, 0.115]], 16), WRAP),                  // belt
    part(rbox(0.05, 0.036, 0.014, 0.005), METAL, { pos: [0, 0.115, -0.125] }),
    part(rbox(0.05, 0.1, 0.085, 0.014), p.vest, { pos: [-0.178, 0.07, -0.01], kind: K.VEST }),                                       // belt pouch left, canteen right
    part(rbox(0.056, 0.12, 0.08, 0.022), p.helmet, { pos: [0.18, 0.06, 0.03], camo: true, kind: K.CLOTH }),
    part(rbox(0.11, 0.08, 0.05, 0.014), p.vest, { pos: [0.02, 0.075, 0.13], kind: K.VEST }),
  ]);
}

/** Low-poly silhouette for distant bots (> 55 m, static standing pose, ~130 triangles). Same variation attributes as the near parts. */
export function buildFar(p) {
  return merge([
    part(cyl(0.1, 0.9, 5), p.pants, { pos: [-0.1, 0.45, 0], kind: K.CLOTH }),
    part(cyl(0.1, 0.9, 5), p.pants, { pos: [0.1, 0.45, 0], kind: K.CLOTH }),
    part(tube(0.44, 0.38, 0.55, 0.28, 6), p.vest, { pos: [0, 1.22, 0], kind: K.VEST }),
    part(box(0.45, 0.07, 0.3), p.accent, { pos: [0, 1.38, 0], accent: true }),
    part(ell(0.2, 0.24, 0.22, 6, 3), 0xffffff, { pos: [0, 1.66, 0], kind: K.SKIN }),
    part(new THREE.SphereGeometry(0.13, 6, 3, 0, Math.PI * 2, 0, Math.PI * 0.56), p.helmet, { pos: [0, 1.7, 0], kind: K.HELMET }),
    part(box(0.07, 0.1, 0.95), METAL, { pos: [0.1, 1.2, -0.4] }),
  ]);
}
