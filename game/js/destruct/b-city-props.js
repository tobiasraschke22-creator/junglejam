// Berlin apartment blocks, part 2: a little furniture (wardrobes against the outer walls = cover for house fighting).
import { tint } from './util.js';

export function addRoomProps(B, r) {
  const { S, obj, rnd, n } = B;
  const place = (k, x, z, w, h, dz) => {
    const tile = k >= 1 ? B.tileAt(k, x, z) : null;
    const part = S.part(obj, { pool: 'wood', at: [x, B.L(k) + h / 2, z], size: [w, h, dz], hp: 70, mat: 'wood', tint: tint(rnd, [0.8, 0.66, 0.5], 0.18), frag: 3, kind: 'furniture' });
    if (tile) S.link(part, [tile.part], 1);
    // Keep details on the existing parent and out of paths. Decorative children fall with their support.
    if(S.ctx.quality?.key!=='low'){
      const dir = z>0 ? -1 : 1;
      const trim=(dx,dy,width,height,depth,col)=>{
        const child=S.part(obj,{pool:'wood',at:[x+dx,B.L(k)+dy,z+dir*(dz/2+depth/2-0.005)],size:[width,height,depth],
          hp:70,mat:'wood',tint:{r:col[0],g:col[1],b:col[2]},frag:0,kind:'decor'});
        child.phys=false; S.link(child,[part],1);
      };
      const oak=[0.58,0.42,0.25], light=[1.06,0.84,0.58], green=[0.36,0.57,0.52];
      if(h>1){
        trim(0,h/2,0.025,h-0.06,0.035,oak);
        for(const side of [-1,1]) trim(side*0.082,1.02,0.035,0.21,0.065,light);
        trim(0,h-0.04,w+0.04,0.08,0.055,oak);
      } else {
        for(let i=0;i<3;i++) trim(0,0.15+i*0.25,w-0.05,0.217,0.04,(i+k)%2?green:light);
      }
    }
    S.cell(obj, [part], { material: 'wood' });
  };
  const rooms = (cs, x0, x1, zWall, dir, k) => {
    cs.forEach((c, i) => {
      const lo = i === 0 ? x0 : (cs[i - 1] + c) / 2, hi = i === cs.length - 1 ? x1 : (c + cs[i + 1]) / 2, rw = hi - lo;
      if (rw < 3.6) return;
      const sgn = (i + k) % 2 ? 1 : -1, off = Math.min(1.6, rw / 2 - 0.75);
      if (rnd() < 0.8) place(k, c + sgn * off, zWall + dir * 0.32, 1.0, 1.9, 0.5);
      if (rnd() < 0.45) place(k, c - sgn * (off - 0.2), zWall + dir * 0.28, 0.9, 0.8, 0.45);
    });
  };
  for (let k = 0; k < n; k++) {
    rooms(r.fc, r.xa, r.xe, r.zF1, -1, k);          // against the front facade
    rooms(r.bc, r.xb0, r.xe, r.zB0, 1, k);          // against the back facade
  }
}
