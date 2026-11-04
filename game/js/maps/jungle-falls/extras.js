// Dschungel Wasserfall structures: the stone bridge across the gorge (slab deck, parapets, central pier, two corbel arches) + the waterfall.
import { ExtraKit } from '../../world/extras-kit.js';
import { BRIDGE, gorgeX } from './layout.js';
import { buildFallsWater } from './falls-water.js';

const STONE = [0.84, 0.84, 0.8], DARK = [0.68, 0.68, 0.64];

/** Corbel arch visual (no collider): fills the span [a, b] between the supports with stepped stone layers. */
function arch(k, a, b, ySpring, yTop, hz) {
  const n = 6, step = (yTop - ySpring) / n, mid = (a + b) / 2, W = b - a;
  for (let j = 0; j < n; j++) {
    const hw = (W / 2) * Math.sqrt(1 - ((j + 0.5) / n) ** 2), y = ySpring + step * (j + 0.5);
    for (const [x0, x1] of [[a - 2, mid - hw], [mid + hw, b + 2]]) {
      if (x1 - x0 < 0.05) continue;
      k.box('stone', (x0 + x1) / 2, y, 0, (x1 - x0) / 2, step / 2 + 0.01, hz, 0, { tint: j % 2 ? STONE : DARK, noCol: true });
    }
  }
}

function bridge(k) {
  const { top, halfWidth: hw, x0, x1 } = BRIDGE, cx = (x0 + x1) / 2, hx = (x1 - x0) / 2, rx = gorgeX(0);
  const deckBottom = top - 0.9;
  k.box('stone', cx, top - 0.45, 0, hx, 0.45, hw, 0, { tint: STONE, topTint: [0.92, 0.92, 0.88] });          // deck slab
  for (const s of [-1, 1]) {
    k.box('stone', cx, top + 0.5, s * (hw - 0.18), hx - 0.2, 0.5, 0.18, 0, { tint: DARK, topTint: STONE });   // parapets
    for (const px of [x0 + 0.3, x1 - 0.3]) k.box('stone', px, top + 0.8, s * (hw - 0.18), 0.32, 0.8, 0.32, 0, { tint: STONE });
    for (const f of [0.3, 0.5, 0.7]) k.box('stone', x0 + (x1 - x0) * f, top + 0.62, s * (hw - 0.18), 0.28, 0.62, 0.28, 0, { tint: STONE, noCol: true }); // posts
  }
  k.box('stone', rx, (-3.4 + deckBottom) / 2, 0, 1.0, (deckBottom + 3.4) / 2, hw - 0.3, 0, { tint: DARK });       // central pier down to the river bed
  arch(k, rx - 6.2, rx - 1.0, 0.9, deckBottom, hw - 0.3);
  arch(k, rx + 1.0, rx + 6.2, 0.9, deckBottom, hw - 0.3);
  for (let x = x0; x <= x1; x += 2.2) k.keep(x, 0, 2.2);
}

export function buildExtras(ctx, mats) {
  const k = new ExtraKit(ctx, mats);
  bridge(k);
  buildFallsWater(k);
  return k.finish();
}
