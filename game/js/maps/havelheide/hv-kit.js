// Havelheide static structures: a local frame helper on top of the ExtraKit (world/extras-kit.js). A frame has an origin (x, z), a yaw
// (same convention as destruct props: local +z is the door side, rot = yaw) and the ground level; boxes are given in local metres.
const hmin = (k, p, hx, hz) => {
  let m = Infinity;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const c = Math.cos(p.rot), s = Math.sin(p.rot); m = Math.min(m, k.h(p.x + a * hx * c + b * hz * s, p.z - a * hx * s + b * hz * c)); }
  return m;
};

/** frame(k, { x, z, rot }, { y }) -> { w(lx, lz), box(kind, lx, y0, lz, hx, hy, hz, o), cyl(kind, lx, y0, lz, y1, r, o), y } with y0/y1 above the frame level `y`. */
export function frame(k, p, o = {}) {
  const c = Math.cos(p.rot), s = Math.sin(p.rot), y = o.y ?? hmin(k, p, o.hx ?? 6, o.hz ?? 6);
  const w = (lx, lz) => [p.x + lx * c + lz * s, p.z - lx * s + lz * c];
  return {
    y, w,
    /** Box from local y0 to y0 + 2 hy (relative to the frame level). */
    box(kind, lx, y0, lz, hx, hy, hz, bo = {}) { const [x, z] = w(lx, lz); return k.box(kind, x, y + y0 + hy, z, hx, hy, hz, p.rot, bo); },
    cyl(kind, lx, y0, lz, y1, r, co = {}) { const [x, z] = w(lx, lz); return k.cyl(kind, x, y + y0, z, y + y1, r, co); },
  };
}
export const STONE = [0.78, 0.74, 0.68], CONCRETE = [0.7, 0.7, 0.68], STEEL = [0.42, 0.45, 0.5], DARK = [0.16, 0.16, 0.18], RED = [1.05, 0.5, 0.36];
