// Staudamm (map "gebirge"): a stepped concrete gravity dam made of blocks in the shared 'concrete' pool.
// One part + one collider per block (the colliders follow the stepped downstream face exactly). The blocks are
// practically unbreakable on their own (hp 1e6): the damage pool of the event (levolution/dam/) decides when the
// wall goes; it then releases whole columns as welded chunks. Numbers: levolution/dam/config.js.
import { groundRange, tint } from './util.js';

const lerp = (a, b, t) => a + (b - a) * t;

/** Registers S.dam = { obj, cfg, baseY, topY, cols: [{ x, parts: [bottom..top] }], hit } and returns it. */
export function buildDam(S, cfg, rnd) {
  const g = groundRange(S.physics, cfg.x, cfg.z, cfg.len / 2, cfg.base / 2, cfg.rot);
  const baseY = g.min - cfg.sink;
  const H = cfg.crestY != null ? cfg.crestY - baseY : cfg.height + cfg.sink;     // map data gives the crest height, else height above the ground
  const rows = Math.max(2, Math.round(H / cfg.rowH)), rowH = H / rows;
  const ncol = Math.max(2, Math.round(cfg.len / cfg.colW)), colW = cfg.len / ncol;
  const obj = S.obj('dam', { x: cfg.x, z: cfg.z, rot: cfg.rot }, baseY);
  const dam = { obj, cfg, baseY, topY: baseY + rows * rowH, cols: [], hit: null };
  // damaging hits on a block are forwarded to the event (bullets only: explosions are counted via the 'explosion' event)
  const handler = { damage: (amount, point, _dir, attacker, explosive) => { if (!explosive) dam.hit?.(amount, point, attacker); } };

  for (let c = 0; c < ncol; c++) {
    const x = -cfg.len / 2 + (c + 0.5) * colW, col = { x, parts: [] };
    for (let r = 0; r < rows; r++) {
      const k = (r + 0.5) / rows, th = lerp(cfg.base, cfg.crest, k);      // thickness: wide foot, narrow crest
      const dark = 1 - 0.22 * (1 - k) ** 2;                                // stained foot
      const part = S.part(obj, {
        pool: 'concrete', at: [x, (r + 0.5) * rowH, -cfg.crest / 2 + th / 2], size: [colW * 0.992, rowH * 0.992, th],
        hp: 1e6, mat: 'concrete', frag: 0, kind: 'dam', tint: tint(rnd, [0.9 * dark, 0.9 * dark, 0.87 * dark], 0.07),
      });
      S.cell(obj, [part], { material: 'concrete', handler });
      col.parts.push(part);
    }
    dam.cols.push(col);
  }
  S.dam = dam;
  return dam;
}
