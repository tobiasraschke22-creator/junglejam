// Collision groups shared by the rigid-body world and its users.
export const GROUP = { TERRAIN: 1, BIG: 2, SMALL: 4, STATIC: 8 };

/** Surface table: [friction, restitution]. */
export const SURF = {
  ground: [0.9, 0.04], wood: [0.6, 0.18], stone: [0.75, 0.1], sandbag: [1.0, 0.02], metal: [0.45, 0.3], bamboo: [0.5, 0.22],
};

/** Map game material names to a surface key. */
export function surfKey(m) {
  if (m && SURF[m]) return m;
  if (m === 'thatch' || m === 'leaf') return 'wood';
  return 'stone';
}
