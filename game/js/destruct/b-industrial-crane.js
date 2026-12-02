// Factory hall bridge crane: two runway beams on the column rows (z +-8.5, 7.6 m up), a bridge spanning between them at x = 6 with a
// trolley, a cable and a steel coil hanging 3 m above the floor. Cutting the cable (or the trolley) drops the coil. Local = world offsets.
const STEEL = [0.25, 0.27, 0.3], YEL = [0.8, 0.62, 0.1];

export function crane(H) {
  const { solid, link, cols } = H, F0 = 0.25, YR = 7.35;
  const runway = [];
  for (const z of [-8.5, 8.5]) for (let i = 0; i < 4; i++) {
    const b = solid('cmetal', [-15 + i * 10, YR, z], [10.2, 0.5, 0.4], 600, 'metal', STEEL, { frag: 0, kind: 'beam' });
    link(b, cols.filter((c) => Math.abs(c.local.z - z) < 0.1 && Math.abs(c.local.x - (-15 + i * 10)) < 5.2), 1);
    runway.push(b);
  }
  const bx = 6, near = runway.filter((b) => Math.abs(b.local.x - bx) < 5.2);
  const bridge = solid('cmetal', [bx, YR + 0.5, 0], [0.5, 0.7, 17.6], 500, 'metal', YEL, { frag: 0, kind: 'bridge' });
  link(bridge, near, 1);
  const trolley = solid('cmetal', [bx, YR - 0.05, 1.5], [1.6, 0.8, 1.5], 300, 'metal', YEL, { frag: 0, kind: 'trolley' });
  link(trolley, [bridge], 1);
  const cable = solid('cmetal', [bx, YR - 1.75, 1.5], [0.07, 2.8, 0.07], 80, 'metal', [0.15, 0.15, 0.16], { frag: 0, kind: 'cable' });
  link(cable, [trolley], 1);
  const coil = solid('drum', [bx, F0 + 2.85, 1.5], [2.2, 1.6, 2.2], 600, 'metal', [0.36, 0.37, 0.4], { frag: 1, rot: [0, 0, Math.PI / 2], kind: 'coil' });
  link(coil, [cable], 1);
}
