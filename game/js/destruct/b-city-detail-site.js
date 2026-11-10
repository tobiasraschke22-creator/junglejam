// Construction-site and yard detail (berlin-site / berlin-hof), part of b-city-detail.js. Low, thin or small pieces only, visual only.
// detail keys: cones [[x,z]], tapes [[x0,z0,x1,z1]], pallets [[x,z,rot]], reels [[x,z]], heaps [[x,z,r,kind]] (kind 'sand' | 'gravel'),
// planks [[x,z,rot]], warn [[x,z]] (blinking-style lamp posts), beaters [[x,z,rot]] (Berlin carpet beating frames).
const SAND = [[0.82, 0.7, 0.5], [0.6, 0.6, 0.58]];
const PAL = [0.7, 0.55, 0.38];

export function addSiteDetail(K) {
  const { H, D, R, free, c, S, low, seg } = K;
  if (D.cones) for (const [x, z] of D.cones) {
    if (!free(x, z)) continue;
    const o = H.here('cone', x, z, 0);
    H.part(o, 'cplaster', 'plaster', [0, 0.03, 0], [0.34, 0.06, 0.34], c([0.1, 0.1, 0.1]));          // base plate
    H.part(o, 'cplaster', 'plaster', [0, 0.28, 0], [0.2, 0.45, 0.2], c([1.0, 0.42, 0.06]));         // body (boxy cone)
    H.part(o, 'cplaster', 'plaster', [0, 0.32, 0], [0.215, 0.1, 0.215], c([0.95, 0.95, 0.92]));     // white band
  }
  if (D.tapes) for (const [x0, z0, x1, z1] of D.tapes) {                                          // red / white tape between cones, 1 m pieces
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.0)), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    const o = S.obj('tape', { x: mx, z: mz, rot: 0 }, 0);
    for (let i = 0; i < n; i++) {
      const a = { x: x0 + ((x1 - x0) * i) / n, z: z0 + ((z1 - z0) * i) / n }, b = { x: x0 + ((x1 - x0) * (i + 1)) / n, z: z0 + ((z1 - z0) * (i + 1)) / n };
      const h = S.physics.heightAt((a.x + b.x) / 2, (a.z + b.z) / 2) + 0.5;
      seg(o, { ...a, y: h }, { ...b, y: h }, 0.04, 'cplaster', 'plaster', i % 2 ? c([0.95, 0.95, 0.92]) : c([0.9, 0.12, 0.08]));
    }
  }
  if (D.pallets) for (const [x, z, rot] of D.pallets) {
    if (!free(x, z) || !free(x + 1, z + 1)) continue;
    const o = H.here('pallet', x, z, rot);
    for (const dx of [-0.5, 0, 0.5]) H.part(o, 'wood@0' && 'wood', 'wood', [dx, 0.05, 0], [0.12, 0.1, 1.1], c(PAL, 0.9 + R() * 0.2));
    H.part(o, 'wood', 'wood', [0, 0.12, 0], [1.2, 0.04, 1.1], c(PAL, 0.85 + R() * 0.2));
    if (R() < 0.7) {                                                                              // bricks / bags stacked on it
      const brick = R() < 0.5;
      for (let r = 0; r < 3; r++) H.part(o, brick ? 'cbrick' : 'cpanel', brick ? 'brick' : 'concrete', [0, 0.2 + r * 0.14, 0], [1.05 - r * 0.04, 0.14, 0.95], brick ? c([0.8, 0.45, 0.35], 0.9 + R() * 0.2) : c([0.85, 0.85, 0.82]));
    }
  }
  if (D.reels) for (const [x, z] of D.reels) {                                                    // cable drums lying on the side
    if (!free(x, z)) continue;
    const o = H.here('reel', x, z, R() * 6.28);
    H.part(o, 'drum', 'wood', [0, 0.45, 0], [0.9, 0.08, 0.9], c([0.75, 0.55, 0.35]), { rot: [Math.PI / 2, 0, 0] });
    H.part(o, 'drum', 'wood', [0, 0.45, 0.4], [0.9, 0.08, 0.9], c([0.75, 0.55, 0.35]), { rot: [Math.PI / 2, 0, 0] });
    H.part(o, 'drum', 'metal', [0, 0.45, 0.2], [0.5, 0.36, 0.5], c([0.06, 0.06, 0.07]), { rot: [Math.PI / 2, 0, 0] });
  }
  if (D.heaps) for (const [x, z, r, kind] of D.heaps) {                                           // sand / gravel heaps, low
    if (!free(x, z)) continue;
    const o = H.here('heap', x, z, R() * 6.28), tn = SAND[kind === 'gravel' ? 1 : 0];
    H.part(o, 'cpanel', 'concrete', [0, 0.1, 0], [r * 2, 0.2, r * 1.7], c(tn, 0.9 + R() * 0.15), { hp: 300 });
    H.part(o, 'cpanel', 'concrete', [0.1, 0.3, 0], [r * 1.3, 0.2, r * 1.1], c(tn, 1.0), { hp: 300, rot: [0, 0.5, 0] });
    H.part(o, 'cpanel', 'concrete', [0.1, 0.46, 0], [r * 0.6, 0.15, r * 0.5], c(tn, 1.08), { hp: 300, rot: [0, 1.0, 0] });
  }
  if (D.planks) for (const [x, z, rot] of D.planks) {
    if (!free(x, z)) continue;
    const o = H.here('planks', x, z, rot);
    for (let i = 0; i < 4; i++) H.part(o, 'wood', 'wood', [0, 0.04 + i * 0.07, (i % 2 - 0.5) * 0.06], [2.6 - i * 0.15, 0.06, 0.24], c([0.78, 0.65, 0.45], 0.9 + R() * 0.2), { rot: [0, (i - 1.5) * 0.04, 0] });
  }
  if (D.warn && !low) for (const [x, z] of D.warn) {                                              // flashing-lamp posts (steady glow)
    if (!free(x, z)) continue;
    const o = H.here('warnlamp', x, z, 0);
    H.part(o, 'cmetal', 'metal', [0, 0.45, 0], [0.06, 0.9, 0.06], c([0.9, 0.8, 0.1]));
    H.part(o, 'cglow', 'metal', [0, 0.95, 0], [0.16, 0.12, 0.16], { r: 2.0 * Math.max(K.glow, 0.6), g: 0.7 * Math.max(K.glow, 0.6), b: 0.06 });
  }
  if (D.beaters) for (const [x, z, rot] of D.beaters) {                                           // Teppichklopfstange: two posts + bar
    if (!free(x, z)) continue;
    const o = H.here('beater', x, z, rot);
    for (const s of [-1, 1]) H.part(o, 'cmetal', 'metal', [s * 1.1, 1.1, 0], [0.07, 2.2, 0.07], c([0.18, 0.2, 0.22]));
    H.part(o, 'cmetal', 'metal', [0, 2.15, 0], [2.3, 0.06, 0.06], c([0.18, 0.2, 0.22]));
    if (R() < 0.6) H.part(o, 'cplaster', 'plaster', [0.3, 1.6, 0], [1.0, 0.9, 0.03], c(K.pick([[0.8, 0.25, 0.2], [0.3, 0.45, 0.75], [0.85, 0.8, 0.55]])));   // a rug hangs there
  }
}
