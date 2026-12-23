// Richer combat effects from Mittel up (visual only): layered explosion (flash, rising fireball, smoke column with colour
// gradient, trailing sparks) and extra per-material impact debris. Same pooled particle systems, no extra draw calls.
import * as THREE from 'three';
import { lin, F_GROUND } from './particles.js';

const C = {
  white: lin(0xfff4d6), hot: lin(0xffd27a), ember: lin(0xff6a1a), deep: lin(0x6e1a06), lit: lin(0x4c3c30), ash: lin(0x4a4642),
  smokeHi: lin(0x8a867f), pale: lin(0xb7b3aa), chip: lin(0x9b978f), sand: lin(0xcfb98a), splint: lin(0xe0bf86), splintDark: lin(0x8a6038),
  wisp: lin(0x7b7872), spark: lin(0xfff2b0), sparkB: lin(0xff8a2a), dirt: lin(0x3d2f20), earth: lin(0x5a4833), dust: lin(0xa39274), cloth: lin(0x9a9078), blood: lin(0x6e0909),
};
const r = (a, b) => a + Math.random() * (b - a);
const ALIAS = { concrete: 'stone', brick: 'stone', plaster: 'stone', adobe: 'sand', thatch: 'leaf' };
export const impactKey = (m) => ALIAS[m] || m;

export function createRich(normal, add, WF, LF) {
  const _v = new THREE.Vector3();
  const cone = (n, s) => _v.set(n.x + r(-s, s), n.y + r(-s, s), n.z + r(-s, s)).normalize();
  const spark = (p, n, cnt, speed, life = 0.5) => {
    for (let i = 0; i < cnt; i++) {
      cone(n, 0.55);
      const s = speed * r(0.6, 1.5);
      add.emit(p.x, p.y, p.z, _v.x * s, _v.y * s, _v.z * s, r(0.18, life), 0.045, 0.012, C.spark, C.sparkB, 1, 10, 0.35);
    }
  };
  const dust = (p, n, cnt, size, col, up = 0.5) => {
    for (let i = 0; i < cnt; i++) {
      cone(n, 0.9);
      normal.emit(p.x, p.y, p.z, _v.x * 1.1, _v.y * 1.1 + up, _v.z * 1.1, r(0.7, 1.4), size * 0.45, size * r(1.5, 2.3), col, C.dust, 0.38, -0.06, 2.2);
    }
  };
  const chips = (p, n, cnt, col, speed, size) => {
    for (let i = 0; i < cnt; i++) {
      cone(n, 0.8);
      const s = speed * r(0.5, 1.3);
      normal.emit(p.x, p.y, p.z, _v.x * s, _v.y * s + 1.2, _v.z * s, r(0.5, 1.0), size, size * 0.8, col, col, 1, 15, 0.12, F_GROUND);
    }
  };
  const EXTRA = {
    metal(p, n) { spark(p, n, 7, 9, 0.7); normal.emit(p.x, p.y, p.z, n.x * 0.4, n.y * 0.4 + 0.4, n.z * 0.4, 0.9, 0.08, 0.45, C.wisp, C.ash, 0.22, -0.2, 1.5); },
    stone(p, n) { chips(p, n, 4, C.chip, 4.5, 0.045); dust(p, n, 2, 0.5, C.pale, 0.3); spark(p, n, 2, 5, 0.3); },
    wood(p, n) {
      for (let i = 0; i < 5; i++) {
        cone(n, 0.9);
        const s = r(2, 7);
        normal.emit(p.x, p.y, p.z, _v.x * s, _v.y * s + 1.5, _v.z * s, r(0.5, 0.9), 0.035, 0.03, Math.random() < 0.6 ? C.splint : C.splintDark, C.splintDark, 1, 13, 0.25, F_GROUND);
      }
    },
    sand(p, n) { dust(p, n, 3, 0.55, C.sand, 0.7); chips(p, n, 2, C.sand, 3, 0.04); },
    dirt(p, n) { dust(p, n, 2, 0.5, C.dust, 0.8); chips(p, n, 3, C.dirt, 3.8, 0.06); },
    glass(p, n) { spark(p, n, 5, 6, 0.4); },
    flesh(p, n) {                                                       // dust knocked out of the uniform + a few fast drops: a hit reads from far away
      dust(p, n, 2, 0.42, C.cloth, 0.35);
      for (let i = 0; i < 5; i++) { cone(n, 0.45); const s = r(3, 7.5); normal.emit(p.x, p.y, p.z, _v.x * s, _v.y * s + 1, _v.z * s, r(0.3, 0.6), 0.035, 0.03, C.blood, C.blood, 1, 13, 0.3, F_GROUND); }
    },
  };
  EXTRA.rock = EXTRA.stone; EXTRA.mud = EXTRA.dirt; EXTRA.bamboo = EXTRA.wood; EXTRA.sandbag = EXTRA.sand;

  return {
    impact(material, p, n) { const f = EXTRA[material]; if (f) f(p, n); },
    explosion(pos, k, g) {
      // 0) ground burst: jets of earth thrown out in streaks (puffs of one jet share a direction, the slow ones form its foot) + stones ahead of them
      if (pos.y - g < 1.6) {
        for (let j = 0; j < 7; j++) {
          const a = (j / 7) * 6.28 + r(-0.35, 0.35), up = r(0.8, 2.8), len = r(9, 15) * k, m = 1 / Math.hypot(1, up), cx = Math.cos(a) * m * len, cz = Math.sin(a) * m * len, cy = up * m * len;
          for (let i = 0; i < 7; i++) {
            const q = 0.2 + i * 0.13;
            normal.emit(pos.x, g + 0.3, pos.z, cx * q, cy * q * 1.15, cz * q, r(1.1, 1.8), (1.3 - i * 0.12) * k, (3.4 - i * 0.34) * k, i > 3 ? C.dirt : C.earth, C.dust, 0.9, 8, 0.7);
          }
          normal.emit(pos.x, g + 0.3, pos.z, cx * 1.4, cy * 1.6, cz * 1.4, r(1.4, 2.4), 0.13 * k, 0.13 * k, C.dirt, C.dirt, 1, 15, 0.08, F_GROUND);
        }
        for (let i = 0; i < 9; i++) {                                     // lingering skirt of dust on the ground
          const a = (i / 9) * 6.28 + r(-0.3, 0.3), s = r(5, 9) * k;
          normal.emit(pos.x, g + 0.5, pos.z, Math.cos(a) * s, r(0.4, 1.3), Math.sin(a) * s, r(2.4, 4) * LF, 1.6 * k, r(4.5, 6.5) * k, C.earth, C.dust, 0.62, -0.04, 1.7, WF);
        }
      }
      // 1) white-hot flash, 2) rising secondary fireball (hot -> deep red), 3) smoke column lit at the base, 4) trailing sparks
      add.emit(pos.x, pos.y + 0.7, pos.z, 0, 0, 0, 0.14, 4.5 * k, 8.5 * k, C.white, C.hot, 1, 0, 0);
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * 6.28, s = r(0.4, 2.2) * k;
        add.emit(pos.x, pos.y + 0.6, pos.z, Math.cos(a) * s, r(2.5, 6) * k, Math.sin(a) * s, r(0.7, 1.3), 1.8 * k, r(3.2, 5.2) * k, C.hot, C.deep, 0.8, -0.9, 1.6);
      }
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * 6.28, s = r(0, 1.1) * k;
        normal.emit(pos.x, pos.y + 0.9, pos.z, Math.cos(a) * s, r(2.5, 8.5) * k, Math.sin(a) * s, r(4, 6.5) * LF, 1.3 * k, r(4, 6.8) * k, C.lit, C.smokeHi, 0.72, -0.25, 0.7, WF);
      }
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * 6.28, s = r(1.5, 3.2) * k;
        normal.emit(pos.x, pos.y + 5 * k, pos.z, Math.cos(a) * s, r(5, 8) * k, Math.sin(a) * s, r(4.5, 7) * LF, 1.6 * k, r(5, 8) * k, C.ash, C.smokeHi, 0.6, -0.3, 0.9, WF);
      }
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * 6.28, s = r(5, 16) * k;
        add.emit(pos.x, pos.y + 0.5, pos.z, Math.cos(a) * s, r(5, 14) * k, Math.sin(a) * s, r(0.7, 1.5), 0.05, 0.015, C.spark, C.ember, 1, 11, 0.35);
      }
    },
  };
}
