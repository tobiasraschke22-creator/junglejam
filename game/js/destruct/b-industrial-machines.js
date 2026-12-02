// Factory hall machines: presses, lathes, conveyor belts and boilers as destructible steel blocks (cover on the hall floor), plus hanging
// lamps (glow at dusk / night). Local = world offsets of the hall. Every machine leaves >= 2.4 m lanes to the next.
const M = [  // x, z, sx, sz, h, [r, g, b]
  [-12, -2, 4.0, 3.0, 2.6, [0.5, 0.24, 0.17]], [-2.5, -3.5, 3.2, 2.2, 2.0, [0.2, 0.36, 0.3]], [-9, 4.5, 2.6, 2.6, 3.2, [0.42, 0.44, 0.47]],
  [10, 3.5, 4.4, 2.4, 2.2, [0.2, 0.3, 0.45]], [13, -4.5, 3.0, 3.0, 2.8, [0.5, 0.24, 0.17]], [-17.5, -9.5, 2.6, 2.0, 1.6, [0.45, 0.4, 0.2]],
  [2, 6.5, 9.0, 0.9, 1.0, [0.22, 0.22, 0.24]], [-6.5, -9, 0.9, 6.0, 1.0, [0.22, 0.22, 0.24]], [16, 4.5, 1.6, 2.4, 1.4, [0.4, 0.42, 0.45]],
];
const GLOW = { night: 3.2, dusk: 1.7 };

export function machines(H) {
  const { solid, part, link, S, roof } = H, F0 = 0.25;
  for (const [x, z, sx, sz, h, c] of M) {
    const m = solid('cmetal', [x, F0 + h / 2, z], [sx, h, sz], 520, 'metal', c, { frag: 1, kind: 'machine' });
    if (sx > 2.4 && sz > 2.4) link(part('cmetal', [x, F0 + h + 0.2, z], [sx * 0.5, 0.4, sz * 0.5], 80, 'metal', [0.15, 0.16, 0.17], { frag: 0 }), [m], 1);   // flywheel / hood on top
  }
  for (const [x, z, d, h] of [[17.5, 8, 2.6, 4.6], [-17.5, 6.2, 2.4, 4.2]]) solid('drum', [x, F0 + h / 2, z], [d, h, d], 500, 'metal', [0.33, 0.3, 0.27], { frag: 1, kind: 'boiler' });
  const k = GLOW[S.ctx.settings?.timeOfDay] || 0.25;
  for (const [x, z] of [[-10, -6], [-10, 6], [0, 0], [10, -6], [10, 6], [0, 7]]) {
    const pole = part('cmetal', [x, 8.2, z], [0.03, 1.3, 0.03], 30, 'metal', [0.1, 0.1, 0.1], { frag: 0 }), lamp = part('cglow', [x, 7.5, z], [0.7, 0.14, 0.7], 20, 'metal', { r: 1.0 * k, g: 0.88 * k, b: 0.64 * k }, { frag: 0 });
    pole.phys = false; lamp.phys = false;
    link(pole, roof.filter((r) => Math.abs(r.local.x - x) < 4 && Math.abs(r.local.z - z) < 4), 1); link(lamp, [pole], 1);
  }
}
