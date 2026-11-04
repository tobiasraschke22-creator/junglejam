// Destruction materials (sound, dust colour, fragment count) and the 3 x 3 map regions of the heavy instance pools.
export const MATS = {
  wood:    { snd: 'wood_break',  dust: [0.58, 0.46, 0.32], frag: 1 },
  bamboo:  { snd: 'wood_break',  dust: [0.6, 0.65, 0.36], frag: 1 },
  stone:   { snd: 'stone_break', dust: [0.62, 0.6, 0.54], frag: 3 },
  concrete: { snd: 'stone_break', dust: [0.68, 0.68, 0.66], frag: 3 },
  sandbag: { snd: 'sandbag_hit', dust: [0.72, 0.62, 0.44], frag: 0 },
  metal:   { snd: 'metal_hit',   dust: [0.35, 0.33, 0.3], frag: 0 },
  leaf:    { snd: 'wood_break',  dust: [0.3, 0.5, 0.2], frag: 0 },
  thatch:  { snd: 'wood_break',  dust: [0.64, 0.54, 0.32], frag: 2 },
};

export const REGION_POOLS = ['wood', 'stone', 'sandbag', 'bamboo', 'crate', 'thatch', 'barrel', 'trunk', 'foliage', 'tank'];
export const REGION_N = 3;                       // 3 x 3 map regions for the heavy pools (culling + near-only shadows)
export const regionIndex = (x, z) => Math.max(0, Math.min(REGION_N - 1, Math.floor((x + 120) / (240 / REGION_N)))) + REGION_N * Math.max(0, Math.min(REGION_N - 1, Math.floor((z + 120) / (240 / REGION_N))));
