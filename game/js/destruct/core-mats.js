// Destruction materials (sound, dust colour, fragment count) and the 3 x 3 map regions of the heavy instance pools.
import { MAP } from '../config.js';
export const MATS = {
  wood:    { snd: 'wood_break',  dust: [0.58, 0.46, 0.32], frag: 1 },
  bamboo:  { snd: 'wood_break',  dust: [0.6, 0.65, 0.36], frag: 1 },
  stone:   { snd: 'stone_break', dust: [0.62, 0.6, 0.54], frag: 3 },
  concrete: { snd: 'stone_break', dust: [0.68, 0.68, 0.66], frag: 3 },
  sandbag: { snd: 'sandbag_hit', dust: [0.72, 0.62, 0.44], frag: 0 },
  metal:   { snd: 'metal_hit',   dust: [0.35, 0.33, 0.3], frag: 0 },
  leaf:    { snd: 'wood_break',  dust: [0.3, 0.5, 0.2], frag: 0 },
  thatch:  { snd: 'wood_break',  dust: [0.64, 0.54, 0.32], frag: 2 },
  adobe:   { snd: 'stone_break', dust: [0.74, 0.6, 0.42], frag: 3 },      // mud brick (Gebirge houses and walls)
};

export const REGION_POOLS = ['wood', 'stone', 'sandbag', 'bamboo', 'crate', 'thatch', 'barrel', 'trunk', 'foliage', 'tank', 'adobe'];
export const REGION_N = 3;                       // 3 x 3 map regions for the heavy pools (culling + near-only shadows)
const cell = (v) => Math.max(0, Math.min(REGION_N - 1, Math.floor((v + MAP.size / 2) / (MAP.size / REGION_N))));   // MAP.size is read live (the Gebirge is 480 m)
export const regionIndex = (x, z) => cell(x) + REGION_N * cell(z);
