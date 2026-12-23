// Berlin facade decor (visual only, built into the EXISTING instanced pools, so no new draw calls):
// window mullions, blinds, open shutters, balconies, air-conditioning units, satellite dishes, shop signs + awnings above
// the doors, posters, graffiti tags and ivy on the ground-floor piers. Every piece joins the destruction group of the wall
// section it hangs on (visual only, no collider) so it falls together with it.
import * as THREE from 'three';
import { mulberry32 } from '../core/noise.js';
import { K } from './b-city-wall.js';
import { CITY } from '../world/layout.js';
import { createDecorExtra } from './b-city-decor-extra.js';

const PASTEL = [[0.95, 0.9, 0.78], [0.8, 0.88, 0.8], [0.85, 0.82, 0.9], [0.95, 0.85, 0.82], [0.96, 0.96, 0.94], [0.7, 0.62, 0.5]];
const SHUTTER = [[0.22, 0.4, 0.26], [0.42, 0.28, 0.18], [0.25, 0.33, 0.45], [0.5, 0.2, 0.17], [0.82, 0.8, 0.72]];
const SIGN = [[1.0, 0.25, 0.2], [1.0, 0.75, 0.15], [0.2, 0.55, 1.0], [0.3, 0.9, 0.45], [1.0, 0.95, 0.85], [0.95, 0.35, 0.75]];
const POSTER = [[0.85, 0.2, 0.18], [0.9, 0.8, 0.25], [0.2, 0.4, 0.75], [0.92, 0.92, 0.88], [0.12, 0.12, 0.14], [0.9, 0.5, 0.65]];
const TAG = [[0.95, 0.2, 0.5], [0.2, 0.8, 0.9], [0.95, 0.85, 0.15], [0.35, 0.9, 0.3], [0.95, 0.95, 0.95]];
const pick = (R, a) => a[Math.floor(R() * a.length) % a.length];
const q = new THREE.Quaternion(), qa = new THREE.Quaternion(), ax = new THREE.Vector3(), ay = new THREE.Vector3(0, 1, 0);

/** Decor helper for one apartment block. B = building context (b-city-building.js). */
export function createDecor(B, seed) {
  const { S, obj, plat } = B, R = mulberry32(seed | 0), { TO } = K;
  const tod = S.ctx.settings?.timeOfDay, low = S.ctx.quality?.key === 'low', rich = !low && S.ctx.quality?.key !== 'medium', slim = low && CITY.slim;   // low: only the large-scale decor (shutters, balconies, signs ...)
  // One colour scheme per address. Keep the gameplay random stream unchanged.
  const enamel = [[0.08,0.34,0.38],[0.69,0.27,0.12],[0.23,0.31,0.49],[0.65,0.45,0.16]][Math.abs(seed)%4];
  const stone = plat ? [0.85,0.88,0.92] : [1.05,0.91,0.72];
  const signK = tod === 'night' ? 1.5 : tod === 'dusk' ? 0.9 : 0.5;
  let host = null;                                               // wall piece the decor hangs on: its trim comes down with it (core.js afterRelease)
  /** Piece on a facade run o: along = position along the wall, y = absolute local y, off = distance from the wall centre line (outward). */
  function put(o, grp, pool, mat, along, y, w, h, t, off, tn, opt = {}) {
    const n = o.nrm, ox = o.axis === 'x' ? 0 : 1;
    const at = o.axis === 'x' ? [along, y, o.fixed + n[1] * off] : [o.fixed + n[0] * off, y, along];
    const size = opt.size || (ox ? [t, h, w] : [w, h, t]);
    const p = S.part(obj, { pool, at, size, hp: 1e9, mat, tint: { r: tn[0], g: tn[1], b: tn[2] }, frag: 0, kind: 'decor', q: opt.q });
    p.phys = false;
    if (grp) { p.group = grp; grp.members.push(p); }
    if (host) (host.trim ??= []).push(p);
    return p;
  }
  const yawOf = (o) => Math.atan2(o.nrm[0], o.nrm[1]);
  const extra = createDecorExtra(B, put, seed);                  // per-map extras (flower boxes, damage, snow ledges), null on plain Berlin
  const jit = (c, v = 0.08) => { const k = 1 + (R() - 0.5) * v * 2; return [c[0] * k, c[1] * k, c[2] * k]; };

  // Stucco bands (Medium and up): one strip per pier (reaching to the middle of the openings beside it), falls with it. The belt covers the bare slab edge between the storeys.
  const coat = plat ? [0.8, 0.82, 0.83] : [1.12, 1.06, 0.95], base = plat ? [1.0, 1.02, 1.05] : [1.2, 1.13, 1.02], PUT = plat ? 'cpanel' : 'cplaster', PM = plat ? 'concrete' : 'plaster';
  function bands(o, k, a, b, grp) {
    if (low || !o.nrm) return;
    const front = o.id === 'F' || o.id === 'B', top = k === B.n - 1, out = top ? 0.2 : 0.07, c = (a + b) / 2;
    const first = Math.abs(a - o.from) < 0.01, last = Math.abs(b - o.to) < 0.01, ext = (e) => (front ? e : TO);   // side walls stop short of the corner by TO
    const op = (e, s) => o.ops.find((v) => Math.abs(v.c - s * v.ow / 2 - e) < 0.01)?.c ?? e;
    const strip = (pool, mat, x0, x1, y, h, t, col) => put(o, grp, pool, mat, (x0 + x1) / 2, y, x1 - x0, h, t, TO / 2 + t / 2, col);
    strip(PUT, PM, first ? a - ext(out) : op(a, -1), last ? b + ext(out) : op(b, 1), B.L(k + 1) - K.T / 2, K.T + (top ? 0.16 : 0.08), out, coat);
    if (o.id === 'B' && c < -B.w / 2 + TO + K.CORE_W + 0.6) return;            // painted stairwell bay
    if (k === 0) strip('cpanel', 'concrete', first ? a - ext(0.05) : a, last ? b + ext(0.05) : b, B.L(0) + 0.24, 0.5, 0.05, base);
    else if (rich && !plat && front && b - a > 0.6) {
      if (first) strip(PUT, PM, a, a + 0.44, B.L(k) + K.HW / 2, K.HW, 0.05, coat);
      if (last) strip(PUT, PM, b - 0.44, b, B.L(k) + K.HW / 2, K.HW, 0.05, coat);
    }
  }

  return {
    window(o, k, a, b, sill, top, grp) {
      if (slim) return;
      if (extra) extra.window(o, k, a, b, sill, top, grp);
      const w = b - a, c = (a + b) / 2, hg = top - sill, y0 = B.L(k), ym = y0 + sill + hg / 2, r = R();
      // Recessed windows read at street level. Attach trim to the existing wall group.
      if (!low && o.nrm && (rich || o.id === 'F' || o.id === 'B')) {
        const trim = plat ? [0.65,0.71,0.76] : [0.96,0.86,0.69];
        put(o,grp,'cmetal','metal',c,y0+sill-0.065,w+0.28,0.13,0.29,TO/2+0.10,trim);
        if (!plat || k===1) {
          put(o,grp,'cmetal','metal',c,y0+top+0.11,w+0.38,0.18,0.25,TO/2+0.08,trim);
          if (!plat && k===1) {
            for(const side of [-1,1]) put(o,grp,'cmetal','metal',c+side*(w/2+0.07),ym,0.12,hg,0.12,TO/2+0.04,trim);
          }
        }
      }
      if (low && r < 0.24) { /* no small window detail on low */ }
      else if (r < 0.14) {                                        // mullion (+ transom)
        const col = R() < 0.6 ? [0.88, 0.88, 0.85] : [0.3, 0.22, 0.16];
        put(o, grp, 'cmetal', 'metal', c, ym, 0.05, hg, 0.05, 0, col);
        if (R() < 0.5) put(o, grp, 'cmetal', 'metal', c, y0 + top - hg * 0.28, w, 0.05, 0.05, 0, col);
      } else if (r < 0.24) {                                      // blind / curtain drawn part way
        const f = 0.3 + R() * 0.5;
        put(o, grp, 'cplaster', 'plaster', c, y0 + top - (hg * f) / 2, w - 0.08, hg * f, 0.03, -0.07, jit(pick(R, PASTEL), 0.1));
      } else if (!plat && r < 0.36) {                              // open shutters beside the window
        const col = jit(pick(R, SHUTTER), 0.1);
        for (const s of [-1, 1]) put(o, grp, 'wood', 'wood', c + s * (w / 2 + 0.28), ym, 0.5, hg + 0.1, 0.05, TO / 2 + 0.03, col);
      }
      const street = o.id==='F' || o.id==='B';
      const skip = k < 1 || R() > (low ? 0.14 : 0.2);
      const stack = !low && street && o.nrm && Math.abs(c) < B.w*0.30 && c*(seed%2===0?1:-1)>=0;
      if (stack) {
        const span=Math.min(w+0.93,2.52), front=TO/2+1.06;
        put(o,grp,'cpanel','concrete',c,y0+0.035,span,0.15,1.14,TO/2+0.50,stone);
        put(o,grp,'cmetal','metal',c,y0+0.55,span,0.76,0.09,front,enamel);
        put(o,grp,'cmetal','metal',c,y0+1.05,span+0.05,0.065,0.11,front,stone);
        for(const side of [-1,1]){
          put(o,grp,'cmetal','metal',c+side*(span/2-0.045),y0+0.57,0.085,0.94,1.10,TO/2+0.55,enamel);
        }
        if((k+seed)%2===0){
          put(o,grp,'wood','wood',c,y0+0.87,span*0.58,0.22,0.26,front+0.14,[0.65,0.29,0.16]);
          put(o,grp,'cgreen','leaf',c,y0+1.02,span*0.54,0.13,0.22,front+0.14,[0.22,0.49,0.14]);
        }
        return;
      }
      if (skip) return;
      const r2 = R(), n = o.nrm;
      if (r2 < 0.33 && o.id !== 'W' && o.id !== 'E') {            // balcony
        const bw = w + 0.9, yS = y0 + 0.02;
        put(o, grp, 'cpanel', 'concrete', c, yS, bw, 0.16, 1.1, TO / 2 + 0.55, jit([0.78, 0.78, 0.76], 0.1));
        if (plat) {
          put(o, grp, 'cpanel', 'concrete', c, yS + 0.55, bw, 0.9, 0.08, TO / 2 + 1.05, jit([0.74, 0.76, 0.78], 0.1));
          for (const s of [-1, 1]) put(o, grp, 'cpanel', 'concrete', c + s * (bw / 2 - 0.04), yS + 0.55, 0.08, 0.9, 1.0, TO / 2 + 0.55, [0.72, 0.74, 0.76]);
        } else {
          const rail = [0.1, 0.12, 0.11];
          for (const h of [1.0, 0.5]) put(o, grp, 'cmetal', 'metal', c, yS + h, bw, 0.04, 0.04, TO / 2 + 1.07, rail);
          for (const s of [-1, 1]) put(o, grp, 'cmetal', 'metal', c + s * (bw / 2 - 0.02), yS + 1.0, 0.04, 0.04, 1.0, TO / 2 + 0.55, rail);
        }
      } else if (r2 < 0.66) {                                     // air-conditioning unit with fan grille
        const s = R() < 0.5 ? -1 : 1, al = s > 0 ? b + 0.6 : a - 0.6;
        put(o, grp, 'cmetal', 'metal', al, y0 + sill + 0.05, 0.7, 0.5, 0.32, TO / 2 + 0.16, [0.9, 0.91, 0.9]);
        put(o, grp, 'cmetal', 'metal', al, y0 + sill + 0.05, 0.42, 0.42, 0.02, TO / 2 + 0.33, [0.1, 0.1, 0.11]);
      } else if (k >= 2) {                                        // satellite dish on a short arm
        const s = R() < 0.5 ? -1 : 1, al = s > 0 ? b + 0.65 : a - 0.65, tilt = 0.35;
        put(o, grp, 'cmetal', 'metal', al, y0 + sill + 0.1, 0.05, 0.05, 0.45, TO / 2 + 0.22, [0.3, 0.3, 0.32]);
        ax.set(n[0] * Math.cos(tilt), Math.sin(tilt), n[1] * Math.cos(tilt));
        q.setFromUnitVectors(ay, ax);
        put(o, grp, 'drum', 'stone', al, y0 + sill + 0.15, 0.8, 0.07, 0.8, TO / 2 + 0.5, jit([0.82, 0.83, 0.85], 0.1),
          { q: q.clone(), size: [0.8, 0.07, 0.8] });
      }
    },
    door(o, a, b, grp) {                                          // shop sign (glows at dusk) + striped awning
      const y0 = B.L(0), c = (a + b) / 2, w = b - a;
      if (R() < 0.4) {
        const col = pick(R, SIGN);
        put(o, grp, 'cglow', 'metal', c, y0 + 2.62, w + 0.6, 0.4, 0.08, TO / 2 + 0.04, col.map((v) => v * signK));
      }
      if (!slim && R() < 0.3) {
        const col = jit(pick(R, SHUTTER), 0.1);
        q.setFromAxisAngle(ay, yawOf(o)); qa.setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.38); q.multiply(qa);
        put(o, grp, 'cplaster', 'plaster', c, y0 + 2.45, w + 0.7, 0.04, 0.95, TO / 2 + 0.4, col, { q: q.clone(), size: [w + 0.7, 0.04, 0.95] });
      }
    },
    pier(o, a, b, part, k) {
      host = part;
      try { this.pierDecor(o, a, b, part.group, k); } finally { host = null; }
    },
    pierDecor(o, a, b, grp, k) {                                       // poster / tag / ivy on ground-floor wall pieces
      if (extra) extra.pier(o, a, b, grp, k);
      bands(o, k, a, b, grp);
      const len = b - a, c = (a + b) / 2, y0 = B.L(k), r = R();
      // Painted stairwell bay on the blank rear wall, attached floor by floor.
      const rear = o.id==='B', edge = -B.w/2 + TO;
      if (!low && o.nrm && rear && c < edge + K.CORE_W + 0.6) {
        const panel = plat ? enamel : enamel.map(v=>v*0.83);
        put(o,grp,'cmetal','metal',c,y0+K.HW/2,len-0.01,K.H-0.04,0.07,TO/2+0.022,panel);
        if(k===B.n-1 && edge+1.35>=a && edge+1.35<b){
          // Seven segments, mirrored local x on the rear elevation.
          const digit=2+Math.abs(seed)%8;
          const mask=[0,0,91,79,102,109,125,7,127,111][digit];
          const unit=Math.min(0.52,len*0.36);
          const parts=[[0,1.8],[1,0.9],[1,-0.9],[0,-1.8],[-1,-0.9],[-1,0.9],[0,0]];
          parts.forEach(([dx,dy],i)=>{
            if(mask & (1<<i)) put(o,grp,'cmetal','metal',c-dx*unit,y0+1.45+dy*unit,
              (dx?0.34:1.9)*unit,(dx?1.7:0.34)*unit,0.055,TO/2+0.09,[1.55,1.46,1.16]);
          });
        }
      }
      if (len < 1.1 || k > 0) return;
      if (r < 0.1) put(o, grp, 'cplaster', 'plaster', c + (R() - 0.5) * 0.4, y0 + 1.5, 0.5 + R() * 0.3, 0.7 + R() * 0.3, 0.012, TO / 2 + 0.008, pick(R, POSTER));
      else if (r < 0.17) {
        const w = 0.8 + R() * 0.8, h = 0.3 + R() * 0.3, cc = c + (R() - 0.5) * 0.4, yy = y0 + 0.8 + R() * 0.5;
        put(o, grp, 'cplaster', 'plaster', cc, yy, w, h, 0.01, TO / 2 + 0.006, [0.06, 0.06, 0.07]);
        put(o, grp, 'cplaster', 'plaster', cc, yy, w - 0.12, h - 0.1, 0.01, TO / 2 + 0.012, pick(R, TAG));
      } else if (r < 0.24 && len > 1.5) {
        const w = Math.min(len * 0.85, 1.4 + R() * 1.4);
        const ih = 0.8 + R() * 0.9, sz = o.axis === 'x' ? [w, ih, 0.05] : [0.05, ih, w];
        put(o, grp, 'cgreen', 'leaf', c, y0 + 0.05, w, sz[1], 0.05, TO / 2 + 0.03, jit([1.0, 1.12, 0.9], 0.15), { size: sz });
      }
    },
  };
}
