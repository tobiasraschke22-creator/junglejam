// Where attachments sit on each first-person model (model space, forward -Z). rail = [top y, z] of a mount spot for the sight;
// offset = angled side mount (the model already has a big centred optic); ring = [y, z, radius] of that built-in optic (scope option
// shows a ring on it); side = [x, y, z] of an ammo pouch for weapons without a magazine part; pad = pistol grip extension.
export const ANCHORS = {
  rifle:     { rail: [0.074, -0.26] },
  sniper:    { rail: [0.042, -0.42], offset: true, ring: [0.082, 0.09, 0.0215], side: [-0.032, 0.02, 0.0] },
  pistol:    { rail: [0.05, -0.03], pad: true },
  rpg:       { rail: [0.125, -0.14], offset: true, ring: [0.14, -0.08, 0.016], side: [-0.072, 0.05, 0.1] },
  smg:       { rail: [0.075, -0.15] },
  carbine:   { rail: [0.073, -0.08] },
  lmg:       { rail: [0.103, -0.3] },
  shotgun:   { rail: [0.06, -0.02], side: [-0.032, 0.03, 0.02] },
  dmr:       { rail: [0.073, -0.18], offset: true, ring: [0.115, -0.1, 0.025] },
  pdw:       { rail: [0.091, -0.1] },
  ltr:       { rail: [0.075, -0.2], offset: true, ring: [0.12, -0.1, 0.03], side: [-0.036, 0.04, -0.05] },
  glauncher: { rail: [0.074, -0.3], side: [-0.045, 0.0, 0.04] },
  atl:       { rail: [0.134, -0.2], offset: true, ring: [0.17, -0.06, 0.026], side: [-0.085, 0.06, 0.0] },
  thrown:    {},
};
